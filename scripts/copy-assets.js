#!/usr/bin/env node
// Copies non-TypeScript assets into dist, preserving the source layout.
const { cpSync, mkdirSync, existsSync } = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const assets = [
	['nodes/OpenHands/openhands.png', 'dist/nodes/OpenHands/openhands.png'],
	['nodes/OpenHands/openhands.png', 'dist/nodes/OpenHandsTrigger/openhands.png'],
	['nodes/OpenHands/openhands.png', 'dist/nodes/OpenHandsTool/openhands.png'],
];
for (const [from, to] of assets) {
	const source = path.join(root, from);
	if (!existsSync(source)) continue;
	mkdirSync(path.dirname(path.join(root, to)), { recursive: true });
	cpSync(source, path.join(root, to));
}
console.log('assets copied');
