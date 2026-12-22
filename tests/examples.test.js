const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const examplesDir = path.join(root, 'examples');
const examples = fs.readdirSync(examplesDir).filter((file) => file.endsWith('.json'));

test('examples exist and are importable JSON workflows', () => {
	assert.ok(examples.length >= 7);
	for (const file of examples) {
		const workflow = JSON.parse(fs.readFileSync(path.join(examplesDir, file), 'utf8'));
		assert.ok(Array.isArray(workflow.nodes) && workflow.nodes.length > 0, `${file} nodes`);
		assert.equal(typeof workflow.connections, 'object', `${file} connections`);
		const names = new Set(workflow.nodes.map((node) => node.name));
		for (const node of workflow.nodes) assert.ok(node.id && node.type && node.typeVersion, `${file} node shape`);
		for (const [source, connection] of Object.entries(workflow.connections)) {
			assert.ok(names.has(source), `${file} connection source ${source}`);
			for (const branch of connection.main ?? []) {
				for (const target of branch) assert.ok(names.has(target.node), `${file} connection target ${target.node}`);
			}
		}
		assert.equal(workflow.active, false, `${file} must not be active`);
	}
});

test('examples contain no credentials, ids or secrets', () => {
	for (const file of examples) {
		const raw = fs.readFileSync(path.join(examplesDir, file), 'utf8');
		assert.ok(!raw.includes('"credentials"'), `${file} has no credential references`);
		assert.ok(!/sk-[A-Za-z0-9]/.test(raw), `${file} has no API keys`);
		assert.ok(!/Bearer\s+[A-Za-z0-9]/.test(raw), `${file} has no bearer tokens`);
		assert.ok(!/X-Session-API-Key/i.test(raw), `${file} has no session headers`);
	}
});
