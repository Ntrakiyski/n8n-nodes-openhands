const test = require('node:test');
const assert = require('node:assert/strict');
const {
	normalizeExecutionState,
	findPendingAskUser,
	findPendingConfirmation,
	lastAssistantMessage,
} = require('../dist/nodes/OpenHands/state.js');

test('normalizeExecutionState covers every raw status', () => {
	const cases = {
		finished: ['completed', true],
		running: ['running', false],
		waiting_for_confirmation: ['waiting_for_confirmation', false],
		paused: ['waiting_for_user', false],
		idle: ['idle', false],
		error: ['failed', false],
		stuck: ['unknown', false],
		deleting: ['unknown', false],
		something_new: ['unknown', false],
		'': ['unknown', false],
	};
	for (const [raw, [state, complete]] of Object.entries(cases)) {
		assert.deepEqual(normalizeExecutionState(raw), { state, complete }, raw);
	}
});

test('waiting and unknown states are never complete', () => {
	for (const raw of ['running', 'paused', 'waiting_for_confirmation', 'stuck', 'idle']) {
		assert.equal(normalizeExecutionState(raw, 'ask_user').complete, false, raw);
	}
	assert.deepEqual(normalizeExecutionState('running', 'ask_user'), { state: 'waiting_for_user', complete: false });
	assert.deepEqual(normalizeExecutionState('finished', 'confirmation'), { state: 'waiting_for_confirmation', complete: false });
	assert.deepEqual(normalizeExecutionState('finished', 'ask_user'), { state: 'waiting_for_user', complete: false });
});

test('findPendingAskUser pairs actions with answers newest-first', () => {
	const events = [
		{ id: 'e1', kind: 'ActionEvent', tool_name: 'ask_user', tool_call_id: 'ask-1', action: { kind: 'AskUserAction', question: 'First?', options: [{ label: 'A' }] } },
		{ id: 'e2', kind: 'AskUserAnswerEvent', ask_id: 'e1' },
		{ id: 'e3', kind: 'ActionEvent', tool_name: 'ask_user', tool_call_id: 'ask-2', action: { kind: 'AskUserAction', question: 'Second?', options: [{ label: 'Yes' }, { label: 'No', consequence: 'stops' }], recommended: 0 } },
	];
	const pending = findPendingAskUser(events);
	// The server binds answers to the ask_user ActionEvent id.
	assert.equal(pending.askId, 'e3');
	assert.equal(pending.question, 'Second?');
	assert.equal(pending.options.length, 2);
	assert.equal(pending.recommended, 0);
	assert.equal(findPendingAskUser(events.slice(0, 2)), null);
});

test('findPendingConfirmation returns the newest unobserved action', () => {
	const events = [
		{ id: 'a1', kind: 'ActionEvent', tool_name: 'terminal', tool_call_id: 't1', tool_call: { id: 't1' }, action: { command: 'ls' } },
		{ id: 'o1', kind: 'ObservationEvent', action_id: 'a1', tool_call_id: 't1' },
		{ id: 'a2', kind: 'ActionEvent', tool_name: 'terminal', tool_call_id: 't2', tool_call: { id: 't2' }, action: { command: 'rm x' } },
	];
	const pending = findPendingConfirmation(events);
	assert.equal(pending.actionEventId, 'a2');
	assert.equal(pending.toolName, 'terminal');
	assert.match(pending.payloadHash, /^[0-9a-f]{64}$/);
	assert.equal(findPendingConfirmation(events.slice(0, 2)), null);
});

test('lastAssistantMessage reads agent text parts only', () => {
	const events = [
		{ kind: 'MessageEvent', source: 'user', llm_message: { content: [{ type: 'text', text: 'do it' }] } },
		{ kind: 'MessageEvent', source: 'agent', llm_message: { content: [{ type: 'text', text: 'part one' }, { type: 'text', text: 'part two' }] } },
		{ kind: 'ObservationEvent' },
	];
	assert.equal(lastAssistantMessage(events), 'part one\npart two');
	assert.equal(lastAssistantMessage([]), null);
});
