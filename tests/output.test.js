const test = require('node:test');
const assert = require('node:assert/strict');
const {
	simplifyJson,
	selectFields,
	applyOutputMode,
	markDeleted,
	asConversationId,
} = require('../dist/nodes/OpenHands/output.js');

test('asConversationId reads a resourceLocator value and legacy strings', () => {
	assert.equal(asConversationId({ mode: 'list', value: 'c1' }), 'c1');
	assert.equal(asConversationId('  c2  '), 'c2');
	assert.equal(asConversationId(undefined), '');
});

test('simplifyJson flattens one level of nested objects', () => {
	const result = simplifyJson({ id: 'c1', meta: { a: 1, b: 2 }, status: 'ok' });
	assert.deepEqual(result, { id: 'c1', 'meta.a': 1, 'meta.b': 2, status: 'ok' });
});

test('simplifyJson caps the flattened result at ten fields', () => {
	const nested = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`k${i}`, i]));
	const result = simplifyJson({ nested });
	assert.equal(Object.keys(result).length, 10);
});

test('selectFields keeps only requested fields that exist', () => {
	assert.deepEqual(selectFields({ id: 'c1', name: 'n', extra: true }, ['id', 'name', 'missing']), {
		id: 'c1',
		name: 'n',
	});
});

test('applyOutputMode passes raw items through untouched', () => {
	const item = { json: { a: 1, b: { c: 2 } } };
	assert.equal(applyOutputMode(item, { outputMode: 'raw' }), item);
});

test('applyOutputMode leaves binary items untouched', () => {
	const item = { json: { a: 1 }, binary: { data: {} } };
	assert.equal(applyOutputMode(item, { outputMode: 'simplified' }), item);
});

test('applyOutputMode selects configured fields', () => {
	const item = { json: { id: 'c1', name: 'n', extra: true } };
	assert.deepEqual(applyOutputMode(item, { outputMode: 'selected', selectedFields: 'id, name' }).json, {
		id: 'c1',
		name: 'n',
	});
});

test('markDeleted turns an empty DELETE response into deleted:true', () => {
	assert.deepEqual(markDeleted({ json: {} }, 'DELETE').json, { deleted: true });
	assert.deepEqual(markDeleted({ json: { result: undefined } }, 'DELETE').json, { deleted: true });
});

test('markDeleted preserves a DELETE response that carries data', () => {
	const item = { json: { id: 'c1' } };
	assert.equal(markDeleted(item, 'DELETE'), item);
});

test('markDeleted ignores non-DELETE methods', () => {
	const item = { json: {} };
	assert.equal(markDeleted(item, 'GET'), item);
});
