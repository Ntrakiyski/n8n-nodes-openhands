const test = require('node:test');
const assert = require('node:assert/strict');
const { recentEvents, detectPending, runTaskWith } = require('../dist/nodes/OpenHands/core.js');

function eventTransport(events) {
	const calls = [];
	return {
		calls,
		fingerprint: 'oh-test',
		requestJson: async (operation, args) => {
			calls.push({ operation: operation.operation, args });
			if (operation.operation === 'searchEvents') return { items: events };
			if (operation.operation === 'getConversation') return { id: 'c1', execution_status: 'waiting_for_confirmation' };
			throw new Error(`unexpected ${operation.operation}`);
		},
	};
}

test('recentEvents asks for the newest page and returns chronological order', async () => {
	const transport = eventTransport([
		{ id: 'e3', timestamp: '2026-01-03T00:00:00Z' },
		{ id: 'e2', timestamp: '2026-01-02T00:00:00Z' },
		{ id: 'e1', timestamp: '2026-01-01T00:00:00Z' },
	]);
	const events = await recentEvents(transport, 'c1', 10);
	assert.equal(transport.calls[0].args.query.sort_order, 'TIMESTAMP_DESC');
	assert.deepEqual(events.map((event) => event.id), ['e1', 'e2', 'e3']);
});

test('recentEvents tolerates a server that answers ascending', async () => {
	const transport = eventTransport([
		{ id: 'e1', timestamp: '2026-01-01T00:00:00Z' },
		{ id: 'e2', timestamp: '2026-01-02T00:00:00Z' },
	]);
	const events = await recentEvents(transport, 'c1', 10);
	assert.deepEqual(events.map((event) => event.id), ['e1', 'e2']);
});

test('detectPending reads events for a pending confirmation', async () => {
	const transport = eventTransport([{ id: 'a1', kind: 'ActionEvent', tool_name: 'terminal', action: { command: 'ls' } }]);
	const detected = await detectPending(transport, 'c1', { execution_status: 'waiting_for_confirmation' });
	assert.equal(detected.pending, 'confirmation');
	assert.equal(detected.events.length, 1);
	assert.equal(detected.events[0].id, 'a1');
});

test('runTaskWith honours Return Immediately instead of waiting', async () => {
	const calls = [];
	const ctx = {
		getNode: () => ({ name: 'OpenHands' }),
		getNodeParameter: (name, _index, fallback) => {
			if (name === 'task') return 'do the thing';
			if (name === 'path_conversation_id') return 'c1';
			if (name === 'expectedConnectionFingerprint') return '';
			return fallback;
		},
	};
	const transport = {
		fingerprint: 'oh-test',
		requestJson: async (operation) => {
			calls.push(operation.operation);
			if (operation.operation === 'sendMessage') return {};
			if (operation.operation === 'getConversation') return { id: 'c1', execution_status: 'running' };
			if (operation.operation === 'searchEvents') return { items: [] };
			if (operation.operation === 'getAgentFinalResponse') throw new Error('must not ask for a final response');
			throw new Error(`unexpected ${operation.operation}`);
		},
	};
	const [item] = await runTaskWith(ctx, transport, 0, { waitSeconds: 0, returnImmediately: true });
	assert.equal(item.json.waitExhausted, false);
	assert.equal(item.json.polls, 0);
	assert.equal(item.json.finalResponse, null);
	assert.ok(!calls.includes('getAgentFinalResponse'));
});
