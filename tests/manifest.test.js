const test = require('node:test');
const assert = require('node:assert/strict');
const { ROUTE_MANIFEST, CONTRACT_VERSION, CONTRACT_SHA256 } = require('../dist/src/generated/route-manifest.js');
const { OpenHandsTransport } = require('../dist/nodes/OpenHands/transport.js');
const { buildNodeProperties, resolveOperation } = require('../dist/nodes/OpenHands/properties.js');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.resolve(__dirname, '..');

test('manifest is generated from the pinned contract', () => {
	assert.equal(CONTRACT_VERSION, '1.73.1');
	const raw = fs.readFileSync(path.join(root, 'openapi', 'openapi-1.73.1.json'));
	assert.equal(crypto.createHash('sha256').update(raw).digest('hex'), CONTRACT_SHA256);
	const doc = JSON.parse(raw.toString('utf8'));
	assert.equal(doc.info.version, CONTRACT_VERSION);
	for (const op of ROUTE_MANIFEST) {
		const route = doc.paths[op.path];
		assert.ok(route, `route ${op.path} exists`);
		assert.ok(route[op.method.toLowerCase()], `${op.method} ${op.path} exists`);
	}
});

test('resource/operation pairs are unique', () => {
	const seen = new Set();
	for (const op of ROUTE_MANIFEST) {
		const key = `${op.resource}.${op.operation}`;
		assert.ok(!seen.has(key), `duplicate ${key}`);
		seen.add(key);
	}
});

test('every operation is exposed in the node UI', () => {
	const properties = buildNodeProperties();
	const operationSelects = properties.filter((p) => p.name === 'operation' && p.type === 'options');
	const exposed = new Set();
	for (const select of operationSelects) {
		for (const option of select.options) exposed.add(option.value);
	}
	for (const op of ROUTE_MANIFEST) assert.ok(exposed.has(op.operation), `exposed ${op.operation}`);
	assert.ok(exposed.has('runTask'));
});

test('operation selector does not trigger MCP discriminator expansion', () => {
	const properties = buildNodeProperties();
	const operationSelects = properties.filter((p) => p.name === 'operation' && p.type === 'options');
	assert.equal(operationSelects.length, 1);
	const [select] = operationSelects;
	// n8n's MCP type generator expands one full parameter type per
	// resource/operation pair when the operation selector carries
	// `show.resource`. That turned this node's definition into ~700 KB of
	// TypeScript, which the MCP could not return. One selector with
	// per-option displayOptions keeps the UI filtering without expanding.
	assert.equal(select.displayOptions, undefined);
	const exposed = new Set(select.options.map((option) => option.value));
	for (const op of ROUTE_MANIFEST) assert.ok(exposed.has(op.operation), `exposed ${op.operation}`);
	for (const option of select.options) {
		assert.equal(option.displayOptions?.show?.resource?.length, 1, `${option.value} is scoped to its resource`);
	}
	// Hidden per-resource twins keep n8n's Actions catalog populated without
	// being picked up by the MCP generator (which only reads `type: 'options'`).
	const hidden = properties.filter((p) => p.name === 'operation' && p.type === 'hidden');
	assert.equal(hidden.length, 6);
	let hiddenOptions = 0;
	for (const twin of hidden) {
		assert.ok(twin.displayOptions?.show?.resource?.length);
		assert.ok(twin.displayOptions?.hide?.resource?.length);
		for (const option of twin.options) assert.ok(exposed.has(option.value));
		hiddenOptions += twin.options.length;
	}
	assert.equal(hiddenOptions, select.options.length);
});

test('resolveOperation falls back when a resource switch leaves a stale operation', () => {
	assert.equal(resolveOperation('conversation', 'runTask'), 'runTask');
	assert.equal(resolveOperation('server', 'runTask'), 'healthRoute');
	assert.equal(resolveOperation('conversation', 'notAnOperation'), 'runTask');
});

test('secret-bearing body fields are rendered as password inputs or omitted', () => {
	const properties = buildNodeProperties();
	const passwordFields = properties.filter((p) => p.typeOptions?.password);
	assert.ok(passwordFields.some((p) => p.name === 'body_value'), 'createSecret value is a password field');
});

test('transport keeps no state between two servers', async () => {
	const callsA = [];
	const callsB = [];
	const mkHost = (calls) => ({ httpRequest: async (options) => { calls.push(options); return { ok: true }; } });
	const a = new OpenHandsTransport(mkHost(callsA), { baseUrl: 'https://a.example.com', apiKey: 'key-a' });
	const b = new OpenHandsTransport(mkHost(callsB), { baseUrl: 'https://b.example.com', apiKey: 'key-b' });
	const op = ROUTE_MANIFEST.find((entry) => entry.operation === 'getConversation');
	await Promise.all([
		a.requestJson(op, { path: { conversation_id: 'c1' } }),
		b.requestJson(op, { path: { conversation_id: 'c2' } }),
	]);
	assert.equal(callsA[0].url, 'https://a.example.com/api/conversations/c1');
	assert.equal(callsA[0].headers['X-Session-API-Key'], 'key-a');
	assert.equal(callsB[0].url, 'https://b.example.com/api/conversations/c2');
	assert.equal(callsB[0].headers['X-Session-API-Key'], 'key-b');
	assert.notEqual(a.fingerprint, b.fingerprint);
});

test('a failing server does not poison another connection', async () => {
	const failing = { httpRequest: async () => { const e = new Error('down'); e.httpCode = 503; throw e; } };
	const healthy = { httpRequest: async () => ({ ok: true }) };
	const op = ROUTE_MANIFEST.find((entry) => entry.operation === 'getConversation');
	const bad = new OpenHandsTransport(failing, { baseUrl: 'https://down.example.com', apiKey: 'k' }, { retryDelaysMs: [0] });
	const good = new OpenHandsTransport(healthy, { baseUrl: 'https://up.example.com', apiKey: 'k' });
	await assert.rejects(() => bad.requestJson(op, { path: { conversation_id: 'x' } }));
	assert.deepEqual(await good.requestJson(op, { path: { conversation_id: 'y' } }), { ok: true });
});
