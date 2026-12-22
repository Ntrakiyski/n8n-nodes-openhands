const test = require('node:test');
const assert = require('node:assert/strict');
const {
	parseAdvancedJson,
	assertNoSecretKeys,
	mergeWithTyped,
	buildConfirmationPolicy,
	buildStartPayload,
	textContent,
} = require('../dist/nodes/OpenHands/agentConfig.js');
const { ROUTE_MANIFEST } = require('../dist/src/generated/route-manifest.js');

const startOp = ROUTE_MANIFEST.find((op) => op.operation === 'startConversation');

test('assertNoSecretKeys rejects secret-bearing keys at any depth', () => {
	assert.throws(() => assertNoSecretKeys({ llm: { api_key: 'x' } }), /api_key/);
	assert.throws(() => assertNoSecretKeys({ nested: [{ session_api_key: 'x' }] }), /session_api_key/);
	assert.throws(() => assertNoSecretKeys({ headers: { Authorization: 'x' } }), /Authorization/);
	assert.doesNotThrow(() => assertNoSecretKeys({ max_output_tokens: 10, tools: ['terminal'] }));
});

test('assertNoSecretKeys rejects known secret values', () => {
	assert.throws(() => assertNoSecretKeys({ model: 'gpt', base_url: 'https://x', extra: 'sk-very-secret' }, ['sk-very-secret']), /credential value/);
});

test('parseAdvancedJson enforces allowed keys and reserved top-level fields', () => {
	assert.deepEqual(parseAdvancedJson('{"max_iterations": 5}', { allowedKeys: ['max_iterations'], context: 'test' }), { max_iterations: 5 });
	assert.throws(() => parseAdvancedJson('{"nope": 1}', { allowedKeys: ['max_iterations'], context: 'test' }), /not part of/);
	assert.throws(() => parseAdvancedJson('{"workspace": {}}', { allowedKeys: ['workspace'], forbiddenTopLevel: ['workspace'], context: 'test' }), /typed field/);
	assert.throws(() => parseAdvancedJson('[1]', { context: 'test' }), /must be a JSON object/);
	assert.throws(() => parseAdvancedJson('{oops', { context: 'test' }), /invalid/);
	assert.equal(parseAdvancedJson('', { context: 'test' }), undefined);
});

test('mergeWithTyped gives typed fields precedence', () => {
	const merged = mergeWithTyped({ workspace: { working_dir: '/advanced' }, max_iterations: 1 }, { workspace: { working_dir: '/typed' } });
	assert.deepEqual(merged.workspace, { working_dir: '/typed' });
	assert.equal(merged.max_iterations, 1);
});

test('confirmation policies map to SDK shapes', () => {
	assert.deepEqual(buildConfirmationPolicy('always'), { kind: 'AlwaysConfirm' });
	assert.deepEqual(buildConfirmationPolicy('never'), { kind: 'NeverConfirm' });
	assert.deepEqual(buildConfirmationPolicy('risky', 'MEDIUM', false), { kind: 'ConfirmRisky', threshold: 'MEDIUM', confirm_unknown: false });
});

test('buildStartPayload builds an inline agent with credential-held keys', () => {
	const payload = buildStartPayload(
		{
			agentSource: 'inline',
			llmModel: 'openai/gpt-6.1-sol',
			tools: ['terminal', 'file_editor'],
			systemPrompt: 'be brief',
			skillsJson: '["demo"]',
			workspaceDir: '/workspace/project',
			confirmationPolicy: 'always',
			maxIterations: 10,
			advancedJson: '{"autotitle": false}',
		},
		{ apiKey: 'llm-key-123', baseUrl: 'https://llm.example.com/v1' },
		startOp,
	);
	assert.equal(payload.extras.workspace.working_dir, '/workspace/project');
	assert.equal(payload.extras.confirmation_policy.kind, 'AlwaysConfirm');
	assert.equal(payload.extras.autotitle, false);
	assert.equal(payload.extras.max_iterations, 10);
	assert.equal(payload.agent.llm.model, 'openai/gpt-6.1-sol');
	assert.equal(payload.agent.llm.api_key, 'llm-key-123');
	assert.equal(payload.agent.llm.base_url, 'https://llm.example.com/v1');
	assert.deepEqual(payload.agent.tools, [
		{ name: 'terminal', params: {} },
		{ name: 'file_editor', params: {} },
	]);
	assert.deepEqual(payload.agent.agent_context.skills, ['demo']);
});

test('buildStartPayload uses a server profile by id', () => {
	const payload = buildStartPayload(
		{ agentSource: 'profile', agentProfileId: 'profile-uuid', workspaceDir: '/w', confirmationPolicy: 'never' },
		undefined,
		startOp,
	);
	assert.equal(payload.extras.agent_profile_id, 'profile-uuid');
	assert.equal(payload.extras.agent, undefined);
	assert.equal(payload.extras.confirmation_policy.kind, 'NeverConfirm');
});

test('buildStartPayload rejects secrets in advanced JSON and missing workspace', () => {
	assert.throws(() => buildStartPayload({ workspaceDir: '' }, undefined, startOp), /Workspace Directory is required/);
	assert.throws(
		() => buildStartPayload({ workspaceDir: '/w', advancedJson: '{"agent":{"llm":{"api_key":"x"}}}' }, undefined, startOp),
		/api_key/,
	);
	assert.throws(() => buildStartPayload({ workspaceDir: '/w', advancedJson: '{"confirmation_policy":{"kind":"NeverConfirm"}}' }, undefined, startOp), /typed field/);
});

test('textContent produces a text content part', () => {
	assert.deepEqual(textContent('hello'), [{ type: 'text', text: 'hello' }]);
});
