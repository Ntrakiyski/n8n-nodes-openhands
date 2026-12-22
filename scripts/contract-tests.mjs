#!/usr/bin/env node
// Gated contract tests against a disposable OpenHands Agent Server.
// Usage:
//   OPENHANDS_CONTRACT_URL=http://127.0.0.1:8000 OPENHANDS_CONTRACT_KEY=... node scripts/contract-tests.mjs
// Optional:
//   OPENHANDS_FAKE_LLM_URL  URL of the fake LLM as seen *from the server* (default http://host.docker.internal:<port>/v1)
//   OPENHANDS_MODEL         LiteLLM model name for the fake endpoint (default openai/fake-model)
//   OPENHANDS_CONTRACT_STAGES  comma list: readonly,conversation,approval,askuser,workspace,errors (default all)
// Never runs a paid model. Creates only isolated conversations under /workspace/contract.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROUTE_MANIFEST } from '../dist/src/generated/route-manifest.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = (process.env.OPENHANDS_CONTRACT_URL ?? '').replace(/\/+$/, '');
const key = process.env.OPENHANDS_CONTRACT_KEY ?? '';
if (!base || !key) {
	console.log('OPENHANDS_CONTRACT_URL / OPENHANDS_CONTRACT_KEY not set - contract tests skipped.');
	process.exit(0);
}
const stages = new Set((process.env.OPENHANDS_CONTRACT_STAGES ?? 'readonly,conversation,approval,askuser,workspace,errors').split(',').map((s) => s.trim()));
const evidence = {};
const details = [];
const record = (operationId, status, note) => {
	const current = evidence[operationId];
	if (current === 'verified') return;
	if (current && current !== 'blocked' && status === 'blocked') return;
	evidence[operationId] = status;
	details.push({ operationId, status, note });
};
const routeIndex = new Map(ROUTE_MANIFEST.map((op) => [`${op.method} ${op.path}`, op.id]));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let fakeScript = { kind: 'text', text: 'Contract check complete.' };
const fakeCalls = [];
const fakeServer = http.createServer((req, res) => {
	const json = (code, body) => {
		res.statusCode = code;
		res.setHeader('content-type', 'application/json');
		res.end(JSON.stringify(body));
	};
	if (req.url === '/reset') {
		fakeScript = { kind: 'text', text: 'Contract check complete.' };
		fakeCalls.length = 0;
		return json(200, { ok: true });
	}
	if (req.url === '/script') {
		let raw = '';
		req.on('data', (chunk) => { raw += chunk; });
		req.on('end', () => {
			fakeScript = JSON.parse(raw || '{}');
			json(200, { ok: true });
		});
		return;
	}
	if (req.url === '/calls') return json(200, fakeCalls);
	if (req.method !== 'POST' || !req.url.endsWith('/chat/completions')) return json(404, { error: 'not found' });
	let raw = '';
	req.on('data', (chunk) => { raw += chunk; });
	req.on('end', () => {
		let payload = {};
		try { payload = JSON.parse(raw); } catch { /* ignore */ }
		fakeCalls.push(payload);
		const n = fakeCalls.length;
		const baseBody = {
			id: `chatcmpl-${n}`, object: 'chat.completion', created: Math.floor(Date.now() / 1000),
			model: payload.model ?? 'fake', usage: { prompt_tokens: 12, completion_tokens: 6, total_tokens: 18 },
		};
		if (fakeScript.kind === 'slow') {
			setTimeout(() => json(200, { ...baseBody, choices: [{ index: 0, message: { role: 'assistant', content: 'slow done' }, finish_reason: 'stop' }] }), fakeScript.ms ?? 4000);
			return;
		}
		if (fakeScript.kind === 'tool') {
			const message = {
				role: 'assistant', content: null,
				tool_calls: [{ id: `call_${n}`, type: 'function', function: { name: fakeScript.tool, arguments: JSON.stringify(fakeScript.args ?? {}) } }],
			};
			fakeScript = { kind: 'text', text: 'Tool step handled.' };
			return json(200, { ...baseBody, choices: [{ index: 0, message, finish_reason: 'tool_calls' }] });
		}
		json(200, { ...baseBody, choices: [{ index: 0, message: { role: 'assistant', content: fakeScript.text ?? 'ok' }, finish_reason: 'stop' }] });
	});
});

async function startFake() {
	await new Promise((resolve) => fakeServer.listen(0, '0.0.0.0', resolve));
	return fakeServer.address().port;
}

async function api(method, route, options = {}) {
	const { template = route, body, form, auth = true, timeoutMs = 30000 } = options;
	let res;
	try {
		res = await fetch(base + route, {
			method,
			headers: {
				...(auth ? { 'X-Session-API-Key': key } : {}),
				...(body ? { 'content-type': 'application/json' } : {}),
				accept: 'application/json',
			},
			body: form ?? (body ? JSON.stringify(body) : undefined),
			signal: AbortSignal.timeout(timeoutMs),
		});
	} catch (error) {
		const operationId = routeIndex.get(`${method.toUpperCase()} ${template}`);
		if (operationId) record(operationId, 'failed', `network: ${error.message}`);
		throw error;
	}
	const text = await res.text();
	let parsed = text;
	try { parsed = JSON.parse(text); } catch { /* text */ }
	const operationId = routeIndex.get(`${method.toUpperCase()} ${template}`);
	if (operationId) {
		const status = res.ok ? 'verified' : [404, 405].includes(res.status) ? 'not-present' : [400, 401, 403, 409, 422, 429].includes(res.status) ? 'blocked' : 'failed';
		record(operationId, status, `HTTP ${res.status}`);
	}
	return { status: res.status, ok: res.ok, body: parsed };
}

async function poll(fn, predicate, { timeoutMs = 90000, intervalMs = 1500, label = 'condition' } = {}) {
	const deadline = Date.now() + timeoutMs;
	let last;
	while (Date.now() < deadline) {
		last = await fn();
		if (predicate(last)) return last;
		await sleep(intervalMs);
	}
	throw new Error(`timeout waiting for ${label}; last=${JSON.stringify(last)?.slice(0, 400)}`);
}

async function createConversation({ confirmation = 'AlwaysConfirm', policy = undefined } = {}) {
	const fakeUrl = process.env.OPENHANDS_FAKE_LLM_URL ?? `http://host.docker.internal:${fakePort}/v1`;
	const body = {
		workspace: { working_dir: `/workspace/contract-${Date.now()}` },
		agent: {
			llm: {
				model: process.env.OPENHANDS_MODEL ?? 'openai/fake-model',
				api_key: 'fake-llm-key',
				base_url: fakeUrl,
			},
			tools: [
				{ name: 'terminal', params: {} },
				{ name: 'ask_user', params: {} },
				{ name: 'file_editor', params: {} },
				{ name: 'task_tracker', params: {} },
			],
		},
		confirmation_policy: policy ?? { kind: confirmation },
		autotitle: false,
		max_iterations: 8,
	};
	const res = await api('POST', '/api/conversations', { body });
	if (!res.ok) throw new Error(`create conversation failed: ${res.status} ${JSON.stringify(res.body).slice(0, 300)}`);
	return res.body;
}

async function sendAndRun(conversationId, text) {
	return api('POST', `/api/conversations/${conversationId}/events`, {
		template: '/api/conversations/{conversation_id}/events',
		body: { content: [{ type: 'text', text }], run: true },
	});
}

async function getConversation(id) {
	return api('GET', `/api/conversations/${id}`, { template: '/api/conversations/{conversation_id}' });
}

async function events(id, limit = 50) {
	const res = await api('GET', `/api/conversations/${id}/events/search?limit=${limit}`, { template: '/api/conversations/{conversation_id}/events/search' });
	if (!res.ok) return [];
	const list = Array.isArray(res.body) ? res.body : (res.body.items ?? res.body.events ?? []);
	return list.filter(Boolean).sort((a, b) => String(a.timestamp ?? '').localeCompare(String(b.timestamp ?? '')));
}

async function waitStatus(id, statuses, label) {
	return poll(async () => (await getConversation(id)).body, (info) => statuses.includes(String(info?.execution_status)), { label });
}

const evidenceFile = path.join(root, 'docs', 'runtime-evidence', 'operation-status.json');
const existing = fs.existsSync(evidenceFile) ? JSON.parse(fs.readFileSync(evidenceFile, 'utf8')) : {};
Object.assign(evidence, existing);

let fakePort;
let fakeBase;
try {
	fakePort = await startFake();
	fakeBase = `http://127.0.0.1:${fakePort}`;
	console.log(`fake LLM on 127.0.0.1:${fakePort}; server URL from the Agent Server: ${process.env.OPENHANDS_FAKE_LLM_URL ?? `http://host.docker.internal:${fakePort}/v1`}`);
	console.log(`contract target ${base}`);

	if (stages.has('readonly')) {
		console.log('\n[readonly]');
		const readonly = [
			['/api/conversations/count'], ['/api/conversations/search?limit=2'], ['/api/tools/'], ['/api/tools/catalog'],
			['/api/agent-profiles'], ['/api/profiles'], ['/api/settings'], ['/api/settings/secrets'], ['/api/workspaces'],
			['/api/llm/models'], ['/api/llm/providers'], ['/api/settings/experimental'], ['/api/skills/catalog'],
			['/api/skills/installed'], ['/api/init'],
		];
		for (const [route] of readonly) await api('GET', route);
		await api('POST', '/api/hooks', { body: {} });
		await api('POST', '/api/sub-agents', { body: {} });
		await api('GET', '/api/file/home');
	}

	let conversation;
	if (stages.has('conversation')) {
		console.log('\n[conversation]');
		conversation = await createConversation();
		const id = conversation.id;
		console.log('created', id);
		await sendAndRun(id, 'Say hello in one short sentence.');
		const info = await waitStatus(id, ['finished', 'error', 'stuck'], 'conversation to finish');
		console.log('status', info.execution_status, 'stats', JSON.stringify(info.stats ?? {}).slice(0, 200));
		const list = await events(id);
		console.log('events', list.length);
		if (list[0]?.id) await api('GET', `/api/conversations/${id}/events/${list[0].id}`, { template: '/api/conversations/{conversation_id}/events/{event_id}' });
		await api('GET', `/api/conversations/${id}/agent_final_response`, { template: '/api/conversations/{conversation_id}/agent_final_response' });
		await api('GET', `/api/conversations/${id}/runtime`, { template: '/api/conversations/{conversation_id}/runtime' });
		await api('GET', `/api/conversations/${id}/model_router`, { template: '/api/conversations/{conversation_id}/model_router' });
		await api('GET', `/api/conversations/${id}/events/count`, { template: '/api/conversations/{conversation_id}/events/count' });
		const ids = list.slice(0, 2).map((e) => e.id).filter(Boolean);
		if (ids.length) {
			await api('POST', `/api/conversations/${id}/events/batch`, { template: '/api/conversations/{conversation_id}/events/batch', body: ids });
		}
		await api('PATCH', `/api/conversations/${id}`, { template: '/api/conversations/{conversation_id}', body: { tags: { contract: 'true' } } });
		const forked = await api('POST', `/api/conversations/${id}/fork`, { template: '/api/conversations/{conversation_id}/fork', body: {} });
		if (forked.ok && (forked.body.id ?? forked.body.conversation_id)) {
			const forkId = forked.body.id ?? forked.body.conversation_id;
			await api('DELETE', `/api/conversations/${forkId}`, { template: '/api/conversations/{conversation_id}' });
		}
		// interrupt a slow run to cover pause/interrupt
		await fetch(`${fakeBase}/script`, { method: 'POST', body: JSON.stringify({ kind: 'slow', ms: 6000 }) });
		await sendAndRun(id, 'Run slowly please.');
		await sleep(1500);
		await api('POST', `/api/conversations/${id}/interrupt`, { template: '/api/conversations/{conversation_id}/interrupt', body: {} });
		await waitStatus(id, ['finished', 'error', 'paused', 'stuck'], 'interrupted conversation');
		await fetch(`${fakeBase}/reset`, { method: 'POST' });
	}

	if (stages.has('approval')) {
		console.log('\n[approval]');
		const conv = await createConversation({ confirmation: 'AlwaysConfirm' });
		const id = conv.id;
		await fetch(`${fakeBase}/script`, { method: 'POST', body: JSON.stringify({ kind: 'tool', tool: 'terminal', args: { command: 'echo approval-check' } }) });
		await sendAndRun(id, 'Run the terminal command.');
		await waitStatus(id, ['waiting_for_confirmation', 'finished', 'error'], 'pending confirmation');
		const list = await events(id);
		console.log('approval conversation', id, 'events:', list.map((e) => `${e.kind}${e.tool_name ? ':' + e.tool_name : ''}`).join(', ').slice(0, 600));
		const action = [...list].reverse().find((e) => e.kind === 'ActionEvent');
		console.log('pending action', action?.id, action?.tool_name);
		const rejected = await api('POST', `/api/conversations/${id}/events/respond_to_confirmation`, {
			template: '/api/conversations/{conversation_id}/events/respond_to_confirmation',
			body: { accept: false, reason: 'contract test rejection' },
		});
		console.log('reject ->', rejected.status);
		await waitStatus(id, ['finished', 'error', 'idle'], 'rejected run to settle');
		const replay = await api('POST', `/api/conversations/${id}/events/respond_to_confirmation`, {
			template: '/api/conversations/{conversation_id}/events/respond_to_confirmation',
			body: { accept: true, reason: 'replay must be rejected' },
		});
		console.log('replay ->', replay.status, JSON.stringify(replay.body).slice(0, 160));
		// approve path
		const conv2 = await createConversation({ confirmation: 'AlwaysConfirm' });
		await fetch(`${fakeBase}/script`, { method: 'POST', body: JSON.stringify({ kind: 'tool', tool: 'terminal', args: { command: 'echo approved' } }) });
		await sendAndRun(conv2.id, 'Run the terminal command.');
		await waitStatus(conv2.id, ['waiting_for_confirmation', 'finished', 'error'], 'pending approval');
		const approved = await api('POST', `/api/conversations/${conv2.id}/events/respond_to_confirmation`, {
			template: '/api/conversations/{conversation_id}/events/respond_to_confirmation',
			body: { accept: true, reason: 'contract test approval' },
		});
		console.log('approve ->', approved.status);
		await waitStatus(conv2.id, ['finished', 'error', 'idle'], 'approved run to settle');
		await fetch(`${fakeBase}/reset`, { method: 'POST' });
	}

	if (stages.has('askuser')) {
		console.log('\n[askuser]');
		const enabled = await api('PATCH', '/api/settings/experimental/ask_user', {
			template: '/api/settings/experimental/{key}',
			body: { enabled: true },
		});
		console.log('enable ask_user ->', enabled.status);
		const conv = await createConversation();
		const id = conv.id;
		await fetch(`${fakeBase}/script`, { method: 'POST', body: JSON.stringify({ kind: 'tool', tool: 'ask_user', args: { question: 'Proceed with contract check?', options: [{ label: 'Yes' }, { label: 'No', consequence: 'stops' }] } }) });
		await sendAndRun(id, 'Ask me before proceeding.');
		let pending;
		try {
			pending = await poll(async () => {
				const list = await events(id);
				return [...list].reverse().find((e) => e.kind === 'ActionEvent' && e.tool_name === 'ask_user');
			}, Boolean, { label: 'ask_user action', timeoutMs: 60000 });
		} catch (error) {
			console.log('ask_user action not observed:', error.message);
		}
		if (pending) {
			const askIds = [pending.id, pending.tool_call_id].filter(Boolean);
			console.log('ask id candidates', askIds.join(', '));
			let answered;
			for (const askId of askIds) {
				answered = await api('POST', `/api/conversations/${id}/ask_user/answer`, {
					template: '/api/conversations/{conversation_id}/ask_user/answer',
					body: { ask_id: askId, option_index: 0 },
				});
				console.log('answer with', askId, '->', answered.status, JSON.stringify(answered.body).slice(0, 160));
				if (answered.ok) break;
			}
			const replay = await api('POST', `/api/conversations/${id}/ask_user/answer`, {
				template: '/api/conversations/{conversation_id}/ask_user/answer',
				body: { ask_id: askIds[0], option_index: 0 },
			});
			console.log('ask replay ->', replay.status);
			await waitStatus(id, ['finished', 'error', 'idle'], 'answered run to settle');
		}
		await fetch(`${fakeBase}/reset`, { method: 'POST' });
	}

	if (stages.has('workspace')) {
		console.log('\n[workspace]');
		const conv = conversation ?? (await createConversation());
		const id = conv.id;
		const workingDir = conv.workspace?.working_dir ?? `/workspace/contract-${Date.now()}`;
		const bash = await api('POST', `/api/conversations/${id}/bash/execute_bash_command`, {
			template: '/api/conversations/{runtime_conversation_id}/bash/execute_bash_command',
			body: { command: 'echo contract-check' },
		});
		console.log('bash ->', bash.status, JSON.stringify(bash.body).slice(0, 160));
		const bashEvents = await api('GET', `/api/conversations/${id}/bash/bash_events/search?limit=5`, { template: '/api/conversations/{runtime_conversation_id}/bash/bash_events/search' });
		const bashItems = Array.isArray(bashEvents.body) ? bashEvents.body : (bashEvents.body.items ?? []);
		if (bashItems[0]?.id) await api('GET', `/api/conversations/${id}/bash/bash_events/${bashItems[0].id}`, { template: '/api/conversations/{runtime_conversation_id}/bash/bash_events/{event_id}' });
		await api('POST', `/api/conversations/${id}/file/create_directory?path=${encodeURIComponent(workingDir + '/sub')}`, { template: '/api/conversations/{runtime_conversation_id}/file/create_directory' });
		const form = new FormData();
		form.append('file', new Blob([Buffer.from('contract-file-content')], { type: 'text/plain' }), 'contract.txt');
		await api('POST', `/api/conversations/${id}/file/upload?path=${encodeURIComponent(workingDir + '/contract.txt')}`, { template: '/api/conversations/{runtime_conversation_id}/file/upload', form });
		const download = await fetch(`${base}/api/conversations/${id}/file/download?path=${encodeURIComponent(workingDir + '/contract.txt')}`, { headers: { 'X-Session-API-Key': key }, signal: AbortSignal.timeout(20000) });
		const downloaded = Buffer.from(await download.arrayBuffer());
		const operationId = routeIndex.get('GET /api/conversations/{runtime_conversation_id}/file/download');
		if (operationId) record(operationId, download.ok ? 'verified' : download.status === 404 ? 'not-present' : 'blocked', `HTTP ${download.status}`);
		console.log('download ->', download.status, 'bytes', downloaded.length, 'match', downloaded.toString() === 'contract-file-content');
		await api('GET', `/api/conversations/${id}/file/archive?path=${encodeURIComponent(workingDir)}`, { template: '/api/conversations/{runtime_conversation_id}/file/archive' });
		await api('GET', `/api/conversations/${id}/git/changes?path=${encodeURIComponent(workingDir)}`, { template: '/api/conversations/{runtime_conversation_id}/git/changes' });
		await api('GET', `/api/conversations/${id}/git/diff?path=${encodeURIComponent(workingDir)}`, { template: '/api/conversations/{runtime_conversation_id}/git/diff' });
		await api('GET', `/api/conversations/${id}/git/commits?path=${encodeURIComponent(workingDir)}`, { template: '/api/conversations/{runtime_conversation_id}/git/commits' });
		await api('GET', '/api/workspaces');
		await api('GET', '/api/file/home');
		await api('POST', '/api/bash/execute_bash_command', { body: { command: 'echo server-workspace-check' } });
	}

	if (stages.has('socket')) {
		console.log('\n[socket]');
		const { EventStream, buildSocketUrl, authFrameFor } = await import('../dist/nodes/OpenHandsTrigger/eventStream.js');
		const { default: WebSocket } = await import('ws');
		const conv = await createConversation();
		const seen = [];
		const stream = new EventStream({
			url: buildSocketUrl(base, conv.id),
			authFrame: authFrameFor('session-api-key', key),
			reconnect: false,
			createSocket: (socketUrl) => new WebSocket(socketUrl),
			onEvent: (event) => seen.push(event),
			onLog: (message) => console.log('stream log:', message),
		});
		stream.start();
		await sendAndRun(conv.id, 'Say one sentence so the socket sees it.');
		try {
			await poll(async () => seen, (list) => list.some((e) => e.kind === 'MessageEvent'), { label: 'socket MessageEvent', timeoutMs: 60000 });
			console.log('socket events:', seen.map((e) => e.kind).join(', ').slice(0, 400));
		} finally {
			stream.stop();
		}
	}

	if (stages.has('errors')) {
		console.log('\n[errors]');
		const unauthorized = await api('GET', '/api/conversations/count', { auth: false });
		console.log('no key ->', unauthorized.status);
		const unauthorizedWs = await fetch(`${base}/api/conversations/count`, { headers: { 'X-Session-API-Key': 'wrong-key' } });
		console.log('wrong key ->', unauthorizedWs.status);
		const missing = await api('GET', '/api/conversations/00000000-0000-0000-0000-000000000000', { template: '/api/conversations/{conversation_id}' });
		console.log('unknown conversation ->', missing.status);
	}
} finally {
	fakeServer.close();
}

fs.mkdirSync(path.dirname(evidenceFile), { recursive: true });
fs.writeFileSync(evidenceFile, JSON.stringify(Object.fromEntries(Object.entries(evidence).sort()), null, 2) + '\n');
const summary = Object.entries(evidence).reduce((acc, [, status]) => { acc[status] = (acc[status] ?? 0) + 1; return acc; }, {});
console.log('\noperation status summary:', JSON.stringify(summary));
console.log(`Saved ${path.relative(root, evidenceFile)}`);
