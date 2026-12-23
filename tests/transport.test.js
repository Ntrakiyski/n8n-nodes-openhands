const test = require('node:test');
const assert = require('node:assert/strict');
const { ROUTE_MANIFEST } = require('../dist/src/generated/route-manifest.js');
const {
	OpenHandsTransport,
	OpenHandsApiError,
	buildPath,
	buildQuery,
	buildBody,
	redactSecrets,
	ensureCompatibleVersion,
	VersionMismatchError,
	buildAuthHeaders,
	buildMultipart,
	redactValue,
} = require('../dist/nodes/OpenHands/transport.js');

const op = (name) => {
	const found = ROUTE_MANIFEST.find((entry) => entry.operation === name);
	assert.ok(found, `manifest has ${name}`);
	return found;
};

function fakeHost(responses = [], warnings = []) {
	const calls = [];
	let index = 0;
	return {
		calls,
		warnings,
		logger: { warn: (message) => warnings.push(message) },
		httpRequest: async (options) => {
			calls.push(options);
			const next = responses[Math.min(index, responses.length - 1)];
			index += 1;
			if (typeof next === 'function') return next(options);
			if (next instanceof Error) throw next;
			return next;
		},
	};
}

function httpError(status, body = 'boom') {
	const error = new Error(`Request failed with status code ${status}`);
	error.httpCode = status;
	error.response = { status, body };
	return error;
}

const connection = { baseUrl: 'https://one.example.com', apiKey: 'session-key-123456', authScheme: 'session-api-key' };

test('buildPath encodes every path parameter', () => {
	assert.equal(buildPath('/api/conversations/{conversation_id}', { conversation_id: 'abc 123/def' }), '/api/conversations/abc%20123%2Fdef');
	assert.throws(() => buildPath('/api/{conversation_id}', {}), /Missing required path parameter/);
});

test('buildQuery serializes arrays by explode, booleans and numbers, skips empty values', () => {
	const [idsParam] = op('batchGetConversations').queryParams.filter((p) => p.type === 'array');
	const query = buildQuery(
		[
			{ ...idsParam, name: 'ids', type: 'array', explode: true },
			{ name: 'csv', in: 'query', required: false, type: 'array', explode: false },
			{ name: 'flag', in: 'query', required: false, type: 'boolean' },
			{ name: 'count', in: 'query', required: false, type: 'integer' },
			{ name: 'empty', in: 'query', required: false, type: 'string' },
		],
		{ ids: ['a', 'b'], csv: ['x', 'y'], flag: 'true', count: '7', empty: '' },
	);
	assert.deepEqual(query, { ids: ['a', 'b'], csv: 'x,y', flag: true, count: 7 });
	assert.throws(() => buildQuery([{ name: 'ids', in: 'query', required: false, type: 'array' }], { ids: 'nope' }), /JSON array/);
});

test('buildBody parses JSON fields and typed fields override advanced JSON', () => {
	const operation = op('sendMessage');
	const body = buildBody(
		operation,
		{ content: '[{"type":"text","text":"hi"}]', role: 'user', run: true },
		'{"run": false, "sender_conversation_id": "advanced-only"}',
	);
	assert.deepEqual(body.content, [{ type: 'text', text: 'hi' }]);
	assert.equal(body.role, 'user');
	assert.equal(body.run, true, 'typed field overrides advanced JSON');
	assert.equal(body.sender_conversation_id, 'advanced-only');
	assert.throws(() => buildBody(operation, { content: 'not json' }, '{}'), /valid JSON/);
	assert.throws(() => buildBody(operation, {}, '[1,2]'), /must be a JSON object/);

	const typedJsonOperation = op('testMcpServer');
	assert.equal(buildBody(typedJsonOperation, { server: '{"url":"x"}' }), undefined, 'typed JSON operations only accept the typed document');
	assert.deepEqual(buildBody(typedJsonOperation, {}, '{"server":{"url":"x"}}'), { server: { url: 'x' } });
});

test('requestJson sends auth header, method, query and body', async () => {
	const host = fakeHost([{ ok: true }]);
	const transport = new OpenHandsTransport(host, connection);
	const operation = op('searchConversations');
	await transport.requestJson(operation, { query: { limit: 5 } });
	const [request] = host.calls;
	assert.equal(request.method, 'GET');
	assert.equal(request.url, 'https://one.example.com/api/conversations/search');
	assert.equal(request.headers['X-Session-API-Key'], connection.apiKey);
	assert.equal(request.qs.limit, 5);
});

test('bearer scheme uses Authorization instead of the session header', () => {
	assert.deepEqual(buildAuthHeaders({ ...connection, authScheme: 'bearer' }), { Authorization: `Bearer ${connection.apiKey}` });
	assert.deepEqual(buildAuthHeaders(connection), { 'X-Session-API-Key': connection.apiKey });
});

test('safe reads retry on 5xx and succeed, unsafe operations never retry', async () => {
	const host = fakeHost([httpError(503), { ok: true }]);
	const transport = new OpenHandsTransport(host, connection, { retryDelaysMs: [0, 0] });
	const result = await transport.requestJson(op('getConversation'), { path: { conversation_id: 'c1' } });
	assert.deepEqual(result, { ok: true });
	assert.equal(host.calls.length, 2);

	const unsafeHost = fakeHost([httpError(503), { ok: true }]);
	const unsafeTransport = new OpenHandsTransport(unsafeHost, connection, { retryDelaysMs: [0, 0] });
	await assert.rejects(() => unsafeTransport.requestJson(op('runConversation'), { path: { conversation_id: 'c1' } }), /HTTP 503/);
	assert.equal(unsafeHost.calls.length, 1);
});

test('4xx errors are not retried and secrets are redacted', async () => {
	const host = fakeHost([httpError(401, `bad key ${connection.apiKey} Bearer abcdefghijkl`)]);
	const transport = new OpenHandsTransport(host, connection, { retryDelaysMs: [0, 0] });
	await assert.rejects(() => transport.requestJson(op('getConversation'), { path: { conversation_id: 'c1' } }), (error) => {
		assert.ok(error instanceof OpenHandsApiError);
		assert.equal(error.status, 401);
		assert.ok(!error.message.includes(connection.apiKey));
		assert.ok(error.message.includes('[redacted]'));
		return true;
	});
	assert.equal(host.calls.length, 1);
});

test('requestBinary asks for a buffer and reads the file name from content-disposition', async () => {
	const host = fakeHost([
		{
			body: Buffer.from('file-bytes'),
			headers: { 'content-type': 'text/plain', 'content-disposition': 'attachment; filename="notes.txt"' },
		},
	]);
	const transport = new OpenHandsTransport(host, connection);
	const result = await transport.requestBinary(op('downloadFile'), { query: { path: '/tmp/notes.txt' } });
	assert.equal(result.data.toString(), 'file-bytes');
	assert.equal(result.fileName, 'notes.txt');
	assert.equal(result.mimeType, 'text/plain');
	assert.equal(host.calls[0].encoding, 'arraybuffer');
	assert.equal(host.calls[0].returnFullResponse, true);
});

test('uploadMultipart builds a multipart body with file bytes and fields', async () => {
	const host = fakeHost([{ ok: true }]);
	const transport = new OpenHandsTransport(host, connection);
	await transport.uploadMultipart(op('uploadFile'), {
		file: { data: Buffer.from('hello-bytes'), filename: 'hello.txt', contentType: 'text/plain' },
	});
	const [request] = host.calls;
	assert.match(request.headers['Content-Type'], /^multipart\/form-data; boundary=/);
	const body = request.body.toString();
	assert.ok(body.includes('name="file"; filename="hello.txt"'));
	assert.ok(body.includes('hello-bytes'));
});

test('buildMultipart includes explicit fields', () => {
	const { body, contentType } = buildMultipart([
		{ name: 'path', value: '/workspace/a.txt' },
		{ name: 'file', filename: 'a.txt', contentType: 'text/plain', data: Buffer.from('abc') },
	]);
	assert.match(contentType, /boundary=/);
	const text = body.toString();
	assert.ok(text.includes('name="path"'));
	assert.ok(text.includes('/workspace/a.txt'));
	assert.ok(text.includes('name="file"; filename="a.txt"'));
});

test('buildBody sends typed secret fields and strips them from advanced JSON', () => {
	const operation = { ...op('askAgent'), secretFields: ['question'] };
	assert.deepEqual(buildBody(operation, { question: 'typed secret' }, '{"question":"advanced"}'), { question: 'typed secret' });
	assert.equal(buildBody(operation, {}, '{"question":"advanced"}'), undefined, 'advanced JSON cannot smuggle a secret field');
});

test('redactValue masks known secrets and secret-bearing keys without touching counts', () => {
	const out = redactValue(
		{ api_key: 'raw-key', nested: { access_token: 'tok', note: 'value sk-12345678' }, token_count: 42, list: ['sk-12345678'] },
		['sk-12345678'],
	);
	assert.equal(out.api_key, '[redacted]');
	assert.equal(out.nested.access_token, '[redacted]');
	assert.equal(out.token_count, 42);
	assert.equal(out.list[0], '[redacted]');
	assert.ok(!JSON.stringify(out).includes('sk-12345678'));
});

test('redactSecrets removes keys, bearer tokens and long text', () => {
	const out = redactSecrets('key=secret-value Authorization: Bearer abcdefghijklmnop', ['secret-value']);
	assert.ok(!out.includes('secret-value'));
	assert.ok(!out.includes('abcdefghijklmnop'));
	const long = redactSecrets('x'.repeat(2000), [], 100);
	assert.ok(long.length < 200);
	assert.ok(long.endsWith('[truncated]'));
});

test('ensureCompatibleVersion is strict by default and cached per connection', async () => {
	const base = 'https://version-check.example.com';
	const host = fakeHost([{ version: '1.73.1' }]);
	const result = await ensureCompatibleVersion(host, { baseUrl: base, apiKey: 'k1' });
	assert.equal(result.version, '1.73.1');
	await ensureCompatibleVersion(host, { baseUrl: base, apiKey: 'k1' });
	assert.equal(host.calls.length, 1, 'second check uses the per-connection cache');

	const mismatchHost = fakeHost([{ version: '1.74.0' }]);
	await assert.rejects(() => ensureCompatibleVersion(mismatchHost, { baseUrl: 'https://version-mismatch.example.com', apiKey: 'k2' }), VersionMismatchError);

	const warnHost = fakeHost([{ version: '1.74.0' }]);
	const warned = await ensureCompatibleVersion(warnHost, { baseUrl: 'https://version-warn.example.com', apiKey: 'k3', versionCheck: 'warn' });
	assert.ok(warned.warning);
	assert.equal(warnHost.warnings.length, 1);
	assert.equal(warnHost.warnings[0].includes('1.74.0'), true);
});
