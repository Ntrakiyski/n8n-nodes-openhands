#!/usr/bin/env node
// Read-only preflight against a live OpenHands Agent Server.
// Usage: OPENHANDS_URL=https://... OPENHANDS_API_KEY=... node scripts/preflight.mjs
// Writes docs/runtime-evidence/preflight.json. Never mutates the server.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const url = process.env.OPENHANDS_URL;
const key = process.env.OPENHANDS_API_KEY;
if (!url || !key) {
	console.log('OPENHANDS_URL / OPENHANDS_API_KEY not set - preflight skipped (no evidence changed).');
	process.exit(0);
}
const base = url.replace(/\/+$/, '');
const headers = { 'X-Session-API-Key': key, Accept: 'application/json' };

const summarize = (body) => {
	if (Array.isArray(body)) return { count: body.length, sample: body.slice(0, 5) };
	if (body && typeof body === 'object') {
		const out = {};
		for (const [k, v] of Object.entries(body)) {
			if (Array.isArray(v)) out[k] = { count: v.length };
			else if (v && typeof v === 'object') out[k] = { keys: Object.keys(v).slice(0, 12) };
			else out[k] = v;
		}
		return out;
	}
	return body;
};

const checks = {};
const get = async (name, route, auth = true) => {
	const started = Date.now();
	try {
		const res = await fetch(base + route, { headers: auth ? headers : {}, signal: AbortSignal.timeout(20000) });
		const text = await res.text();
		let body;
		try {
			body = JSON.parse(text);
		} catch {
			body = text.slice(0, 300);
		}
		checks[name] = { route, auth, status: res.status, ms: Date.now() - started, response: summarize(body) };
	} catch (error) {
		checks[name] = { route, auth, error: error.message };
	}
};

await get('health', '/health', false);
await get('server_info', '/server_info', false);
await get('init', '/api/init');
await get('conversations_count', '/api/conversations/count');
await get('conversations_search', '/api/conversations/search?limit=3');
await get('tools', '/api/tools/');
await get('tool_catalog', '/api/tools/catalog');
await get('agent_profiles', '/api/agent-profiles');
await get('profiles', '/api/profiles');
await get('settings', '/api/settings');
await get('secrets', '/api/settings/secrets');
await get('workspaces', '/api/workspaces');
await get('llm_providers', '/api/llm/providers');
await get('llm_models', '/api/llm/models');
await get('unauthorized_count', '/api/conversations/count', false);

const report = {
	generatedAt: new Date().toISOString(),
	server: base,
	contract: '1.73.1',
	checks,
};
const outFile = path.join(root, 'docs', 'runtime-evidence', 'preflight.json');
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(report, null, 2) + '\n');
for (const [name, result] of Object.entries(checks)) {
	console.log(`${name.padEnd(22)} ${result.status ?? 'ERR'} ${result.ms !== undefined ? result.ms + 'ms' : result.error}`);
}
console.log(`\nSaved ${path.relative(root, outFile)}`);
