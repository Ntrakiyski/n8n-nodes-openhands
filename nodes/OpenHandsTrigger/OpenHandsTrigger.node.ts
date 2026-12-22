import type { INodeType, INodeTypeDescription, ITriggerFunctions, ITriggerResponse } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';
import WebSocket from 'ws';
import { buildAuthHeaders } from '../OpenHands/transport';
import type { OpenHandsServerCredentialData } from '../OpenHands/connection';
import { authFrameFor, buildSocketUrl, DedupeWindow, EventBatcher, EventStream, eventDedupeKey, extractEvent, parseConversationIds } from './eventStream';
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

export class OpenHandsTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'OpenHands Trigger',
		name: 'openHandsTrigger',
		icon: 'file:openhands.png',
		group: ['trigger'],
		version: 1,
		description: 'Stream events from one or more OpenHands conversations over authenticated WebSockets',
		eventTriggerDescription: 'Waiting for OpenHands conversation events',
		defaults: { name: 'OpenHands Trigger' },
		inputs: [],
		outputs: ['main'],
		credentials: [{ name: 'openhandsServerApi', required: true }],
		properties: [
			{
				displayName: 'Conversation IDs',
				name: 'conversationId',
				type: 'string',
				default: '',
				required: true,
				placeholder: 'one id, or several separated by comma or newline',
				description: 'One or more conversation ids. Each conversation gets its own socket, dedupe window and cursor; ids are only valid on the server of this credential.',
			},
			{
				displayName: 'Event Kinds',
				name: 'eventKinds',
				type: 'multiOptions',
				default: [],
				options: EVENT_KINDS.map((kind) => ({ name: kind, value: kind })),
				description: 'Leave empty to stream every event kind',
			},
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add option',
				default: {},
				options: [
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
						description: 'How many recent event ids are remembered to suppress replays after reconnects',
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
						displayName: 'Backfill Limit',
						name: 'backfillLimit',
						type: 'number',
						default: 50,
						typeOptions: { minValue: 1, maxValue: 100 },
					},
				],
			},
		],
	};

	async trigger(this: ITriggerFunctions): Promise<ITriggerResponse> {
		const credentials = (await this.getCredentials('openhandsServerApi')) as unknown as OpenHandsServerCredentialData;
		const conversationIds = parseConversationIds(String(this.getNodeParameter('conversationId', '') ?? ''));
		if (!conversationIds.length) throw new NodeOperationError(this.getNode(), 'At least one conversation id is required');
		const kinds = (this.getNodeParameter('eventKinds', []) as string[]) ?? [];
		const options = this.getNodeParameter('options', {}) as {
			dedupeWindow?: number;
			reconnect?: boolean;
			maxAttempts?: number;
			includeEnvelope?: boolean;
			resumeFromCursor?: boolean;
			backfillLimit?: number;
			batchSize?: number;
			batchWindowMs?: number;
		};
		const staticData = this.getWorkflowStaticData('node') as TriggerStaticData;
		staticData.cursors ??= {};
		const manual = this.getMode() === 'manual';
		let manualResolve: (() => void) | undefined;
		let manualDone = false;
		const streams: EventStream[] = [];
		const batchers: EventBatcher[] = [];
		const baseUrl = credentials.baseUrl;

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
			const onEvent = (event: Record<string, unknown>): void => {
				if (typeof event.timestamp === 'string') staticData.cursors![conversationId] = event.timestamp;
				batcher.push(event);
			};
			const stream = new EventStream({
				url: buildSocketUrl(baseUrl, conversationId),
				authFrame: authFrameFor(credentials.authScheme ?? 'session-api-key', credentials.apiKey),
				kinds,
				dedupe,
				dedupeWindow: options.dedupeWindow ?? 1000,
				reconnect: options.reconnect !== false,
				maxAttempts: options.maxAttempts ?? 10,
				createSocket: (socketUrl) => new WebSocket(socketUrl) as unknown as SocketLike,
				onLog: (message) => this.logger.warn(message),
				onEvent,
			});
			streams.push(stream);
			if (options.resumeFromCursor !== false) {
				const cursor = staticData.cursors[conversationId];
				if (cursor) {
					try {
						const response = (await this.helpers.httpRequest({
							url: `${baseUrl.replace(/\/+$/, '')}/api/conversations/${encodeURIComponent(conversationId)}/events/search`,
							headers: { ...buildAuthHeaders(credentials), Accept: 'application/json' },
							qs: { timestamp__gte: cursor, sort_order: 'TIMESTAMP', limit: options.backfillLimit ?? 50 },
							json: true,
							timeout: 30000,
						})) as { items?: Record<string, unknown>[] };
						for (const event of response.items ?? []) {
							if (!kinds.length || kinds.includes(String(event.kind ?? ''))) {
								if (dedupe.accept(eventDedupeKey(event))) onEvent(event);
							}
						}
					} catch (error) {
						this.logger.warn(`OpenHands trigger: backfill for ${conversationId} failed: ${(error as Error).message}`);
					}
				}
			}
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
