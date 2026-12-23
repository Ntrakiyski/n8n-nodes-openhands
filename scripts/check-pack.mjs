#!/usr/bin/env node
// Inspects the real npm tarball contents (dry run) against what the package promises.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const output = execFileSync('npm', ['pack', '--dry-run', '--json'], { encoding: 'utf8' });
const [info] = JSON.parse(output);
const files = info.files.map((file) => file.path);
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));

const required = [
	'package.json',
	'README.md',
	'dist/nodes/OpenHands/OpenHands.node.js',
	'dist/nodes/OpenHands/OpenHands.node.json',
	'dist/nodes/OpenHands/openhands-light.svg',
	'dist/nodes/OpenHands/openhands-dark.svg',
	'dist/nodes/OpenHandsTrigger/OpenHandsTrigger.node.js',
	'dist/nodes/OpenHandsTrigger/OpenHandsTrigger.node.json',
	'dist/nodes/OpenHandsTrigger/openhands-light.svg',
	'dist/nodes/OpenHandsTrigger/openhands-dark.svg',
	'dist/credentials/OpenHandsServerApi.credentials.js',
	'dist/credentials/OpenHandsLlmApi.credentials.js',
	'dist/credentials/openhands-light.svg',
	'dist/credentials/openhands-dark.svg',
	'dist/src/generated/route-manifest.js',
	'docs/support-matrix.md',
	'docs/compatibility.md',
];
const errors = [];
for (const file of required) {
	if (!files.includes(file)) errors.push(`missing from tarball: ${file}`);
}
for (const entry of pkg.n8n?.nodes ?? []) {
	if (!files.includes(entry)) errors.push(`n8n node entry not packaged: ${entry}`);
}
for (const entry of pkg.n8n?.credentials ?? []) {
	if (!files.includes(entry)) errors.push(`n8n credential entry not packaged: ${entry}`);
}
const forbidden = files.filter(
	(file) =>
		file.startsWith('tests/') ||
		file.startsWith('scripts/') ||
		file.startsWith('openapi/') ||
		file.startsWith('src/') ||
		file.startsWith('node_modules/') ||
		file.endsWith('.tgz') ||
		file.endsWith('.map') ||
		file.includes('.env'),
);
if (forbidden.length) errors.push(`unexpected files in tarball: ${forbidden.join(', ')}`);
const examples = files.filter((file) => file.startsWith('examples/') && file.endsWith('.json'));
if (examples.length < 7) errors.push(`expected at least 7 examples, found ${examples.length}`);

if (errors.length) {
	console.error(errors.join('\n'));
	process.exit(1);
}
console.log(`tarball ok: ${files.length} files, ${examples.length} examples, ${info.unpackedSize} bytes unpacked`);
