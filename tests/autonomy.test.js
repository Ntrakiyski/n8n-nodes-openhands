const test = require('node:test');
const assert = require('node:assert/strict');
const {
	parseLines,
	analyzeEvents,
	buildPendingCard,
	buildRestoreCommand,
	shellQuote,
	conversationCount,
} = require('../dist/nodes/OpenHands/autonomy.js');

test('conversationCount accepts the bare integer and wrapped bodies', () => {
	assert.equal(conversationCount(7), 7);
	assert.equal(conversationCount({ count: 9 }), 9);
	assert.equal(conversationCount({}), null);
	assert.equal(conversationCount(undefined), null);
});

test('parseLines trims, splits and drops empty lines', () => {
	assert.deepEqual(parseLines(' one \n\n two\r\nthree  \n'), ['one', 'two', 'three']);
	assert.deepEqual(parseLines(''), []);
	assert.deepEqual(parseLines(undefined), []);
});

test('analyzeEvents counts kinds, tools, errors and assistant messages', () => {
	const events = [
		{ kind: 'SystemPromptEvent' },
		{ kind: 'MessageEvent', source: 'user' },
		{ kind: 'ActionEvent', tool_name: 'terminal' },
		{ kind: 'ObservationEvent', tool_name: 'terminal' },
		{ kind: 'ActionEvent', tool_name: 'terminal' },
		{ kind: 'ActionEvent', tool_name: 'file_editor' },
		{ kind: 'AgentErrorEvent' },
		{ kind: 'MessageEvent', source: 'agent' },
	];
	const analysis = analyzeEvents(events);
	assert.equal(analysis.eventCount, 8);
	assert.equal(analysis.actions, 3);
	assert.equal(analysis.observations, 1);
	assert.equal(analysis.errors, 1);
	assert.equal(analysis.assistantMessages, 1);
	assert.deepEqual(analysis.toolCalls, { terminal: 2, file_editor: 1 });
	assert.equal(analysis.eventCounts.MessageEvent, 2);
});

test('buildPendingCard reports confirmation and ask_user cards', () => {
	const confirmation = buildPendingCard(
		{ id: 'c1', execution_status: 'waiting_for_confirmation' },
		[{ id: 'a1', kind: 'ActionEvent', tool_name: 'terminal', tool_call: { id: 't1' }, action: { command: 'rm x' } }],
	);
	assert.equal(confirmation.type, 'confirmation');
	assert.equal(confirmation.interactionId, 'a1');
	assert.match(confirmation.payloadHash, /^[0-9a-f]{64}$/);

	const ask = buildPendingCard(
		{ id: 'c2', execution_status: 'running' },
		[{ id: 'a2', kind: 'ActionEvent', tool_name: 'ask_user', action: { kind: 'AskUserAction', question: 'Which?', options: [{ label: 'A' }] } }],
	);
	assert.equal(ask.type, 'ask_user');
	assert.equal(ask.askId, 'a2');
	assert.equal(ask.question, 'Which?');

	assert.equal(buildPendingCard({ id: 'c3', execution_status: 'finished' }, []), null);
	assert.equal(buildPendingCard({ execution_status: 'running' }, []), null);
});

test('buildRestoreCommand quotes paths and unzips in the runtime', () => {
	assert.equal(shellQuote('/workspace/a b'), "'/workspace/a b'");
	assert.equal(shellQuote("it's"), "'it'\\''s'");
	const command = buildRestoreCommand('/tmp/x.zip', '/workspace/target dir');
	assert.ok(command.includes("unzip -o '/tmp/x.zip' -d '/workspace/target dir'"));
	assert.ok(command.startsWith("mkdir -p '/workspace/target dir'"));
	assert.ok(command.endsWith("rm -f '/tmp/x.zip'"));
});
