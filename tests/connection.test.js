const test = require('node:test');
const assert = require('node:assert/strict');
const {
	normalizeBaseUrl,
	connectionFingerprint,
	canonicalJson,
	payloadHash,
} = require('../dist/nodes/OpenHands/connection.js');

test('normalizeBaseUrl trims, validates and strips trailing slashes', () => {
	assert.equal(normalizeBaseUrl(' https://agent.example.com/ '), 'https://agent.example.com');
	assert.equal(normalizeBaseUrl('http://127.0.0.1:8000///'), 'http://127.0.0.1:8000');
	assert.equal(normalizeBaseUrl('https://agent.example.com/prefix/'), 'https://agent.example.com/prefix');
	assert.throws(() => normalizeBaseUrl(''), /required/);
	assert.throws(() => normalizeBaseUrl('not a url'), /Invalid/);
	assert.throws(() => normalizeBaseUrl('ftp://agent.example.com'), /http or https/);
	assert.throws(() => normalizeBaseUrl('https://user:pass@agent.example.com'), /must not contain credentials/);
});

test('connectionFingerprint is stable, server-specific and never contains the key', () => {
	const key = 'super-secret-session-key';
	const a = connectionFingerprint({ baseUrl: 'https://one.example.com', apiKey: key });
	const aAgain = connectionFingerprint({ baseUrl: 'https://one.example.com/', apiKey: key });
	const b = connectionFingerprint({ baseUrl: 'https://two.example.com', apiKey: key });
	const c = connectionFingerprint({ baseUrl: 'https://one.example.com', apiKey: 'another-key' });
	assert.equal(a, aAgain);
	assert.notEqual(a, b);
	assert.notEqual(a, c);
	assert.match(a, /^oh-[0-9a-f]{24}$/);
	assert.ok(!a.includes(key));
});

test('canonicalJson is key-order independent and payloadHash is stable', () => {
	assert.equal(canonicalJson({ b: 1, a: [{ d: 2, c: 3 }] }), canonicalJson({ a: [{ c: 3, d: 2 }], b: 1 }));
	assert.equal(payloadHash({ x: 1, y: 2 }), payloadHash({ y: 2, x: 1 }));
	assert.notEqual(payloadHash({ x: 1 }), payloadHash({ x: 2 }));
});
