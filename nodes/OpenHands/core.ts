import type { IDataObject, IExecuteFunctions, INodeExecutionData } from 'n8n-workflow';
import { NodeOperationError, sleep as sleepFromN8n } from 'n8n-workflow';
import { ROUTE_MANIFEST } from '../../src/generated/route-manifest';
import type { ManifestOperation } from '../../src/generated/route-manifest';
import { buildStartPayload, textContent } from './agentConfig';
import type { AgentBuilderValues } from './agentConfig';
import type { OpenHandsLlmCredentialData, OpenHandsServerCredentialData } from './connection';
import { findPendingAskUser, findPendingConfirmation, lastAssistantMessage, normalizeExecutionState } from './state';
import type { EventLike } from './state';
import { OpenHandsTransport } from './transport';
import { asConversationId } from './output';

export interface SpecialOperation {
	resource: string;
	operation: string;
	displayName: string;
	summary: string;
}

export function manifestOperation(resource: string, operation: string): ManifestOperation {
	const found = ROUTE_MANIFEST.find((op) => op.resource === resource && op.operation === operation);
	if (!found) throw new Error(`Operation ${resource}.${operation} is not in the manifest`);
	return found;
}

export function asJsonText(value: unknown, fallback = ''): string {
	if (value === undefined || value === null) return fallback;
	if (typeof value === 'string') return value;
	if (typeof value === 'object') {
		if (!Array.isArray(value) && Object.keys(value as object).length === 0) return fallback;
		return JSON.stringify(value);
	}
	return String(value);
}

export function positiveNumber(value: unknown): number | undefined {
	const num = Number(value);
	return Number.isFinite(num) && num > 0 ? num : undefined;
}

export function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
	const num = Number(value);
	if (!Number.isFinite(num)) return fallback;
	return Math.min(Math.max(num, min), max);
}

export function getAgentConfig(ctx: IExecuteFunctions, itemIndex: number): AgentBuilderValues {
	const raw = ctx.getNodeParameter('agentConfig', itemIndex, {}) as Record<string, unknown>;
	return {
		agentSource: (raw.agentSource as AgentBuilderValues['agentSource']) ?? 'inline',
		agentProfileId: raw.agentProfileId as string | undefined,
		llmModel: raw.llmModel as string | undefined,
		llmAdvancedJson: asJsonText(raw.llmAdvancedJson),
		tools: (raw.tools as string[] | undefined) ?? [],
		systemPrompt: raw.systemPrompt as string | undefined,
		agentExtraJson: asJsonText(raw.agentExtraJson),
		mcpConfigJson: asJsonText(raw.mcpConfigJson),
		skillsJson: asJsonText(raw.skillsJson),
		workspaceDir: (raw.workspaceDir as string | undefined) ?? '/workspace',
		confirmationPolicy: (raw.confirmationPolicy as AgentBuilderValues['confirmationPolicy']) ?? 'always',
		riskyThreshold: (raw.riskyThreshold as AgentBuilderValues['riskyThreshold']) ?? 'HIGH',
		confirmUnknown: raw.confirmUnknown !== false,
		maxBudgetPerRun: positiveNumber(raw.maxBudgetPerRun),
		maxIterations: positiveNumber(raw.maxIterations),
		tagsJson: asJsonText(raw.tagsJson),
		titleLlmProfile: (raw.titleLlmProfile as string | undefined) || undefined,
		advancedJson: asJsonText(raw.advancedJson),
	};
}

export async function getLlmCredential(ctx: IExecuteFunctions): Promise<OpenHandsLlmCredentialData | undefined> {
	try {
		const server = (await ctx.getCredentials('openhandsServerApi')) as unknown as OpenHandsServerCredentialData;
		if (server?.llmApiKey) {
			return {
				apiKey: server.llmApiKey,
				baseUrl: server.llmBaseUrl || undefined,
				defaultModel: server.llmDefaultModel || undefined,
			};
		}
	} catch {
		// fall back to the legacy standalone credential below
	}
	try {
		const credential = (await ctx.getCredentials('openhandsLlmApi')) as unknown as OpenHandsLlmCredentialData;
		if (!credential?.apiKey) return undefined;
		return credential;
	} catch {
		return undefined;
	}
}

export function assertFingerprint(ctx: IExecuteFunctions, transport: OpenHandsTransport, itemIndex: number): void {
	const expected = String(ctx.getNodeParameter('expectedConnectionFingerprint', itemIndex, '') ?? '').trim();
	if (expected && expected !== transport.fingerprint) {
		throw new NodeOperationError(
			ctx.getNode(),
			`Connection fingerprint mismatch: expected ${expected}, but this node is connected to ${transport.fingerprint}. ` +
				'The conversation belongs to a different OpenHands server or credential.',
		);
	}
}

export const sleep = async (ms: number): Promise<void> => sleepFromN8n(ms);

export async function getConversationInfo(transport: OpenHandsTransport, conversationId: string): Promise<Record<string, unknown>> {
	return (await transport.requestJson(manifestOperation('conversation', 'getConversation'), {
		path: { conversation_id: conversationId },
	})) as Record<string, unknown>;
}

/**
 * The newest events of a conversation, returned in chronological order.
 * `/events/search` sorts ascending by default, so the newest page is requested
 * explicitly: otherwise a long conversation would only ever expose its first
 * events and a pending interaction near the end would be invisible.
 */
export async function recentEvents(transport: OpenHandsTransport, conversationId: string, limit = 50): Promise<EventLike[]> {
	const op = manifestOperation('events', 'searchEvents');
	const response = (await transport.requestJson(op, {
		path: { conversation_id: conversationId },
		query: { limit, sort_order: 'TIMESTAMP_DESC' },
	})) as unknown;
	const events = Array.isArray(response)
		? response
		: ((response as { items?: EventLike[]; events?: EventLike[] }).items ??
			(response as { events?: EventLike[] }).events ??
			[]);
	const filtered = (events as EventLike[]).filter((event) => event && typeof event === 'object');
	const first = String(filtered[0]?.timestamp ?? '');
	const last = String(filtered[filtered.length - 1]?.timestamp ?? '');
	// Defensive: if a server ignores sort_order and answers ascending, keep it.
	if (first && last && first < last) return filtered;
	return filtered.reverse();
}

export type PendingKind = 'confirmation' | 'ask_user' | null;

export async function detectPending(
	transport: OpenHandsTransport,
	conversationId: string,
	info: Record<string, unknown>,
): Promise<{ pending: PendingKind; events?: EventLike[] }> {
	const status = String(info.execution_status ?? '').toLowerCase();
	if (status === 'waiting_for_confirmation') {
		// Fetch the events as well: the pending action id, tool name and payload
		// hash live there and a human needs them to make the decision.
		const events = await recentEvents(transport, conversationId);
		return { pending: 'confirmation', events };
	}
	if (['running', 'paused', 'finished', 'idle', 'waiting_for_user'].includes(status)) {
		const events = await recentEvents(transport, conversationId);
		if (findPendingAskUser(events)) return { pending: 'ask_user', events };
		return { pending: null, events };
	}
	return { pending: null };
}

export async function finalResponseOf(transport: OpenHandsTransport, conversationId: string, events: EventLike[]): Promise<string | null> {
	try {
		const response = (await transport.requestJson(manifestOperation('conversation', 'getAgentFinalResponse'), {
			path: { conversation_id: conversationId },
		})) as unknown;
		if (typeof response === 'string') return response;
		const record = response as Record<string, unknown>;
		const value = record?.response ?? record?.final_response ?? record?.message;
		if (typeof value === 'string') return value;
	} catch {
		// fall through to the event scan
	}
	return lastAssistantMessage(events);
}

export interface RunWaitOptions {
	waitSeconds: number;
	pollIntervalSeconds?: number;
	stopOnPending?: boolean;
}

export interface RunWaitResult {
	info: Record<string, unknown>;
	events: EventLike[];
	pending: PendingKind;
	waitExhausted: boolean;
	polls: number;
	state: ReturnType<typeof normalizeExecutionState>;
}

/** Poll one conversation until it settles, needs a human, or the bounded wait expires. */
export async function waitForRun(
	transport: OpenHandsTransport,
	conversationId: string,
	options: RunWaitOptions,
): Promise<RunWaitResult> {
	const pollInterval = clampNumber(options.pollIntervalSeconds ?? 3, 1, 30, 3);
	const stopOnPending = options.stopOnPending !== false;
	const deadline = Date.now() + Math.max(options.waitSeconds, 0) * 1000;
	let info = await getConversationInfo(transport, conversationId);
	let events: EventLike[] = [];
	let pending: PendingKind = null;
	let polls = 0;
	let waitExhausted = false;
	for (;;) {
		const detected = await detectPending(transport, conversationId, info);
		pending = detected.pending;
		events = detected.events ?? events;
		const normalized = normalizeExecutionState(String(info.execution_status ?? ''), pending);
		const settled = ['completed', 'failed', 'cancelled'].includes(normalized.state);
		if (settled) break;
		if (pending && stopOnPending) break;
		if (Date.now() >= deadline) {
			waitExhausted = true;
			break;
		}
		polls += 1;
		await sleep(Math.min(pollInterval * 1000, Math.max(deadline - Date.now(), 100)));
		info = await getConversationInfo(transport, conversationId);
	}
	const state = normalizeExecutionState(String(info.execution_status ?? ''), pending);
	return { info, events, pending, waitExhausted, polls, state };
}

export function pendingInteractionOf(pending: PendingKind, events: EventLike[]): Record<string, unknown> | null {
	if (pending === 'confirmation') {
		const action = findPendingConfirmation(events);
		return { type: 'confirmation', interactionId: action?.actionEventId, payloadHash: action?.payloadHash, toolName: action?.toolName };
	}
	if (pending === 'ask_user') {
		const ask = findPendingAskUser(events);
		return { type: 'ask_user', askId: ask?.askId, question: ask?.question, options: ask?.options };
	}
	return null;
}

export interface RunTaskOptions {
	taskParam?: string;
	conversationIdParam?: string;
	waitSeconds: number;
	returnImmediately: boolean;
	pollIntervalSeconds?: number;
	stopOnPending?: boolean;
}

/** One cheap look at a conversation, used when the caller asked not to wait. */
async function peekRun(transport: OpenHandsTransport, conversationId: string): Promise<RunWaitResult> {
	const info = await getConversationInfo(transport, conversationId);
	const detected = await detectPending(transport, conversationId, info);
	return {
		info,
		events: detected.events ?? [],
		pending: detected.pending,
		waitExhausted: false,
		polls: 0,
		state: normalizeExecutionState(String(info.execution_status ?? ''), detected.pending),
	};
}

/** Create or reuse a conversation, send one task, run it and report the real state. */
export async function runTaskWith(
	ctx: IExecuteFunctions,
	transport: OpenHandsTransport,
	itemIndex: number,
	options: RunTaskOptions,
): Promise<INodeExecutionData[]> {
	assertFingerprint(ctx, transport, itemIndex);
	const task = String(ctx.getNodeParameter(options.taskParam ?? 'task', itemIndex, '')).trim();
	if (!task) throw new NodeOperationError(ctx.getNode(), 'Task is required');
	let conversationId = asConversationId(ctx.getNodeParameter(options.conversationIdParam ?? 'path_conversation_id', itemIndex, ''));
	const created = !conversationId;
	if (created) {
		const llmCredential = await getLlmCredential(ctx);
		const config = getAgentConfig(ctx, itemIndex);
		const startOp = manifestOperation('conversation', 'startConversation');
		const payload = buildStartPayload(config, llmCredential, startOp);
		const info = (await transport.requestJson(startOp, { body: payload.extras })) as Record<string, unknown>;
		conversationId = String(info.id ?? '');
		if (!conversationId) throw new NodeOperationError(ctx.getNode(), 'The server did not return a conversation id');
	}
	await transport.requestJson(manifestOperation('conversation', 'sendMessage'), {
		path: { conversation_id: conversationId },
		body: { content: textContent(task), run: true },
	});
	const wait = options.returnImmediately
		? await peekRun(transport, conversationId)
		: await waitForRun(transport, conversationId, {
				waitSeconds: options.waitSeconds,
				pollIntervalSeconds: options.pollIntervalSeconds,
				stopOnPending: options.stopOnPending,
			});
	const finalResponse = wait.state.complete ? await finalResponseOf(transport, conversationId, wait.events) : null;
	const lastAssistant = !wait.state.complete && wait.waitExhausted ? lastAssistantMessage(wait.events) : null;
	return [
		{
			json: {
				connectionFingerprint: transport.fingerprint,
				conversationId,
				created,
				rawStatus: wait.info.execution_status,
				state: wait.state.state,
				complete: wait.state.complete,
				waitExhausted: wait.waitExhausted,
				polls: wait.polls,
				finalResponse,
				lastAssistantMessage: lastAssistant,
				stats: (wait.info.stats ?? null) as IDataObject | null,
				pendingInteraction: pendingInteractionOf(wait.pending, wait.events),
			} as IDataObject,
		},
	];
}
