#!/usr/bin/env node
// Generates the secret-free, importable example workflows in examples/.
// No credential ids, no secrets: each example is imported, then credentials are
// selected on the nodes (see the sticky notes inside every workflow).
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'examples');
mkdirSync(outDir, { recursive: true });

const uuid = (seed) => {
	const hex = createHash('sha256').update(seed).digest('hex');
	return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
};
const node = (name, type, typeVersion, position, parameters = {}) => ({
	parameters,
	id: uuid(name + type),
	name,
	type,
	typeVersion,
	position,
});
const oh = (name, parameters, position, version = 1) => node(name, 'n8n-nodes-openhands.openHands', version, position, parameters);
const trigger = (name, parameters, position) => node(name, 'n8n-nodes-openhands.openHandsTrigger', 1, position, parameters);
const manual = (name, position) => node(name, 'n8n-nodes-base.manualTrigger', 1, position);
const noOp = (name, position) => node(name, 'n8n-nodes-base.noOp', 1, position);
const wait = (name, seconds, position) => node(name, 'n8n-nodes-base.wait', 1.1, position, { amount: seconds, unit: 'seconds' });
const ifNode = (name, expression, position) =>
	node(name, 'n8n-nodes-base.if', 2.2, position, {
		conditions: {
			options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 },
			conditions: [
				{
					id: uuid(name + 'cond'),
					leftValue: expression,
					rightValue: '',
					operator: { type: 'boolean', operation: 'true', singleValue: true },
				},
			],
			combinator: 'and',
		},
		options: {},
	});
const sticky = (name, content, position, width = 420, height = 260) =>
	node(name, 'n8n-nodes-base.stickyNote', 1, position, { content, width, height });

const chain = (...names) => {
	const connections = {};
	for (let i = 0; i < names.length - 1; i++) {
		connections[names[i]] = { main: [[{ node: names[i + 1], type: 'main', index: 0 }]] };
	}
	return connections;
};
const branch = (from, whenTrue, whenFalse) => ({
	[from]: { main: [[{ node: whenTrue, type: 'main', index: 0 }], [{ node: whenFalse, type: 'main', index: 0 }]] },
});
const merge = (...parts) => {
	const result = {};
	for (const part of parts) {
		for (const [key, value] of Object.entries(part)) {
			result[key] = result[key] ? { main: [result[key].main[0].concat(value.main[0])] } : value;
		}
	}
	return result;
};
const workflow = (name, nodes, connections) => ({
	name,
	nodes,
	connections,
	active: false,
	settings: { executionOrder: 'v1' },
	pinData: {},
	meta: { templateCredsSetupCompleted: false },
});

const credentialNote = (serverName = 'OpenHands Server') =>
	`## Before running\n1. Add an **OpenHands Server API** credential named "${serverName}" (Server URL + session API key).\n2. Select it on every OpenHands node in this workflow.\n3. If you use inline LLM agents, also select an **OpenHands LLM API** credential.\n\nNo credential ids or secrets are stored in this example file.`;

// 1. Run Task with continuation loop -------------------------------------
{
	const nodes = [
		manual('Manual Start', [0, 0]),
		oh('Run Task', {
			resource: 'conversation',
			operation: 'runTask',
			task: 'Create NOTES.md in the workspace with three facts about this project.',
			waitSeconds: 60,
			returnImmediately: false,
			agentConfig: {
				agentSource: 'inline',
				llmModel: 'gpt-5.6',
				workspaceDir: '/workspace/demo',
				confirmationPolicy: 'always',
				maxIterations: 50,
			},
		}, [220, 0]),
		ifNode('Complete?', '={{ $json.complete }}', [460, 0]),
		noOp('Done', [700, -120]),
		wait('Wait', 30, [700, 80]),
		oh('Get Conversation', {
			resource: 'conversation',
			operation: 'getConversation',
			path_conversation_id: "={{ $('Run Task').item.json.conversationId }}",
			expectedConnectionFingerprint: "={{ $('Run Task').item.json.connectionFingerprint }}",
		}, [940, 80]),
		sticky('How it works', `${credentialNote()}\n\nRun Task waits up to 60s, then returns the real state. When the run is not complete yet, Wait + Get Conversation continue on the **same** conversation and credential. waiting_for_confirmation or waiting_for_user ends the loop early: those need a human, not more waiting.`, [0, 260], 620, 220),
	];
	const connections = merge(
		chain('Manual Start', 'Run Task', 'Complete?'),
		branch('Complete?', 'Done', 'Wait'),
		chain('Wait', 'Get Conversation'),
		{ 'Get Conversation': { main: [[{ node: 'Complete?', type: 'main', index: 0 }]] } },
	);
	writeFileSync(path.join(outDir, 'run-task-with-continuation.json'), JSON.stringify(workflow('OpenHands - Run Task with continuation loop', nodes, connections), null, 2) + '\n');
}

// 2. Human confirmation ------------------------------------------------
{
	const nodes = [
		manual('Manual Start', [0, 0]),
		oh('Run Task', {
			resource: 'conversation',
			operation: 'runTask',
			task: 'Delete the temporary files in /workspace/demo/tmp.',
			waitSeconds: 60,
			agentConfig: { agentSource: 'inline', llmModel: 'gpt-5.6', workspaceDir: '/workspace/demo', confirmationPolicy: 'always' },
		}, [220, 0]),
		ifNode('Needs Confirmation?', "={{ $json.pendingInteraction.type === 'confirmation' }}", [460, 0]),
		noOp('Show Approval Task', [700, -120]),
		oh('Respond to Confirmation', {
			resource: 'interaction',
			operation: 'respondToConfirmation',
			path_conversation_id: "={{ $('Run Task').item.json.conversationId }}",
			expectedConnectionFingerprint: "={{ $('Run Task').item.json.connectionFingerprint }}",
			decision: 'approve',
			reason: 'Reviewed by a human in n8n',
			interactionId: "={{ $('Run Task').item.json.pendingInteraction.interactionId }}",
			expectedPayloadHash: "={{ $('Run Task').item.json.pendingInteraction.payloadHash }}",
		}, [940, -120]),
		oh('Get Conversation', {
			resource: 'conversation',
			operation: 'getConversation',
			path_conversation_id: "={{ $('Run Task').item.json.conversationId }}",
			expectedConnectionFingerprint: "={{ $('Run Task').item.json.connectionFingerprint }}",
		}, [1180, -120]),
		noOp('No Confirmation Needed', [700, 120]),
		sticky('Human in the loop', `${credentialNote()}\n\n**Show Approval Task** is where your approval channel goes (form, Slack, email, or a manual step). Only after a human says yes, **Respond to Confirmation** runs.\n\nThe node re-reads the pending action and binds the decision to connection fingerprint, conversation, interaction id and payload hash. A stale, replayed or cross-server decision fails instead of approving something else. The server itself has no conditional endpoint, so the read/check/write race is narrowed, not eliminated: keep one approver per interaction.\n\nSet the credential's Version Check to exact; the guard is only as good as the server identity.`, [0, 280], 700, 260),
	];
	const connections = merge(
		chain('Manual Start', 'Run Task', 'Needs Confirmation?'),
		branch('Needs Confirmation?', 'Show Approval Task', 'No Confirmation Needed'),
		chain('Show Approval Task', 'Respond to Confirmation', 'Get Conversation'),
	);
	writeFileSync(path.join(outDir, 'human-confirmation.json'), JSON.stringify(workflow('OpenHands - Human confirmation before a risky action', nodes, connections), null, 2) + '\n');
}

// 3. Ask user ----------------------------------------------------------
{
	const nodes = [
		manual('Manual Start', [0, 0]),
		oh('Run Task', {
			resource: 'conversation',
			operation: 'runTask',
			task: 'Ask me which database to use, then write the answer to /workspace/demo/db.txt.',
			waitSeconds: 60,
			agentConfig: { agentSource: 'inline', llmModel: 'gpt-5.6', workspaceDir: '/workspace/demo', confirmationPolicy: 'always' },
		}, [220, 0]),
		ifNode('Waiting for Answer?', "={{ $json.pendingInteraction.type === 'ask_user' }}", [460, 0]),
		noOp('Decide the Answer', [700, -120]),
		oh('Answer Ask User', {
			resource: 'interaction',
			operation: 'answerAskUser',
			path_conversation_id: "={{ $('Run Task').item.json.conversationId }}",
			expectedConnectionFingerprint: "={{ $('Run Task').item.json.connectionFingerprint }}",
			askId: "={{ $('Run Task').item.json.pendingInteraction.askId }}",
			optionIndex: 0,
			text: '',
		}, [940, -120]),
		oh('Get Conversation', {
			resource: 'conversation',
			operation: 'getConversation',
			path_conversation_id: "={{ $('Run Task').item.json.conversationId }}",
			expectedConnectionFingerprint: "={{ $('Run Task').item.json.connectionFingerprint }}",
		}, [1180, -120]),
		sticky('Ask user', `${credentialNote()}\n\nAskUser must be enabled on the server (Settings -> Experimental -> Decision cards) and the conversation must have the ask_user tool.\n\nThe answer is bound to the pending ask id (the ask_user ActionEvent id). The server refuses a second answer to the same ask (400), and this node refuses a stale ask id before sending.`, [0, 280], 620, 220),
	];
	const connections = merge(
		chain('Manual Start', 'Run Task', 'Waiting for Answer?'),
		branch('Waiting for Answer?', 'Decide the Answer', 'Get Conversation'),
		chain('Decide the Answer', 'Answer Ask User', 'Get Conversation'),
	);
	writeFileSync(path.join(outDir, 'ask-user.json'), JSON.stringify(workflow('OpenHands - Answer an ask_user question', nodes, connections), null, 2) + '\n');
}

// 4. Event trigger -----------------------------------------------------
{
	const nodes = [
		trigger('OpenHands Trigger', {
			conversationId: '00000000-0000-0000-0000-000000000000',
			eventKinds: ['MessageEvent', 'ActionEvent', 'ObservationEvent', 'AgentErrorEvent', 'AskUserAnswerEvent'],
			options: { dedupeWindow: 1000, reconnect: true, maxAttempts: 10 },
		}, [0, 0]),
		noOp('Handle Event', [240, 0]),
		sticky('Event stream', `${credentialNote()}\n\nPaste a real **Conversation ID**. The trigger keeps one authenticated WebSocket per node and reconnects with backoff. It only emits events: it never approves, answers or resumes work. For sensitive actions add a human approval step (see human-confirmation.json).\n\nDedupe is bounded: after the configured window, a replayed old event could be emitted again. Event ids are scoped per server.`, [0, 240], 620, 240),
	];
	writeFileSync(path.join(outDir, 'event-trigger.json'), JSON.stringify(workflow('OpenHands - Stream conversation events', nodes, chain('OpenHands Trigger', 'Handle Event')), null, 2) + '\n');
}

// 5. Workspace command + artifact + git diff ----------------------------
{
	const nodes = [
		manual('Manual Start', [0, 0]),
		oh('Run Task', {
			resource: 'conversation',
			operation: 'runTask',
			task: 'Refactor README.md and commit nothing.',
			waitSeconds: 120,
			agentConfig: { agentSource: 'inline', llmModel: 'gpt-5.6', workspaceDir: '/workspace/demo', confirmationPolicy: 'never' },
		}, [220, 0]),
		oh('Run Command', {
			resource: 'workspace',
			operation: 'executeCommandRuntime',
			path_runtime_conversation_id: "={{ $('Run Task').item.json.conversationId }}",
			body_command: 'git status --short',
			body_cwd: '/workspace/demo',
			body_timeout: 300,
			expectedConnectionFingerprint: "={{ $('Run Task').item.json.connectionFingerprint }}",
		}, [460, 0]),
		oh('Git Diff', {
			resource: 'workspace',
			operation: 'gitDiffRuntime',
			path_runtime_conversation_id: "={{ $('Run Task').item.json.conversationId }}",
			queryParams: { path: '/workspace/demo' },
			expectedConnectionFingerprint: "={{ $('Run Task').item.json.connectionFingerprint }}",
		}, [700, 0]),
		oh('Download README', {
			resource: 'workspace',
			operation: 'downloadFileRuntime',
			path_runtime_conversation_id: "={{ $('Run Task').item.json.conversationId }}",
			queryParams: { path: '/workspace/demo/README.md' },
			binaryPropertyName: 'data',
			fileName: 'README.md',
			expectedConnectionFingerprint: "={{ $('Run Task').item.json.connectionFingerprint }}",
		}, [940, 0]),
		sticky('Workspace tools', `${credentialNote()}\n\nEvery runtime operation uses the conversation runtime id and the **same** credential as Run Task. Commands and file operations run in the conversation workspace, not on the n8n host.\n\nDownload returns the file as n8n binary data under the chosen property.`, [0, 260], 560, 200),
	];
	writeFileSync(path.join(outDir, 'workspace-artifact-git.json'), JSON.stringify(workflow('OpenHands - Workspace command, binary artifact and git diff', nodes, chain('Manual Start', 'Run Task', 'Run Command', 'Git Diff', 'Download README')), null, 2) + '\n');
}

// 6. Profiled agent ----------------------------------------------------
{
	const nodes = [
		manual('Manual Start', [0, 0]),
		oh('Run Task', {
			resource: 'conversation',
			operation: 'runTask',
			task: 'Plan the migration and list the risky steps.',
			waitSeconds: 120,
			agentConfig: {
				agentSource: 'profile',
				agentProfileId: 'REPLACE_WITH_PROFILE_ID',
				workspaceDir: '/workspace/demo',
				confirmationPolicy: 'risky',
				riskyThreshold: 'HIGH',
				confirmUnknown: true,
				maxBudgetPerRun: 2,
				maxIterations: 100,
				tagsJson: '{"team":"platform"}',
				advancedJson: '{"autotitle": false}',
			},
		}, [220, 0]),
		noOp('Result', [460, 0]),
		sticky('Profiled agent', `${credentialNote()}\n\nAgent profiles live on the selected server: the node sends \`agent_profile_id\`, never a model key. Pick the profile from the dropdown (loaded from that server). Budget, iteration limits, confirmation policy and tags are typed fields; less common start-request fields go in Advanced Start JSON, where secret-bearing keys are rejected.\n\nInline mode instead uses the OpenHands LLM API credential (api_key/base_url never appear on the node).`, [0, 260], 620, 230),
	];
	writeFileSync(path.join(outDir, 'profiled-agent.json'), JSON.stringify(workflow('OpenHands - Profiled agent with budget and confirmation limits', nodes, chain('Manual Start', 'Run Task', 'Result')), null, 2) + '\n');
}

// 7. Two servers -------------------------------------------------------
{
	const nodes = [
		trigger('Trigger Server A', {
			conversationId: '00000000-0000-0000-0000-00000000000a',
			eventKinds: ['MessageEvent'],
			options: { dedupeWindow: 1000, reconnect: true },
		}, [0, -120]),
		trigger('Trigger Server B', {
			conversationId: '00000000-0000-0000-0000-00000000000b',
			eventKinds: ['MessageEvent'],
			options: { dedupeWindow: 1000, reconnect: true },
		}, [0, 140]),
		noOp('Collect', [320, 0]),
		sticky('Two independent servers', `${credentialNote('OpenHands Server A')}\nSelect **different** credentials on the two triggers (for example Server A and Server B).\n\nEach trigger owns its socket, dedupe window, auth and reconnect state; a failure on one never closes or poisons the other. Continuation nodes downstream must select the originating server: ids are only valid on the server that created them. Connection fingerprints make cross-server mistakes fail loudly.`, [0, 340], 640, 260),
	];
	const connections = merge(
		{ 'Trigger Server A': { main: [[{ node: 'Collect', type: 'main', index: 0 }]] } },
		{ 'Trigger Server B': { main: [[{ node: 'Collect', type: 'main', index: 0 }]] } },
	);
	writeFileSync(path.join(outDir, 'two-servers.json'), JSON.stringify(workflow('OpenHands - Two servers streaming concurrently', nodes, connections), null, 2) + '\n');
}

console.log('examples generated');
