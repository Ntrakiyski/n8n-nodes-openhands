import { createHash } from 'node:crypto';
import { sleep } from 'n8n-workflow';
import { normalizeBaseUrl } from '../OpenHands/connection';

function scheduleTimer(fn: () => void, ms: number): unknown {
	const controller = new AbortController();
	void sleep(ms, controller.signal)
		.then(() => {
			if (!controller.signal.aborted) fn();
		})
		.catch(() => {
			// cancelled by stop() or flushNow()
		});
	return controller;
}

function cancelTimer(handle: unknown): void {
	if (handle && typeof (handle as AbortController).abort === 'function') {
		(handle as AbortController).abort();
	}
}

export interface SocketLike {
	send(data: string): void;
	close(): void;
	on(event: 'open' | 'message' | 'close' | 'error', listener: (...args: unknown[]) => void): void;
}

export interface EventStreamOptions {
	url: string;
	authFrame: string;
	kinds?: string[];
	dedupeWindow?: number;
	reconnect?: boolean;
	maxAttempts?: number;
	createSocket: (url: string) => SocketLike;
	onEvent: (event: Record<string, unknown>) => void;
	/** Called for every event before kind filtering, for example to advance a cursor. */
	onAnyEvent?: (event: Record<string, unknown>) => void;
	/** Awaited before each (re)connect, for example to backfill missed events. */
	beforeConnect?: () => Promise<void>;
	/** Optional shared dedupe window (for example to dedupe backfilled REST events with live socket events). */
	dedupe?: DedupeWindow;
	onLog?: (message: string) => void;
	setTimeoutFn?: (fn: () => void, ms: number) => unknown;
	clearTimeoutFn?: (handle: unknown) => void;
	backoffMs?: (attempt: number) => number;
}

/** ws(s):// URL of a conversation's event socket, preserving any path prefix. */
export function buildSocketUrl(baseUrl: string, conversationId: string): string {
	const normalized = normalizeBaseUrl(baseUrl);
	const url = new URL(normalized);
	if (!conversationId || !conversationId.trim()) throw new Error('Conversation ID is required');
	url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
	url.pathname = `${url.pathname.replace(/\/$/, '')}/sockets/events/${encodeURIComponent(conversationId.trim())}`;
	url.search = '';
	url.hash = '';
	return url.toString();
}

/** First-frame auth message the Agent Server's WebSocket expects. */
export function authFrameFor(scheme: 'session-api-key' | 'bearer', apiKey: string): string {
	return JSON.stringify(
		scheme === 'bearer' ? { type: 'auth', token: apiKey } : { type: 'auth', session_api_key: apiKey },
	);
}

/** Accept both a bare event and an envelope such as { type: 'event', event: {...} }. */
export function extractEvent(payload: unknown): Record<string, unknown> | null {
	if (!payload || typeof payload !== 'object') return null;
	const record = payload as Record<string, unknown>;
	if (record.event && typeof record.event === 'object') return record.event as Record<string, unknown>;
	if (typeof record.kind === 'string' || typeof record.id === 'string') return record;
	return null;
}

export function backoffDelay(attempt: number): number {
	return Math.min(1000 * 2 ** Math.max(attempt - 1, 0), 30000);
}

/** Bounded insertion-ordered dedupe set. */
export class DedupeWindow {
	private readonly seen = new Set<string>();
	private readonly order: string[] = [];

	constructor(private readonly max: number) {}

	/** Returns true when the id is new and should be emitted. */
	accept(id: string): boolean {
		if (this.seen.has(id)) return false;
		this.seen.add(id);
		this.order.push(id);
		while (this.order.length > Math.max(this.max, 1)) {
			const evicted = this.order.shift();
			if (evicted) this.seen.delete(evicted);
		}
		return true;
	}

	get size(): number {
		return this.seen.size;
	}
}

export function eventDedupeKey(event: Record<string, unknown>): string {
	if (typeof event.id === 'string' && event.id) return event.id;
	return createHash('sha256').update(JSON.stringify(event)).digest('hex').slice(0, 32);
}

/**
 * One authenticated, reconnecting event socket. Owns only its own connection
 * state, so several instances can stream from different servers concurrently.
 */
export class EventStream {
	private socket: SocketLike | undefined;
	private stopped = false;
	private attemptCount = 0;
	private timer: unknown;
	private readonly dedupe: DedupeWindow;
	private readonly delay: (fn: () => void, ms: number) => unknown;
	private readonly clear: (handle: unknown) => void;

	constructor(private readonly options: EventStreamOptions) {
		this.dedupe = options.dedupe ?? new DedupeWindow(options.dedupeWindow ?? 1000);
		this.delay = options.setTimeoutFn ?? scheduleTimer;
		this.clear = options.clearTimeoutFn ?? cancelTimer;
	}

	get attempts(): number {
		return this.attemptCount;
	}

	get isConnected(): boolean {
		return this.socket !== undefined;
	}

	start(): void {
		if (this.socket !== undefined || this.timer !== undefined) return;
		this.stopped = false;
		void this.connect();
	}

	stop(): void {
		this.stopped = true;
		if (this.timer !== undefined) {
			this.clear(this.timer);
			this.timer = undefined;
		}
		const socket = this.socket;
		this.socket = undefined;
		try {
			socket?.close();
		} catch {
			// already closed
		}
	}

	private async connect(): Promise<void> {
		if (this.stopped) return;
		if (this.options.beforeConnect) {
			try {
				await this.options.beforeConnect();
			} catch (error) {
				this.options.onLog?.(`OpenHands trigger: pre-connect step failed: ${(error as Error).message}`);
			}
		}
		if (this.stopped) return;
		let socket: SocketLike;
		try {
			socket = this.options.createSocket(this.options.url);
		} catch (error) {
			this.options.onLog?.(`OpenHands trigger: could not open socket: ${(error as Error).message}`);
			this.scheduleReconnect();
			return;
		}
		this.socket = socket;
		socket.on('open', () => {
			this.attemptCount = 0;
			socket.send(this.options.authFrame);
		});
		socket.on('message', (data: unknown) => {
			let parsed: unknown;
			try {
				parsed = JSON.parse(String((data as { toString(): string })?.toString?.() ?? data));
			} catch {
				return;
			}
			const event = extractEvent(parsed);
			if (!event) return;
			this.options.onAnyEvent?.(event);
			const kind = typeof event.kind === 'string' ? event.kind : '';
			const kinds = this.options.kinds ?? [];
			if (kinds.length && !kinds.includes(kind)) return;
			if (!this.dedupe.accept(eventDedupeKey(event))) return;
			this.options.onEvent(event);
		});
		socket.on('error', (error: unknown) => {
			this.options.onLog?.(`OpenHands trigger socket error: ${(error as Error)?.message ?? String(error)}`);
		});
		socket.on('close', () => {
			if (this.socket === socket) this.socket = undefined;
			if (!this.stopped) this.scheduleReconnect();
		});
	}

	private scheduleReconnect(): void {
		if (this.stopped) return;
		if (this.options.reconnect === false) {
			this.options.onLog?.('OpenHands trigger: socket closed and reconnect is disabled.');
			return;
		}
		const maxAttempts = this.options.maxAttempts ?? 10;
		if (this.attemptCount >= maxAttempts) {
			this.options.onLog?.(`OpenHands trigger: giving up after ${this.attemptCount} reconnect attempts.`);
			return;
		}
		this.attemptCount += 1;
		const delayMs = (this.options.backoffMs ?? backoffDelay)(this.attemptCount);
		this.timer = this.delay(() => {
			this.timer = undefined;
			void this.connect();
		}, delayMs);
	}
}

/** Split a trigger's conversation field into ids (comma, semicolon, space or newline). */
export function parseConversationIds(text: string): string[] {
	return Array.from(
		new Set(
			String(text ?? '')
				.split(/[\s,;]+/)
				.map((entry) => entry.trim())
				.filter(Boolean),
		),
	);
}

/** Coalesce events into bounded batches for the trigger node. */
export class EventBatcher {
	private buffer: Record<string, unknown>[] = [];
	private timer: unknown;

	constructor(
		private readonly options: {
			batchSize: number;
			windowMs: number;
			flush: (events: Record<string, unknown>[]) => void;
			setTimeoutFn?: (fn: () => void, ms: number) => unknown;
			clearTimeoutFn?: (handle: unknown) => void;
		},
	) {}

	push(event: Record<string, unknown>): void {
		this.buffer.push(event);
		if (this.buffer.length >= Math.max(this.options.batchSize, 1)) {
			this.flushNow();
			return;
		}
		this.arm();
	}

	private arm(): void {
		if (this.timer !== undefined || this.options.windowMs <= 0) return;
		const setTimer = this.options.setTimeoutFn ?? scheduleTimer;
		this.timer = setTimer(() => this.flushNow(), this.options.windowMs);
	}

	flushNow(): void {
		if (this.timer !== undefined) {
			const clearTimer = this.options.clearTimeoutFn ?? cancelTimer;
			clearTimer(this.timer);
			this.timer = undefined;
		}
		const events = this.buffer;
		this.buffer = [];
		if (events.length) this.options.flush(events);
	}

	get size(): number {
		return this.buffer.length;
	}
}
