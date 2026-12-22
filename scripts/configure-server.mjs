#!/usr/bin/env node
// Applies the production baseline to an Agent Server (items 17/18 of the roadmap).
// Usage:
//   OPENHANDS_URL=https://... OPENHANDS_API_KEY=... node scripts/configure-server.mjs           # read only
//   OPENHANDS_URL=https://... OPENHANDS_API_KEY=... node scripts/configure-server.mjs --apply   # writes
// --apply only toggles experimental features you name with --enable (default: ask_user).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = (process.env.OPENHANDS_URL ?? '').replace(/\/+$/, '');
const key = process.env.OPENHANDS_API_KEY ?? '';
if (!base || !key) {
	console.log('OPENHANDS_URL / OPENHANDS_API_KEY not set - configure-server skipped.');
	process.exit(0);
}
const apply = process.argv.includes('--apply');
const enableArg = process.argv.find((arg) => arg.startsWith('--enable='));
const enable = (enableArg ? enableArg.split('=')[1] : 'ask_user').split(',').map((entry) => entry.trim()).filter(Boolean);
const headers = { 'X-Session-API-Key': key, Accept: 'application/json' };

const get = async (route) => {
	const res = await fetch(base + route, { headers, signal: AbortSignal.timeout(20000) });
	const text = await res.text();
	let body = text;
	try { body = JSON.parse(text); } catch { /* text */ }
	return { status: res.status, body };
};

const report = { server: base, checkedAt: new Date().toISOString(), apply, enable, findings: {} };
const info = await get('/server_info');
report.findings.serverInfo = { status: info.status, version: info.body?.version, sdk: info.body?.sdk_version, tools: info.body?.tools_version };
const health = await get('/health');
report.findings.health = { status: health.status, body: health.body };
const features = await get('/api/settings/experimental');
report.findings.experimental = Array.isArray(features.body)
	? features.body.map((feature) => ({ key: feature.key, enabled: feature.enabled }))
	: features.body;

if (apply) {
	report.applied = [];
	for (const featureName of enable) {
		const res = await fetch(`${base}/api/settings/experimental/${encodeURIComponent(featureName)}`, {
			method: 'PATCH',
			headers: { ...headers, 'Content-Type': 'application/json' },
			body: JSON.stringify({ enabled: true }),
			signal: AbortSignal.timeout(20000),
		});
		report.applied.push({ feature: featureName, status: res.status });
	}
	report.findings.experimentalAfter = (await get('/api/settings/experimental')).body;
}

const outFile = path.join(root, 'docs', 'runtime-evidence', 'server-baseline.json');
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
console.log(`\nSaved ${path.relative(root, outFile)}`);
