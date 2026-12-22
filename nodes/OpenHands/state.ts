import { payloadHash } from './connection';

/** Normalized run state exposed to workflow authors, raw server status is preserved next to it. */
export type NormalizedState =
	| 'idle'
	| 'running'
	| 'waiting_for_confirmation'
	| 'waiting_for_user'
	| 'completed'
	| 'failed'
	| 'cancelled'
	| 'unknown';

export interface NormalizedExecution {
	state: NormalizedState;
	complete: boolean;
}

/**
 * Map the Agent Server execution status onto the normalized vocabulary.
 * Only a finished run without pending interaction is complete; waiting and
 * unknown states are never complete.
 */
export function normalizeExecutionState(
	raw: string | undefined,
	pending: 'confirmation' | 'ask_user' | null = null,
): NormalizedExecution {
	switch ((raw ?? '').toLowerCase()) {
		case 'finished':
			return pending ? { state: pending === 'ask_user' ? 'waiting_for_user' : 'waiting_for_confirmation', complete: false } : { state: 'completed', complete: true };
		case 'running':
			return pending === 'ask_user' ? { state: 'waiting_for_user', complete: false } : { state: 'running', complete: false };
		case 'waiting_for_confirmation':
			return { state: 'waiting_for_confirmation', complete: false };
		case 'paused':
			return { state: 'waiting_for_user', complete: false };
		case 'idle':
			return pending === 'ask_user' ? { state: 'waiting_for_user', complete: false } : { state: 'idle', complete: false };
		case 'error':
			return { state: 'failed', complete: false };
		case 'stuck':
			return { state: 'unknown', complete: false };
		case 'deleting':
			return { state: 'unknown', complete: false };
		default:
			return { state: 'unknown', complete: false };
	}
}

export interface EventLike {
	id?: string;
	kind?: string;
	timestamp?: string;
	tool_name?: string;
	tool_call_id?: string;
	action_id?: string;
	ask_id?: string;
	action?: Record<string, unknown> | null;
	[key: string]: unknown;
}

export interface PendingAskUser {
	askId: string;
	eventId: string | undefined;
	question: string;
	options: Array<{ label: string; consequence?: string }>;
	recommended: number | null;
}

function actionKind(event: EventLike): string | undefined {
	const action = event.action as { kind?: string } | null | undefined;
	return action?.kind ?? event.kind;
}

/** Newest ask_user action that has no later answer with the same ask id. */
export function findPendingAskUser(events: EventLike[]): PendingAskUser | null {
	const answered = new Set<string>();
	for (let i = events.length - 1; i >= 0; i--) {
		const event = events[i];
		if (event.kind === 'AskUserAnswerEvent' && event.ask_id) {
			answered.add(event.ask_id);
			continue;
		}
		const kind = actionKind(event);
		if (kind === 'AskUserAction' || (event.tool_name === 'ask_user' && event.action)) {
			const action = (event.action ?? {}) as { question?: string; options?: Array<{ label: string; consequence?: string }>; recommended?: number | null };
			// The server binds answers to the ask_user ActionEvent id (not the tool call id).
			const askId = String(event.ask_id ?? event.id ?? event.tool_call_id ?? '');
			if (!askId || answered.has(askId)) continue;
			return {
				askId,
				eventId: event.id,
				question: action.question ?? '',
				options: (action.options ?? []).map((o) => ({ label: o.label, consequence: o.consequence })),
				recommended: action.recommended ?? null,
			};
		}
	}
	return null;
}

export interface PendingConfirmation {
	actionEventId: string;
	toolCallId: string | undefined;
	toolName: string | undefined;
	payloadHash: string;
	action: Record<string, unknown>;
}

/** Newest action event without a matching observation, used to bind approval decisions. */
export function findPendingConfirmation(events: EventLike[]): PendingConfirmation | null {
	const observed = new Set<string>();
	const failed = new Set<string>();
	for (const event of events) {
		if (event.kind === 'ObservationEvent' && event.action_id) observed.add(event.action_id);
		if (event.kind === 'AgentErrorEvent' && event.action_id) failed.add(event.action_id);
	}
	for (let i = events.length - 1; i >= 0; i--) {
		const event = events[i];
		if (event.kind !== 'ActionEvent' || !event.id) continue;
		if (observed.has(event.id) || failed.has(event.id)) continue;
		const action = (event.action ?? {}) as Record<string, unknown>;
		return {
			actionEventId: event.id,
			toolCallId: event.tool_call_id,
			toolName: event.tool_name,
			payloadHash: payloadHash({ id: event.id, tool_name: event.tool_name, tool_call: event.tool_call, action }),
			action,
		};
	}
	return null;
}

/** Extract the last assistant text from MessageEvents. */
export function lastAssistantMessage(events: EventLike[]): string | null {
	for (let i = events.length - 1; i >= 0; i--) {
		const event = events[i];
		if (event.kind !== 'MessageEvent' || event.source !== 'agent') continue;
		const message = event.llm_message as { content?: Array<{ type?: string; text?: string }> } | undefined;
		const text = (message?.content ?? [])
			.filter((part) => part?.type === 'text' && part.text)
			.map((part) => part.text)
			.join('\n');
		if (text) return text;
	}
	return null;
}
