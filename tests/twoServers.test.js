const test = require('node:test');
const assert = require('node:assert/strict');
const { ROUTE_MANIFEST } = require('../dist/src/generated/route-manifest.js');
const { OpenHandsTransport } = require('../dist/nodes/OpenHands/transport.js');
const { assertFingerprint } = require('../dist/nodes/OpenHands/special.js');
const { connectionFingerprint } = require('../dist/nodes/OpenHands/connection.js');
const { getAgentProfiles, getTools } = require('../dist/nodes/OpenHands/OpenHands.node.js');

const op = (name) => ROUTE_MANIFEST.find((entry) => entry.operation === name);

test('assertFingerprint rejects a conversation from another server', () => {
	const transport = new OpenHandsTransport({ httpRequest: async () => ({}) }, { baseUrl: 'https://a.example.com', apiKey: 'key-a' });
	const other = connectionFingerprint({ baseUrl: 'https://b.example.com', apiKey: 'key-b' });
	const ctx = (value) => ({
		getNodeParameter: (name, _index, fallback) => (name === 'expectedConnectionFingerprint' ? value : fallback),
		getNode: () => ({ name: 'OpenHands' }),
	});
	assert.throws(() => assertFingerprint(ctx(other), transport, 0), /fingerprint mismatch/i);
	assert.doesNotThrow(() => assertFingerprint(ctx(transport.fingerprint), transport, 0));
	assert.doesNotThrow(() => assertFingerprint(ctx(''), transport, 0));
});

test('binary traffic goes to the server selected on each node', async () => {
	const callsA = [];
	const callsB = [];
	const mkHost = (calls, label) => ({
		httpRequest: async (options) => {
			calls.push(options);
			return { body: Buffer.from(label), headers: { 'content-type': 'text/plain' } };
		},
	});
	const a = new OpenHandsTransport(mkHost(callsA, 'A'), { baseUrl: 'https://a.example.com', apiKey: 'key-a' });
	const b = new OpenHandsTransport(mkHost(callsB, 'B'), { baseUrl: 'https://b.example.com', apiKey: 'key-b' });
	const download = op('downloadFile');
	const [fromA, fromB] = await Promise.all([
		a.requestBinary(download, { query: { path: '/workspace/a.txt' } }),
		b.requestBinary(download, { query: { path: '/workspace/b.txt' } }),
	]);
	assert.equal(fromA.data.toString(), 'A');
	assert.equal(fromB.data.toString(), 'B');
	assert.equal(callsA[0].url, 'https://a.example.com/api/file/download');
	assert.equal(callsA[0].headers['X-Session-API-Key'], 'key-a');
	assert.equal(callsA[0].qs.path, '/workspace/a.txt');
	assert.equal(callsB[0].url, 'https://b.example.com/api/file/download');
	assert.equal(callsB[0].headers['X-Session-API-Key'], 'key-b');
	assert.equal(callsB[0].qs.path, '/workspace/b.txt');
});

test('dynamic loaders use the credential of the node that asks', async () => {
	const calls = [];
	const ctx = {
		getCredentials: async () => ({ baseUrl: 'https://loader.example.com/', apiKey: 'loader-key', timeout: 10 }),
		helpers: {
			httpRequestWithAuthentication: async function (credentialsType, options) {
				calls.push({ credentialsType, options, context: this });
				if (options.url.endsWith('/api/agent-profiles')) return { profiles: [{ id: 'p1', name: 'default', agent_kind: 'openhands' }] };
				return ['terminal', 'ask_user'];
			},
		},
	};
	const profiles = await getAgentProfiles.call(ctx);
	assert.deepEqual(profiles, [{ name: 'default (openhands)', value: 'p1' }]);
	const tools = await getTools.call(ctx);
	assert.deepEqual(tools, [{ name: 'terminal', value: 'terminal' }, { name: 'ask_user', value: 'ask_user' }]);
	assert.equal(calls[0].credentialsType, 'openhandsServerApi');
	assert.equal(calls[0].context, ctx);
	assert.equal(calls[0].options.url, 'https://loader.example.com/api/agent-profiles');
	assert.equal(calls[0].options.timeout, 10000);
	assert.equal(calls[1].options.url, 'https://loader.example.com/api/tools/');
});
