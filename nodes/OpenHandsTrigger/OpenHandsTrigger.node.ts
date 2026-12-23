import type { INodeType, INodeTypeDescription, ITriggerFunctions, ITriggerResponse } from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import { normalizeBaseUrl } from '../OpenHands/connection';
import type { OpenHandsServerCredentialData } from '../OpenHands/connection';
import { authFrameFor, buildSocketUrl, DedupeWindow, EventBatcher, EventStream, eventDedupeKey, parseConversationIds } from './eventStream';
import type { SocketLike } from './eventStream';

const EVENT_KINDS = [
	'MessageEvent',
	'ActionEvent',
	'ObservationEvent',
	'AgentErrorEvent',
	'ConversationStateUpdateEvent',
	'ConversationErrorEvent',
	'AskUserAnswerEvent',
	'InterruptEvent',
	'PauseEvent',
	'ReactionEvent',
	'SystemPromptEvent',
	'CondensationSummaryEvent',
	'SecurityAnalysisEvent',
	'HookExecutionEvent',
	'TokenEvent',
	'StreamingDeltaEvent',
	'ACPToolCallEvent',
	'ServerErrorEvent',
];

interface TriggerStaticData {
	cursors?: Record<string, string>;
}

function createGlobalSocket(url: string): SocketLike {
	const socket = new WebSocket(url);
	return {
		send: (data) => socket.send(data),
		close: () => socket.close(),
		on: (event, listener) => {
			socket.addEventListener(event, (payload: unknown) => {
				if (event === 'message') {
					const data = (payload as { data?: unknown }).data;
					listener(data !== undefined ? data : payload);
				} else {
					listener(payload);
				}
			});
		},
	};
}

export class OpenHandsTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'OpenHands Trigger',
		name: 'openHandsTrigger',
		icon: { light: 'file:openhands-light.svg', dark: 'file:openhands-dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["conversationId"]}}',
		description: 'Stream events from one or more OpenHands conversations over authenticated WebSockets',
		eventTriggerDescription: 'Waiting for OpenHands conversation events',
		defaults: { name: 'OpenHands Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'openhandsServerApi', required: true }],
		properties: [
			{
				displayName: 'Conversation IDs',
				name: 'conversationId',
				type: 'string',
				default: '',
				required: true,
				placeholder: 'e.g. one ID, or several separated by comma or newline',
				description: 'One or more conversation IDs. Each conversation gets its own socket, dedupe window and cursor; IDs are only valid on the server of this credential.',
			},
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add option',
				default: {},
				options: [
					{
						displayName: 'Backfill Limit',
						name: 'backfillLimit',
						type: 'number',
						default: 50,
						typeOptions: { minValue: 1, maxValue: 100 },
					},
					{
						displayName: 'Batch Size',
						name: 'batchSize',
						type: 'number',
						default: 1,
						typeOptions: { minValue: 1, maxValue: 100 },
						description: 'How many events are emitted per output item',
					},
					{
						displayName: 'Batch Window (Ms)',
						name: 'batchWindowMs',
						type: 'number',
						default: 0,
						typeOptions: { minValue: 0 },
						description: 'Flush a partial batch after this delay (0 disables the timer)',
					},
					{
						displayName: 'Dedupe Window',
						name: 'dedupeWindow',
						type: 'number',
						default: 1000,
						typeOptions: { minValue: 1 },
						description: 'How many recent event IDs are remembered to suppress replays after reconnects',
					},
					{
						displayName: 'Include Envelope',
						name: 'includeEnvelope',
						type: 'boolean',
						default: false,
						description: 'Whether to emit the raw socket envelope instead of the event object',
					},
					{
						displayName: 'Max Reconnect Attempts',
						name: 'maxAttempts',
						type: 'number',
						default: 10,
						typeOptions: { minValue: 1 },
					},
					{
						displayName: 'Reconnect',
						name: 'reconnect',
						type: 'boolean',
						default: true,
						description: 'Whether to reconnect with exponential backoff after the socket closes',
					},
					{
						displayName: 'Resume From Cursor',
						name: 'resumeFromCursor',
						type: 'boolean',
						default: true,
						description: 'Whether to backfill missed events from the last stored timestamp after a (re)connect',
					},
					{
						displayName: 'Trigger On',
						name: 'eventKinds',
						type: 'multiOptions',
						default: [],
						options: EVENT_KINDS.map((kind) => ({ name: kind, value: kind })),
						description: 'Which event kinds to emit. Leave empty to stream every event kind.',
					},
				],
			},
		],
	};

	async trigger(this: ITriggerFunctions): Promise<ITriggerResponse> {
		const credentials = (await this.getCredentials('openhandsServerApi')) as unknown as OpenHandsServerCredentialData;
		const conversationIds = parseConversationIds(String(this.getNodeParameter('conversationId', '') ?? ''));
		if (!conversationIds.length) throw new NodeOperationError(this.getNode(), 'At least one conversation ID is required');
		const options = this.getNodeParameter('options', {}) as {
			dedupeWindow?: number;
			reconnect?: boolean;
			maxAttempts?: number;
			includeEnvelope?: boolean;
			resumeFromCursor?: boolean;
			backfillLimit?: number;
			batchSize?: number;
			batchWindowMs?: number;
			eventKinds?: string[];
		};
		const legacyKinds = this.getNodeParameter('eventKinds', []) as string[] | undefined;
		const kinds = (options.eventKinds ?? legacyKinds ?? []) as string[];
		const staticData = this.getWorkflowStaticData('node') as TriggerStaticData;
		staticData.cursors ??= {};
		const manual = this.getMode() === 'manual';
		let manualResolve: (() => void) | undefined;
		let manualDone = false;
		const streams: EventStream[] = [];
		const batchers: EventBatcher[] = [];
		const baseUrl = normalizeBaseUrl(credentials.baseUrl);

		const emitEvents = (events: Record<string, unknown>[]): void => {
			const payload = events.map((event) => (options.includeEnvelope ? event : ((event.event as Record<string, unknown>) ?? event)));
			this.emit([this.helpers.returnJsonArray(payload as never)]);
			if (manual && !manualDone) {
				manualDone = true;
				manualResolve?.();
			}
		};

		for (const conversationId of conversationIds) {
			const dedupe = new DedupeWindow(options.dedupeWindow ?? 1000);
			const batcher = new EventBatcher({
				batchSize: options.batchSize ?? 1,
				windowMs: options.batchWindowMs ?? 0,
				flush: emitEvents,
			});
			batchers.push(batcher);
			const updateCursor = (event: Record<string, unknown>): void => {
				if (typeof event.timestamp === 'string') staticData.cursors![conversationId] = event.timestamp;
			};
			// Runs before every (re)connect, so events missed while the socket was
			// down are recovered instead of only the ones missed before startup.
			const backfill = async (): Promise<void> => {
				if (options.resumeFromCursor === false) return;
				const cursor = staticData.cursors![conversationId];
				if (!cursor) return;
				try {
					const response = (await this.helpers.httpRequestWithAuthentication.call(this, 'openhandsServerApi', {
						url: `${baseUrl}/api/conversations/${encodeURIComponent(conversationId)}/events/search`,
						qs: { timestamp__gte: cursor, sort_order: 'TIMESTAMP', limit: options.backfillLimit ?? 50 },
						json: true,
						timeout: 30000,
					})) as { items?: Record<string, unknown>[] };
					for (const event of response.items ?? []) {
						updateCursor(event);
						if (kinds.length && !kinds.includes(String(event.kind ?? ''))) continue;
						if (dedupe.accept(eventDedupeKey(event))) batcher.push(event);
					}
				} catch (error) {
					this.logger.warn(`OpenHands trigger: backfill for ${conversationId} failed: ${(error as Error).message}`);
				}
			};
			const stream = new EventStream({
				url: buildSocketUrl(baseUrl, conversationId),
				authFrame: authFrameFor(credentials.authScheme ?? 'session-api-key', credentials.apiKey),
				kinds,
				dedupe,
				dedupeWindow: options.dedupeWindow ?? 1000,
				reconnect: options.reconnect !== false,
				maxAttempts: options.maxAttempts ?? 10,
				createSocket: createGlobalSocket,
				onLog: (message) => this.logger.warn(message),
				onAnyEvent: updateCursor,
				onEvent: (event) => batcher.push(event),
				beforeConnect: backfill,
			});
			streams.push(stream);
			stream.start();
		}

		return {
			closeFunction: async () => {
				for (const stream of streams) stream.stop();
				for (const batcher of batchers) batcher.flushNow();
			},
			manualTriggerFunction: async () =>
				new Promise<void>((resolve) => {
					manualResolve = resolve;
					if (manualDone) resolve();
				}),
		};
	}
}
