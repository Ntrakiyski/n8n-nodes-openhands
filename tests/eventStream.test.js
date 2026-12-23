const test = require('node:test');
const assert = require('node:assert/strict');
const {
	EventStream,
	DedupeWindow,
	buildSocketUrl,
	authFrameFor,
	extractEvent,
	backoffDelay,
	eventDedupeKey,
} = require('../dist/nodes/OpenHandsTrigger/eventStream.js');

class FakeSocket {
	constructor(url) {
		this.url = url;
		this.sent = [];
		this.closed = false;
		this.handlers = {};
	}
	on(event, handler) {
		(this.handlers[event] ??= []).push(handler);
	}
	send(data) {
		this.sent.push(data);
	}
	close() {
		this.closed = true;
		this.fire('close');
	}
	fire(event, ...args) {
		for (const handler of this.handlers[event] ?? []) handler(...args);
	}
	emitMessage(payload) {
		this.fire('message', Buffer.from(JSON.stringify(payload)));
	}
}

function harness(options = {}) {
	const sockets = [];
	const events = [];
	const logs = [];
	const timers = [];
	const stream = new EventStream({
		url: 'wss://agent.example.com/sockets/events/c1',
		authFrame: authFrameFor('session-api-key', 'key-1'),
		kinds: [],
		dedupeWindow: 10,
		reconnect: true,
		maxAttempts: 3,
		createSocket: (url) => {
			const socket = new FakeSocket(url);
			sockets.push(socket);
			return socket;
		},
		onEvent: (event) => events.push(event),
		onLog: (message) => logs.push(message),
		setTimeoutFn: (fn, ms) => {
			timers.push({ fn, ms });
			return timers.length - 1;
		},
		clearTimeoutFn: (handle) => {
			if (timers[handle]) timers[handle].cancelled = true;
		},
		...options,
	});
	return { stream, sockets, events, logs, timers };
}

test('buildSocketUrl maps http(s) to ws(s) and keeps the path prefix', () => {
	assert.equal(buildSocketUrl('https://agent.example.com', 'abc'), 'wss://agent.example.com/sockets/events/abc');
	assert.equal(buildSocketUrl('http://127.0.0.1:8000/', 'a b'), 'ws://127.0.0.1:8000/sockets/events/a%20b');
	assert.equal(buildSocketUrl('https://agent.example.com/prefix/', 'abc'), 'wss://agent.example.com/prefix/sockets/events/abc');
	assert.throws(() => buildSocketUrl('https://agent.example.com', '  '), /Conversation ID/);
});

test('authFrameFor uses the first-frame auth message', () => {
	assert.deepEqual(JSON.parse(authFrameFor('session-api-key', 'k')), { type: 'auth', session_api_key: 'k' });
	assert.deepEqual(JSON.parse(authFrameFor('bearer', 'jwt')), { type: 'auth', token: 'jwt' });
});

test('extractEvent unwraps envelopes and ignores junk', () => {
	assert.deepEqual(extractEvent({ type: 'event', event: { kind: 'MessageEvent', id: '1' } }), { kind: 'MessageEvent', id: '1' });
	assert.deepEqual(extractEvent({ kind: 'ActionEvent', id: '2' }), { kind: 'ActionEvent', id: '2' });
	assert.equal(extractEvent({ hello: 'world' }), null);
	assert.equal(extractEvent('nope'), null);
});

test('backoffDelay grows exponentially and is capped', () => {
	assert.equal(backoffDelay(1), 1000);
	assert.equal(backoffDelay(2), 2000);
	assert.equal(backoffDelay(3), 4000);
	assert.equal(backoffDelay(10), 30000);
});

test('EventStream sends the auth frame on open and emits filtered, deduped events', () => {
	const seen = [];
	const { stream, sockets, events } = harness({ kinds: ['MessageEvent'], onAnyEvent: (event) => seen.push(event.id) });
	stream.start();
	const socket = sockets[0];
	socket.fire('open');
	assert.deepEqual(socket.sent, [authFrameFor('session-api-key', 'key-1')]);
	socket.emitMessage({ kind: 'MessageEvent', id: 'e1', text: 'a' });
	socket.emitMessage({ kind: 'MessageEvent', id: 'e1', text: 'a' });
	socket.emitMessage({ kind: 'ObservationEvent', id: 'e2' });
	socket.emitMessage({ event: { kind: 'MessageEvent', id: 'e3' } });
	assert.deepEqual(events.map((e) => e.id), ['e1', 'e3']);
	assert.deepEqual(seen, ['e1', 'e1', 'e2', 'e3'], 'onAnyEvent sees events before kind filtering and dedupe');
});

test('EventStream awaits beforeConnect before every connect and reconnect', async () => {
	const calls = [];
	const { stream, sockets, timers } = harness({
		beforeConnect: async () => {
			calls.push('backfill');
		},
	});
	stream.start();
	await new Promise((resolve) => setImmediate(resolve));
	assert.equal(calls.length, 1);
	assert.equal(sockets.length, 1);
	sockets[0].fire('close');
	timers[0].fn();
	await new Promise((resolve) => setImmediate(resolve));
	assert.equal(calls.length, 2);
	assert.equal(sockets.length, 2);
});

test('EventStream reconnects with backoff and resets attempts on open', () => {
	const { stream, sockets, timers } = harness();
	stream.start();
	sockets[0].fire('open');
	sockets[0].fire('close');
	assert.equal(stream.attempts, 1);
	assert.equal(timers.length, 1);
	assert.equal(timers[0].ms, 1000);
	timers[0].fn();
	assert.equal(sockets.length, 2);
	sockets[1].fire('open');
	sockets[1].fire('close');
	assert.equal(stream.attempts, 1, 'attempt reset after a successful open');
});

test('EventStream stops reconnecting after max attempts or stop()', () => {
	const { stream, sockets, timers } = harness();
	stream.start();
	for (let i = 0; i < 3; i++) {
		sockets[sockets.length - 1].fire('close');
		timers[timers.length - 1].fn();
	}
	sockets[sockets.length - 1].fire('close');
	assert.equal(timers.length, 3, 'no timer after max attempts');

	const other = harness();
	other.stream.start();
	other.sockets[0].fire('open');
	other.stream.stop();
	assert.equal(other.sockets[0].closed, true);
	other.sockets[0].fire('close');
	assert.equal(other.timers.length, 0, 'no reconnect after stop');
});

test('two streams keep their sockets and dedupe windows isolated', () => {
	const a = harness();
	const b = harness({ url: 'wss://other.example.com/sockets/events/c2' });
	a.stream.start();
	b.stream.start();
	a.sockets[0].fire('open');
	b.sockets[0].fire('open');
	a.sockets[0].emitMessage({ kind: 'MessageEvent', id: 'same-id' });
	b.sockets[0].emitMessage({ kind: 'MessageEvent', id: 'same-id' });
	assert.equal(a.events.length, 1);
	assert.equal(b.events.length, 1, 'same id on another server is not deduplicated across streams');
	assert.equal(a.sockets[0].url.includes('agent.example.com'), true);
	assert.equal(b.sockets[0].url.includes('other.example.com'), true);
});

test('DedupeWindow evicts oldest ids and eventDedupeKey falls back to a hash', () => {
	const window = new DedupeWindow(2);
	assert.equal(window.accept('a'), true);
	assert.equal(window.accept('b'), true);
	assert.equal(window.accept('a'), false);
	assert.equal(window.accept('c'), true);
	assert.equal(window.accept('a'), true, 'a was evicted');
	assert.match(eventDedupeKey({ kind: 'MessageEvent' }), /^[0-9a-f]{32}$/);
	assert.equal(eventDedupeKey({ id: 'x' }), 'x');
});

test('parseConversationIds accepts separators and removes duplicates', () => {
	const { parseConversationIds } = require('../dist/nodes/OpenHandsTrigger/eventStream.js');
	assert.deepEqual(parseConversationIds(' a, b\nc; a '), ['a', 'b', 'c']);
	assert.deepEqual(parseConversationIds(''), []);
});

test('EventBatcher coalesces events by size and window', () => {
	const { EventBatcher } = require('../dist/nodes/OpenHandsTrigger/eventStream.js');
	const flushes = [];
	const timers = [];
	const batcher = new EventBatcher({
		batchSize: 2,
		windowMs: 100,
		flush: (events) => flushes.push(events.map((e) => e.id)),
		setTimeoutFn: (fn, ms) => { timers.push({ fn, ms }); return timers.length - 1; },
		clearTimeoutFn: () => {},
	});
	batcher.push({ id: 'a' });
	assert.equal(batcher.size, 1);
	assert.equal(timers.length, 1);
	batcher.push({ id: 'b' });
	assert.deepEqual(flushes, [['a', 'b']]);
	assert.equal(batcher.size, 0);
	batcher.push({ id: 'c' });
	timers[1].fn();
	assert.deepEqual(flushes, [['a', 'b'], ['c']]);
});
