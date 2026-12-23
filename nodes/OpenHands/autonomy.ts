import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';
import { CONTRACT_VERSION } from '../../src/generated/route-manifest';
import { agentBuilderProperties } from './agentProperties';
import { buildStartPayload, textContent } from './agentConfig';
import {
	asJsonText,
	assertFingerprint,
	clampNumber,
	finalResponseOf,
	getAgentConfig,
	getConversationInfo,
	getLlmCredential,
	manifestOperation,
	pendingInteractionOf,
	recentEvents,
	runTaskWith,
	sleep,
	waitForRun,
} from './core';
import type { SpecialOperation } from './core';
import { findPendingAskUser, findPendingConfirmation, lastAssistantMessage, normalizeExecutionState } from './state';
import type { EventLike } from './state';
import { normalizeBaseUrl } from './connection';
import type { OpenHandsServerCredentialData } from './connection';
import { redactValue } from './transport';
import type { OpenHandsTransport } from './transport';

// ---------------------------------------------------------------------------
// Pure helpers (unit tested)
// ---------------------------------------------------------------------------

export function parseLines(text: string | undefined | null): string[] {
	return String(text ?? '')
		.split(/\r?\n/)
		.map((line) => line.trim())
		.filter(Boolean);
}

export interface EventAnalysis {
	eventCount: number;
	eventCounts: Record<string, number>;
	toolCalls: Record<string, number>;
	actions: number;
	observations: number;
	errors: number;
	assistantMessages: number;
}

/** Summarize a conversation event stream for the trajectory analyzer. */
export function analyzeEvents(events: EventLike[]): EventAnalysis {
	const analysis: EventAnalysis = {
		eventCount: events.length,
		eventCounts: {},
		toolCalls: {},
		actions: 0,
		observations: 0,
		errors: 0,
		assistantMessages: 0,
	};
	for (const event of events) {
		const kind = String(event.kind ?? 'unknown');
		analysis.eventCounts[kind] = (analysis.eventCounts[kind] ?? 0) + 1;
		if (kind === 'ActionEvent') {
			analysis.actions += 1;
			const tool = String(event.tool_name ?? 'unknown');
			analysis.toolCalls[tool] = (analysis.toolCalls[tool] ?? 0) + 1;
		} else if (kind === 'ObservationEvent') {
			analysis.observations += 1;
		} else if (kind === 'AgentErrorEvent') {
			analysis.errors += 1;
		} else if (kind === 'MessageEvent' && event.source === 'agent') {
			analysis.assistantMessages += 1;
		}
	}
	return analysis;
}

export interface PendingCard {
	conversationId: string;
	status: string;
	type: 'confirmation' | 'ask_user';
	interactionId?: string;
	payloadHash?: string;
	toolName?: string;
	askId?: string;
	question?: string;
	options?: Array<{ label: string; consequence?: string }>;
}

/** Build a review card for one conversation from its info and events, or null. */
export function buildPendingCard(conversation: Record<string, unknown>, events: EventLike[]): PendingCard | null {
	const conversationId = String(conversation.id ?? '');
	if (!conversationId) return null;
	const status = String(conversation.execution_status ?? '');
	if (status.toLowerCase() === 'waiting_for_confirmation') {
		const action = findPendingConfirmation(events);
		return {
			conversationId,
			status,
			type: 'confirmation',
			interactionId: action?.actionEventId,
			payloadHash: action?.payloadHash,
			toolName: action?.toolName,
		};
	}
	const ask = findPendingAskUser(events);
	if (ask) {
		return {
			conversationId,
			status,
			type: 'ask_user',
			askId: ask.askId,
			question: ask.question,
			options: ask.options,
		};
	}
	return null;
}

export function shellQuote(value: string): string {
	return `'${String(value).replace(/'/g, `'\\''`)}'`;
}

/** Restore a workspace zip: upload it, then unzip inside the conversation runtime. */
export function buildRestoreCommand(zipPath: string, targetDir: string): string {
	return `mkdir -p ${shellQuote(targetDir)} && unzip -o ${shellQuote(zipPath)} -d ${shellQuote(targetDir)} >/dev/null && rm -f ${shellQuote(zipPath)}`;
}

// ---------------------------------------------------------------------------
// Operations
// ---------------------------------------------------------------------------

export const AUTONOMY_OPERATIONS: SpecialOperation[] = [
	{ resource: 'conversation', operation: 'runTaskAuto', displayName: 'Run Task (Autonomous)', summary: 'Run a task with a long bounded wait and configurable stop conditions.' },
	{ resource: 'conversation', operation: 'fanOut', displayName: 'Fan Out Tasks', summary: 'Run many tasks in parallel conversations on this server.' },
	{ resource: 'conversation', operation: 'subAgentOrchestrate', displayName: 'Orchestrate Sub-Agents', summary: 'Start child conversations and collect their results.' },
	{ resource: 'conversation', operation: 'goalDrive', displayName: 'Drive Goal', summary: 'Start, resume, stop or inspect goal mode for a conversation.' },
	{ resource: 'interaction', operation: 'pendingInbox', displayName: 'Pending Interactions Inbox', summary: 'List conversations that need a human decision.' },
	{ resource: 'interaction', operation: 'resolveBatch', displayName: 'Resolve Interactions (Batch)', summary: 'Guard and resolve several confirmations or ask_user cards.' },
	{ resource: 'capabilities', operation: 'mcpOauthFlow', displayName: 'MCP OAuth Flow', summary: 'Test an MCP server, start or finish its OAuth flow.' },
	{ resource: 'capabilities', operation: 'secretsKeyRing', displayName: 'Secrets Key Ring', summary: 'List names, create or delete server secrets.' },
	{ resource: 'capabilities', operation: 'skillsLibrary', displayName: 'Skills Library', summary: 'Catalog, install, enable, sync skills.' },
	{ resource: 'capabilities', operation: 'modelRouterAdmin', displayName: 'Model Router Admin', summary: 'Read or change a conversation model router.' },
	{ resource: 'capabilities', operation: 'trajectoryAnalyzer', displayName: 'Trajectory Analyzer', summary: 'Summarize events, tools, tokens and cost of a conversation.' },
	{ resource: 'capabilities', operation: 'workspaceSnapshot', displayName: 'Workspace Snapshot / Restore', summary: 'Archive a workspace to binary data or restore it.' },
	{ resource: 'capabilities', operation: 'gitReview', displayName: 'Git Review Packet', summary: 'Collect changes, diff, commits and PR status.' },
	{ resource: 'server', operation: 'healthRoute', displayName: 'Health & Route Check', summary: 'Check health, version and load of this server before routing work.' },
];

export type AutonomyOperation = (typeof AUTONOMY_OPERATIONS)[number]['operation'];

const param = (ctx: IExecuteFunctions, index: number, name: string, fallback: unknown = ''): unknown =>
	ctx.getNodeParameter(name, index, fallback);

const show = (resource: string, operation: string) => ({ show: { resource: [resource], operation: [operation] } });

function fingerprintField(resource: string, operation: string): INodeProperties {
	return {
		displayName: 'Expected Connection Fingerprint',
		name: 'expectedConnectionFingerprint',
		type: 'string',
		default: '',
		description: 'Optional. Fail if this node is connected to a different OpenHands server or credential than the one that produced the ID.',
		displayOptions: show(resource, operation),
	};
}

function taskFields(operation: string, extra: INodeProperties[]): INodeProperties[] {
	return [
		{ displayName: 'Task', name: 'task', type: 'string', typeOptions: { rows: 3 }, default: '', required: true, displayOptions: show('conversation', operation) },
		{ displayName: 'Conversation ID', name: 'path_conversation_id', type: 'string', default: '', description: 'Optional existing conversation. Empty starts a new one from the Agent settings.', displayOptions: show('conversation', operation) },
		...extra,
		...agentBuilderProperties().map((property) => ({ ...property, displayOptions: show('conversation', operation) })),
		fingerprintField('conversation', operation),
	];
}

function conversationFields(resource: string, operation: string, extra: INodeProperties[] = []): INodeProperties[] {
	return [
		{ displayName: 'Conversation ID', name: 'path_conversation_id', type: 'string', default: '', required: true, displayOptions: show(resource, operation) },
		...extra.map((property) => ({ ...property, displayOptions: property.displayOptions ?? show(resource, operation) })),
		fingerprintField(resource, operation),
	];
}

export const AUTONOMY_UI: INodeProperties[] = [
	// conversation.runTaskAuto
	...taskFields('runTaskAuto', [
		{ displayName: 'Max Duration (Seconds)', name: 'maxDurationSeconds', type: 'number', default: 600, typeOptions: { minValue: 10, maxValue: 3600 }, displayOptions: show('conversation', 'runTaskAuto'), description: 'Hard bound on the autonomous wait (max 3600)' },
		{ displayName: 'Poll Interval (Seconds)', name: 'pollIntervalSeconds', type: 'number', default: 3, typeOptions: { minValue: 1, maxValue: 30 }, displayOptions: show('conversation', 'runTaskAuto') },
		{ displayName: 'Stop on Pending Interaction', name: 'stopOnPending', type: 'boolean', default: true, displayOptions: show('conversation', 'runTaskAuto'), description: 'Whether to return as soon as a human decision is needed' },
	]),
	// conversation.fanOut
	{
		displayName: 'Tasks (One per Line)',
		name: 'tasks',
		type: 'string',
		typeOptions: { rows: 5 },
		default: '',
		required: true,
		displayOptions: show('conversation', 'fanOut'),
	},
	{ displayName: 'Concurrency', name: 'concurrency', type: 'number', default: 3, typeOptions: { minValue: 1, maxValue: 10 }, displayOptions: show('conversation', 'fanOut') },
	{ displayName: 'Wait Seconds per Task', name: 'waitSeconds', type: 'number', default: 120, typeOptions: { minValue: 0, maxValue: 300 }, displayOptions: show('conversation', 'fanOut') },
	{ displayName: 'Poll Interval (Seconds)', name: 'pollIntervalSeconds', type: 'number', default: 3, typeOptions: { minValue: 1, maxValue: 30 }, displayOptions: show('conversation', 'fanOut') },
	...agentBuilderProperties().map((property) => ({ ...property, displayOptions: show('conversation', 'fanOut') })),
	// conversation.subAgentOrchestrate
	...conversationFields('conversation', 'subAgentOrchestrate', [
		{ displayName: 'Child Tasks (One per Line)', name: 'tasks', type: 'string', typeOptions: { rows: 5 }, default: '', required: true, displayOptions: show('conversation', 'subAgentOrchestrate') },
		{ displayName: 'Isolation', name: 'isolation', type: 'options', default: 'worktree', options: [{ name: 'Git Worktree', value: 'worktree' }, { name: 'Shared Workspace', value: 'shared' }], displayOptions: show('conversation', 'subAgentOrchestrate') },
		{ displayName: 'Max Children', name: 'maxChildren', type: 'number', default: 5, typeOptions: { minValue: 1, maxValue: 10 }, displayOptions: show('conversation', 'subAgentOrchestrate') },
		{ displayName: 'Wait Seconds', name: 'waitSeconds', type: 'number', default: 120, typeOptions: { minValue: 0, maxValue: 300 }, displayOptions: show('conversation', 'subAgentOrchestrate') },
		{ displayName: 'Poll Interval (Seconds)', name: 'pollIntervalSeconds', type: 'number', default: 3, typeOptions: { minValue: 1, maxValue: 30 }, displayOptions: show('conversation', 'subAgentOrchestrate') },
	]),
	// conversation.goalDrive
	...conversationFields('conversation', 'goalDrive', [
		{ displayName: 'Action', name: 'goalAction', type: 'options', default: 'start', options: [{ name: 'Start Goal', value: 'start' }, { name: 'Resume Goal', value: 'resume' }, { name: 'Stop Goal', value: 'stop' }, { name: 'Status Only', value: 'status' }], displayOptions: show('conversation', 'goalDrive') },
		{ displayName: 'Objective', name: 'objective', type: 'string', typeOptions: { rows: 2 }, default: '', displayOptions: { show: { resource: ['conversation'], operation: ['goalDrive'], goalAction: ['start'] } } },
		{ displayName: 'Max Iterations', name: 'goalMaxIterations', type: 'number', default: 10, typeOptions: { minValue: 1 }, displayOptions: { show: { resource: ['conversation'], operation: ['goalDrive'], goalAction: ['start'] } } },
		{ displayName: 'Wait Seconds', name: 'waitSeconds', type: 'number', default: 120, typeOptions: { minValue: 0, maxValue: 300 }, displayOptions: { show: { resource: ['conversation'], operation: ['goalDrive'], goalAction: ['start', 'resume'] } } },
		{ displayName: 'Poll Interval (Seconds)', name: 'pollIntervalSeconds', type: 'number', default: 3, typeOptions: { minValue: 1, maxValue: 30 }, displayOptions: { show: { resource: ['conversation'], operation: ['goalDrive'], goalAction: ['start', 'resume'] } } },
	]),
	// interaction.pendingInbox
	{
		displayName: 'Status Filter',
		name: 'statusFilter',
		type: 'options',
		default: 'all',
		options: [
			{ name: 'All Active Conversations', value: 'all' },
			{ name: 'Error', value: 'error' },
			{ name: 'Finished', value: 'finished' },
			{ name: 'Idle', value: 'idle' },
			{ name: 'Paused', value: 'paused' },
			{ name: 'Running', value: 'running' },
			{ name: 'Waiting for Confirmation', value: 'waiting_for_confirmation' },
		],
		displayOptions: show('interaction', 'pendingInbox'),
	},
	{ displayName: 'Max Conversations', name: 'maxConversations', type: 'number', default: 25, typeOptions: { minValue: 1, maxValue: 100 }, displayOptions: show('interaction', 'pendingInbox') },
	{ displayName: 'Events per Conversation', name: 'eventsPerConversation', type: 'number', default: 50, typeOptions: { minValue: 5, maxValue: 100 }, displayOptions: show('interaction', 'pendingInbox') },
	// interaction.resolveBatch
	{
		displayName: 'Decisions',
		name: 'decisions',
		type: 'fixedCollection',
		typeOptions: { multipleValues: true },
		default: {},
		displayOptions: show('interaction', 'resolveBatch'),
		options: [
			{
				displayName: 'Decision',
				name: 'decision',
				values: [
					{ displayName: 'Ask ID', name: 'askId', type: 'string', default: '' },
					{ displayName: 'Conversation ID', name: 'conversationId', type: 'string', default: '' },
					{ displayName: 'Decision', name: 'decision', type: 'options', default: 'approve', options: [{ name: 'Approve', value: 'approve' }, { name: 'Reject', value: 'reject' }] },
					{ displayName: 'Expected Fingerprint', name: 'expectedFingerprint', type: 'string', default: '' },
					{ displayName: 'Expected Payload Hash', name: 'expectedPayloadHash', type: 'string', default: '' },
					{ displayName: 'Interaction ID', name: 'interactionId', type: 'string', default: '' },
					{ displayName: 'Kind', name: 'kind', type: 'options', default: 'confirmation', options: [{ name: 'Confirmation', value: 'confirmation' }, { name: 'Ask User', value: 'ask_user' }] },
					{ displayName: 'Option Index', name: 'optionIndex', type: 'number', default: 0 },
					{ displayName: 'Reason', name: 'reason', type: 'string', default: '' },
					{ displayName: 'Text', name: 'text', type: 'string', default: '' },
				],
			},
		],
	},
	fingerprintField('interaction', 'resolveBatch'),
	// capabilities.mcpOauthFlow
	{
		displayName: 'Action',
		name: 'mcpAction',
		type: 'options',
		default: 'test',
		options: [
			{ name: 'Test Server', value: 'test' },
			{ name: 'Start OAuth', value: 'start' },
			{ name: 'Poll OAuth Status', value: 'poll' },
			{ name: 'Submit OAuth Callback', value: 'submitCallback' },
		],
		displayOptions: show('capabilities', 'mcpOauthFlow'),
	},
	{ displayName: 'MCP Server Config (JSON)', name: 'mcpServerJson', type: 'json', default: '{}', displayOptions: { show: { resource: ['capabilities'], operation: ['mcpOauthFlow'], mcpAction: ['test', 'start'] } }, description: 'The MCP server definition (URL/command/headers/env) as the Agent Server expects it' },
	{ displayName: 'Name', name: 'mcpServerName', type: 'string', default: 'n8n-mcp', displayOptions: { show: { resource: ['capabilities'], operation: ['mcpOauthFlow'], mcpAction: ['test', 'start'] } } },
	{ displayName: 'Timeout (Seconds)', name: 'mcpTimeout', type: 'number', default: 15, displayOptions: { show: { resource: ['capabilities'], operation: ['mcpOauthFlow'], mcpAction: ['test', 'start'] } } },
	{ displayName: 'Callback Base URL', name: 'callbackBaseUrl', type: 'string', default: '', displayOptions: { show: { resource: ['capabilities'], operation: ['mcpOauthFlow'], mcpAction: ['start'] } } },
	{ displayName: 'Job ID', name: 'jobId', type: 'string', default: '', displayOptions: { show: { resource: ['capabilities'], operation: ['mcpOauthFlow'], mcpAction: ['poll', 'submitCallback'] } } },
	{ displayName: 'Callback URL', name: 'callbackUrl', type: 'string', default: '', displayOptions: { show: { resource: ['capabilities'], operation: ['mcpOauthFlow'], mcpAction: ['submitCallback'] } } },
	{ displayName: 'Wait Seconds', name: 'waitSeconds', type: 'number', default: 60, displayOptions: { show: { resource: ['capabilities'], operation: ['mcpOauthFlow'], mcpAction: ['poll'] } } },
	// capabilities.secretsKeyRing
	{ displayName: 'Action', name: 'secretAction', type: 'options', default: 'list', options: [{ name: 'List Names', value: 'list' }, { name: 'Create / Replace', value: 'create' }, { name: 'Delete', value: 'delete' }], displayOptions: show('capabilities', 'secretsKeyRing') },
	{ displayName: 'Name', name: 'keyName', type: 'string', default: '', displayOptions: { show: { resource: ['capabilities'], operation: ['secretsKeyRing'], secretAction: ['create', 'delete'] } } },
	{ displayName: 'Value', name: 'secretValue', type: 'string', typeOptions: { password: true }, default: '', displayOptions: { show: { resource: ['capabilities'], operation: ['secretsKeyRing'], secretAction: ['create'] } }, description: 'Never returned by the node' },
	{ displayName: 'Description', name: 'keyDescription', type: 'string', default: '', displayOptions: { show: { resource: ['capabilities'], operation: ['secretsKeyRing'], secretAction: ['create'] } } },
	// capabilities.skillsLibrary
	{ displayName: 'Action', name: 'skillAction', type: 'options', default: 'catalog', options: [{ name: 'Catalog', value: 'catalog' }, { name: 'Disable', value: 'disable' }, { name: 'Enable', value: 'enable' }, { name: 'Get Installed Skill', value: 'get' }, { name: 'Install', value: 'install' }, { name: 'Installed', value: 'installed' }, { name: 'Sync', value: 'sync' }, { name: 'Uninstall', value: 'uninstall' }], displayOptions: show('capabilities', 'skillsLibrary') },
	{ displayName: 'Skill Name', name: 'skillName', type: 'string', default: '', displayOptions: { show: { resource: ['capabilities'], operation: ['skillsLibrary'], skillAction: ['get', 'enable', 'disable', 'uninstall'] } } },
	{ displayName: 'Source', name: 'skillSource', type: 'string', default: '', displayOptions: { show: { resource: ['capabilities'], operation: ['skillsLibrary'], skillAction: ['install'] } }, description: 'Git URL or marketplace source' },
	{ displayName: 'Ref', name: 'skillRef', type: 'string', default: '', displayOptions: { show: { resource: ['capabilities'], operation: ['skillsLibrary'], skillAction: ['install'] } } },
	{ displayName: 'Force', name: 'skillForce', type: 'boolean', default: false, displayOptions: { show: { resource: ['capabilities'], operation: ['skillsLibrary'], skillAction: ['install'] } } },
	// capabilities.modelRouterAdmin
	...conversationFields('capabilities', 'modelRouterAdmin', [
		{ displayName: 'Action', name: 'routerAction', type: 'options', default: 'get', options: [{ name: 'Get Router', value: 'get' }, { name: 'Update Selection', value: 'updateSelection' }, { name: 'Add Route', value: 'addRoute' }], displayOptions: show('capabilities', 'modelRouterAdmin') },
		{ displayName: 'Selection (JSON)', name: 'selectionJson', type: 'json', default: '{}', displayOptions: { show: { resource: ['capabilities'], operation: ['modelRouterAdmin'], routerAction: ['updateSelection'] } } },
		{ displayName: 'Profile Name', name: 'routeProfileName', type: 'string', default: '', displayOptions: { show: { resource: ['capabilities'], operation: ['modelRouterAdmin'], routerAction: ['addRoute'] } } },
		{ displayName: 'Route Name', name: 'routeName', type: 'string', default: '', displayOptions: { show: { resource: ['capabilities'], operation: ['modelRouterAdmin'], routerAction: ['addRoute'] } } },
		{ displayName: 'Base Route Name', name: 'baseRouteName', type: 'string', default: 'default', displayOptions: { show: { resource: ['capabilities'], operation: ['modelRouterAdmin'], routerAction: ['addRoute'] } } },
	]),
	// capabilities.trajectoryAnalyzer
	...conversationFields('capabilities', 'trajectoryAnalyzer', [
		{ displayName: 'Max Event Pages', name: 'maxEventPages', type: 'number', default: 5, typeOptions: { minValue: 1, maxValue: 20 }, displayOptions: show('capabilities', 'trajectoryAnalyzer') },
		{ displayName: 'Include Trajectory Binary', name: 'includeTrajectory', type: 'boolean', default: false, displayOptions: show('capabilities', 'trajectoryAnalyzer') },
		{ displayName: 'Binary Field', name: 'binaryPropertyName', type: 'string', default: 'data', displayOptions: { show: { resource: ['capabilities'], operation: ['trajectoryAnalyzer'], includeTrajectory: [true] } } },
	]),
	// capabilities.workspaceSnapshot
	...conversationFields('capabilities', 'workspaceSnapshot', [
		{ displayName: 'Action', name: 'snapshotAction', type: 'options', default: 'snapshot', options: [{ name: 'Snapshot (Download Archive)', value: 'snapshot' }, { name: 'Restore (Upload Archive)', value: 'restore' }], displayOptions: show('capabilities', 'workspaceSnapshot') },
		{ displayName: 'Workspace Path', name: 'workspacePath', type: 'string', default: '/workspace', displayOptions: { show: { resource: ['capabilities'], operation: ['workspaceSnapshot'], snapshotAction: ['snapshot'] } } },
		{ displayName: 'Binary Field', name: 'binaryPropertyName', type: 'string', default: 'data', displayOptions: { show: { resource: ['capabilities'], operation: ['workspaceSnapshot'], snapshotAction: ['restore'] } } },
		{ displayName: 'Restore Target Directory', name: 'targetDir', type: 'string', default: '/workspace/restored', displayOptions: { show: { resource: ['capabilities'], operation: ['workspaceSnapshot'], snapshotAction: ['restore'] } } },
	]),
	// capabilities.gitReview
	...conversationFields('capabilities', 'gitReview', [
		{ displayName: 'Repository Path', name: 'gitPath', type: 'string', default: '/workspace', displayOptions: show('capabilities', 'gitReview') },
		{ displayName: 'PR Owner', name: 'prOwner', type: 'string', default: '', displayOptions: show('capabilities', 'gitReview') },
		{ displayName: 'PR Repo', name: 'prRepo', type: 'string', default: '', displayOptions: show('capabilities', 'gitReview') },
		{ displayName: 'PR Number', name: 'prNumber', type: 'number', default: 0, displayOptions: show('capabilities', 'gitReview') },
	]),
];

// ---------------------------------------------------------------------------
// Execution
// ---------------------------------------------------------------------------

async function runTaskAuto(ctx: IExecuteFunctions, transport: OpenHandsTransport, index: number): Promise<INodeExecutionData[]> {
	return runTaskWith(ctx, transport, index, {
		waitSeconds: clampNumber(param(ctx, index, 'maxDurationSeconds', 600), 10, 3600, 600),
		returnImmediately: false,
		pollIntervalSeconds: clampNumber(param(ctx, index, 'pollIntervalSeconds', 3), 1, 30, 3),
		stopOnPending: Boolean(param(ctx, index, 'stopOnPending', true)),
	});
}

async function fanOut(ctx: IExecuteFunctions, transport: OpenHandsTransport, index: number): Promise<INodeExecutionData[]> {
	const tasks = parseLines(String(param(ctx, index, 'tasks', '')));
	if (!tasks.length) throw new NodeOperationError(ctx.getNode(), 'At least one task line is required');
	const MAX_FANOUT_TASKS = 100;
	if (tasks.length > MAX_FANOUT_TASKS) {
		throw new NodeOperationError(ctx.getNode(), `Fan out is limited to ${MAX_FANOUT_TASKS} tasks, received ${tasks.length}`);
	}
	const concurrency = clampNumber(param(ctx, index, 'concurrency', 3), 1, 10, 3);
	const waitSeconds = clampNumber(param(ctx, index, 'waitSeconds', 120), 0, 300, 120);
	const pollIntervalSeconds = clampNumber(param(ctx, index, 'pollIntervalSeconds', 3), 1, 30, 3);
	const llmCredential = await getLlmCredential(ctx);
	const config = getAgentConfig(ctx, index);
	const startOp = manifestOperation('conversation', 'startConversation');
	const sendOp = manifestOperation('conversation', 'sendMessage');
	const results: IDataObject[] = new Array(tasks.length);
	let cursor = 0;
	const runOne = async (taskIndex: number): Promise<void> => {
		const task = tasks[taskIndex];
		const workspaceDir = `${config.workspaceDir ?? '/workspace'}/fanout-${Date.now()}-${taskIndex}`;
		try {
			const payload = buildStartPayload({ ...config, workspaceDir }, llmCredential, startOp);
			const info = (await transport.requestJson(startOp, { body: payload.extras })) as Record<string, unknown>;
			const conversationId = String(info.id ?? '');
			if (!conversationId) throw new Error('server returned no conversation id');
			await transport.requestJson(sendOp, { path: { conversation_id: conversationId }, body: { content: textContent(task), run: true } });
			const wait = await waitForRun(transport, conversationId, { waitSeconds, pollIntervalSeconds, stopOnPending: true });
			const finalResponse = wait.state.complete || wait.waitExhausted ? await finalResponseOf(transport, conversationId, wait.events) : null;
			results[taskIndex] = {
				taskIndex,
				task,
				conversationId,
				connectionFingerprint: transport.fingerprint,
				rawStatus: wait.info.execution_status as string,
				state: wait.state.state,
				complete: wait.state.complete,
				waitExhausted: wait.waitExhausted,
				polls: wait.polls,
				finalResponse,
				pendingInteraction: pendingInteractionOf(wait.pending, wait.events),
			} as IDataObject;
		} catch (error) {
			results[taskIndex] = { taskIndex, task, error: (error as Error).message } as IDataObject;
		}
	};
	const worker = async (): Promise<void> => {
		for (;;) {
			const taskIndex = cursor;
			cursor += 1;
			if (taskIndex >= tasks.length) return;
			await runOne(taskIndex);
		}
	};
	await Promise.all(Array.from({ length: Math.min(concurrency, tasks.length) }, worker));
	return results.map((result) => ({ json: result }));
}

async function subAgentOrchestrate(ctx: IExecuteFunctions, transport: OpenHandsTransport, index: number): Promise<INodeExecutionData[]> {
	assertFingerprint(ctx, transport, index);
	const parentId = String(param(ctx, index, 'path_conversation_id', ''));
	const tasks = parseLines(String(param(ctx, index, 'tasks', '')));
	if (!tasks.length) throw new NodeOperationError(ctx.getNode(), 'At least one child task line is required');
	const maxChildren = clampNumber(param(ctx, index, 'maxChildren', 5), 1, 10, 5);
	const isolation = String(param(ctx, index, 'isolation', 'worktree'));
	const waitSeconds = clampNumber(param(ctx, index, 'waitSeconds', 120), 0, 300, 120);
	const pollIntervalSeconds = clampNumber(param(ctx, index, 'pollIntervalSeconds', 3), 1, 30, 3);
	const childOp = manifestOperation('conversation', 'startChildConversation');
	const selected = tasks.slice(0, maxChildren);
	const created: Array<{ task: string; conversationId?: string; error?: string }> = [];
	for (const task of selected) {
		try {
			const child = (await transport.requestJson(childOp, {
				path: { conversation_id: parentId },
				body: { task, isolation },
			})) as Record<string, unknown>;
			const id = String(child.id ?? child.conversation_id ?? (child.conversation as Record<string, unknown>)?.id ?? '');
			created.push(id ? { task, conversationId: id } : { task, error: 'no child conversation id in response' });
		} catch (error) {
			created.push({ task, error: (error as Error).message });
		}
	}
	const waits = await Promise.allSettled(
		created.map(async (child) => {
			if (!child.conversationId) return undefined;
			return waitForRun(transport, child.conversationId, { waitSeconds, pollIntervalSeconds, stopOnPending: true });
		}),
	);
	return created.map((child, i) => {
		const settled = waits[i];
		if (settled.status === 'rejected' || !settled.value) {
			return { json: { childIndex: i, task: child.task, conversationId: child.conversationId ?? null, error: child.error ?? String(settled.status === 'rejected' ? settled.reason : 'no result') } as IDataObject };
		}
		const wait = settled.value;
		return {
			json: {
				childIndex: i,
				task: child.task,
				conversationId: child.conversationId,
				connectionFingerprint: transport.fingerprint,
				rawStatus: wait.info.execution_status as string,
				state: wait.state.state,
				complete: wait.state.complete,
				waitExhausted: wait.waitExhausted,
				pendingInteraction: pendingInteractionOf(wait.pending, wait.events),
			} as IDataObject,
		};
	});
}

async function goalDrive(ctx: IExecuteFunctions, transport: OpenHandsTransport, index: number): Promise<INodeExecutionData[]> {
	assertFingerprint(ctx, transport, index);
	const conversationId = String(param(ctx, index, 'path_conversation_id', ''));
	const action = String(param(ctx, index, 'goalAction', 'start'));
	if (action === 'status') {
		const info = await getConversationInfo(transport, conversationId);
		return [
			{
				json: {
					action,
					conversationId,
					rawStatus: info.execution_status as string,
					state: normalizeExecutionState(String(info.execution_status ?? '')).state,
					goal: (info.goal ?? null) as IDataObject | null,
				} as IDataObject,
			},
		];
	}
	let result: unknown = null;
	if (action === 'start') {
		result = await transport.requestJson(manifestOperation('conversation', 'startGoal'), {
			path: { conversation_id: conversationId },
			body: { objective: String(param(ctx, index, 'objective', '')), max_iterations: clampNumber(param(ctx, index, 'goalMaxIterations', 10), 1, 100, 10) },
		});
	} else if (action === 'resume') {
		result = await transport.requestJson(manifestOperation('conversation', 'resumeGoal'), { path: { conversation_id: conversationId } });
	} else if (action === 'stop') {
		result = await transport.requestJson(manifestOperation('conversation', 'stopGoal'), { path: { conversation_id: conversationId } });
	}
	if (action === 'start' || action === 'resume') {
		const wait = await waitForRun(transport, conversationId, {
			waitSeconds: clampNumber(param(ctx, index, 'waitSeconds', 120), 0, 300, 120),
			pollIntervalSeconds: clampNumber(param(ctx, index, 'pollIntervalSeconds', 3), 1, 30, 3),
		});
		return [
			{
				json: {
					action,
					conversationId,
					result: result as IDataObject,
					rawStatus: wait.info.execution_status as string,
					state: wait.state.state,
					complete: wait.state.complete,
					waitExhausted: wait.waitExhausted,
					pendingInteraction: pendingInteractionOf(wait.pending, wait.events),
					goal: (wait.info.goal ?? null) as IDataObject | null,
				} as IDataObject,
			},
		];
	}
	return [{ json: { action, conversationId, result: result as IDataObject } }];
}

async function pendingInbox(ctx: IExecuteFunctions, transport: OpenHandsTransport, index: number): Promise<INodeExecutionData[]> {
	const statusFilter = String(param(ctx, index, 'statusFilter', 'all'));
	const maxConversations = clampNumber(param(ctx, index, 'maxConversations', 25), 1, 100, 25);
	const eventsPerConversation = clampNumber(param(ctx, index, 'eventsPerConversation', 50), 5, 100, 50);
	const searchOp = manifestOperation('conversation', 'searchConversations');
	const conversations: Record<string, unknown>[] = [];
	let pageId: string | undefined;
	while (conversations.length < maxConversations) {
		const page = (await transport.requestJson(searchOp, {
			query: { limit: Math.min(100, maxConversations - conversations.length), ...(statusFilter !== 'all' ? { status: statusFilter } : {}), ...(pageId ? { page_id: pageId } : {}) },
		})) as { items?: Record<string, unknown>[]; next_page_id?: string | null };
		conversations.push(...(page.items ?? []));
		pageId = page.next_page_id ?? undefined;
		if (!pageId || !(page.items ?? []).length) break;
	}
	const cards: IDataObject[] = [];
	for (const conversation of conversations.slice(0, maxConversations)) {
		const id = String(conversation.id ?? '');
		if (!id) continue;
		let events: EventLike[] = [];
		try {
			events = await recentEvents(transport, id, eventsPerConversation);
		} catch {
			// a conversation can disappear between search and events
		}
		const card = buildPendingCard(conversation, events);
		if (card) cards.push({ ...card, connectionFingerprint: transport.fingerprint } as IDataObject);
	}
	return cards.map((card) => ({ json: card }));
}

async function resolveBatch(ctx: IExecuteFunctions, transport: OpenHandsTransport, index: number): Promise<INodeExecutionData[]> {
	assertFingerprint(ctx, transport, index);
	const raw = param(ctx, index, 'decisions', {}) as {
		decision?: Array<{
			conversationId?: string;
			kind?: string;
			decision?: string;
			expectedFingerprint?: string;
			interactionId?: string;
			expectedPayloadHash?: string;
			askId?: string;
			optionIndex?: number;
			text?: string;
			reason?: string;
		}>;
	};
	const decisions = raw.decision ?? [];
	const confirmOp = manifestOperation('interaction', 'respondToConfirmation');
	const answerOp = manifestOperation('interaction', 'answerAskUser');
	const results: IDataObject[] = [];
	for (let i = 0; i < decisions.length; i++) {
		const decision = decisions[i];
		const conversationId = String(decision.conversationId ?? '');
		const base: IDataObject = { index: i, conversationId, kind: decision.kind ?? 'confirmation' };
		try {
			if (!conversationId) throw new Error('conversationId is required');
			if (decision.expectedFingerprint && decision.expectedFingerprint !== transport.fingerprint) {
				throw new Error(`fingerprint mismatch: expected ${decision.expectedFingerprint}, connected to ${transport.fingerprint}`);
			}
			if ((decision.kind ?? 'confirmation') === 'ask_user') {
				const events = await recentEvents(transport, conversationId);
				const pendingAsk = findPendingAskUser(events);
				if (!pendingAsk) throw new Error('no pending ask_user interaction');
				if (decision.askId && decision.askId !== pendingAsk.askId) {
					throw new Error(`stale ask: expected ${decision.askId}, pending ${pendingAsk.askId}`);
				}
				await transport.requestJson(answerOp, {
					path: { conversation_id: conversationId },
					body: { ask_id: pendingAsk.askId, option_index: Number(decision.optionIndex ?? 0), text: decision.text || null },
				});
				results.push({ ...base, ok: true, askId: pendingAsk.askId });
			} else {
				const info = await getConversationInfo(transport, conversationId);
				if (String(info.execution_status ?? '').toLowerCase() !== 'waiting_for_confirmation') {
					throw new Error(`not waiting for confirmation (status ${String(info.execution_status ?? 'unknown')})`);
				}
				const events = await recentEvents(transport, conversationId);
				const pending = findPendingConfirmation(events);
				if (!pending) throw new Error('no pending confirmation action');
				if (decision.interactionId && decision.interactionId !== pending.actionEventId) {
					throw new Error(`stale interaction: expected ${decision.interactionId}, pending ${pending.actionEventId}`);
				}
				if (decision.expectedPayloadHash && decision.expectedPayloadHash !== pending.payloadHash) {
					throw new Error(`payload mismatch for ${pending.actionEventId}`);
				}
				await transport.requestJson(confirmOp, {
					path: { conversation_id: conversationId },
					body: { accept: (decision.decision ?? 'approve') === 'approve', reason: decision.reason || 'Resolved by n8n batch' },
				});
				results.push({ ...base, ok: true, interactionId: pending.actionEventId, accepted: (decision.decision ?? 'approve') === 'approve' });
			}
		} catch (error) {
			results.push({ ...base, ok: false, error: (error as Error).message });
		}
	}
	return results.map((result) => ({ json: result }));
}

async function mcpOauthFlow(ctx: IExecuteFunctions, transport: OpenHandsTransport, index: number): Promise<INodeExecutionData[]> {
	const action = String(param(ctx, index, 'mcpAction', 'test'));
	const serverText = asJsonText(param(ctx, index, 'mcpServerJson', '{}'));
	let server: unknown = {};
	if (serverText.trim()) server = JSON.parse(serverText);
	const name = String(param(ctx, index, 'mcpServerName', 'n8n-mcp'));
	const timeout = clampNumber(param(ctx, index, 'mcpTimeout', 15), 1, 120, 15);
	if (action === 'test') {
		const result = await transport.requestJson(manifestOperation('capabilities', 'testMcpServer'), { body: { name, server, timeout } as never });
		return [{ json: { action, name, result } }];
	}
	if (action === 'start') {
		const callbackBaseUrl = String(param(ctx, index, 'callbackBaseUrl', ''));
		const result = await transport.requestJson(manifestOperation('capabilities', 'startMcpOauth'), { body: { name, server, timeout, ...(callbackBaseUrl ? { callback_base_url: callbackBaseUrl } : {}) } as never });
		return [{ json: { action, name, result } }];
	}
	const jobId = String(param(ctx, index, 'jobId', ''));
	if (!jobId) throw new NodeOperationError(ctx.getNode(), 'Job ID is required');
	if (action === 'submitCallback') {
		const result = await transport.requestJson(manifestOperation('capabilities', 'submitMcpOauthCallback'), {
			path: { job_id: jobId },
			body: { callback_url: String(param(ctx, index, 'callbackUrl', '')) },
		});
		return [{ json: { action, jobId, result } }];
	}
	const waitSeconds = clampNumber(param(ctx, index, 'waitSeconds', 60), 0, 300, 60);
	const deadline = Date.now() + waitSeconds * 1000;
	let status: Record<string, unknown> = {};
	let waitExhausted = false;
	for (;;) {
		status = (await transport.requestJson(manifestOperation('capabilities', 'getMcpOauthStatus'), { path: { job_id: jobId } })) as Record<string, unknown>;
		const state = String(status.status ?? status.state ?? '').toLowerCase();
		if (['completed', 'complete', 'done', 'success', 'failed', 'error', 'cancelled'].includes(state)) break;
		if (waitSeconds === 0 || Date.now() >= deadline) {
			waitExhausted = true;
			break;
		}
		await sleep(Math.min(3000, Math.max(deadline - Date.now(), 250)));
	}
	return [{ json: { action, jobId, status, waitExhausted } }];
}

async function secretsKeyRing(ctx: IExecuteFunctions, transport: OpenHandsTransport, index: number): Promise<INodeExecutionData[]> {
	const action = String(param(ctx, index, 'secretAction', 'list'));
	if (action === 'list') {
		const result = (await transport.requestJson(manifestOperation('capabilities', 'listSecrets'))) as { secrets?: Array<{ name: string; description?: string }> };
		return [{ json: { action, secrets: (result.secrets ?? []).map((secret) => ({ name: secret.name, description: secret.description ?? null })) } as IDataObject }];
	}
	const name = String(param(ctx, index, 'keyName', '') || param(ctx, index, 'secretName', ''));
	if (!name) throw new NodeOperationError(ctx.getNode(), 'Secret name is required');
	if (action === 'delete') {
		const result = await transport.requestJson(manifestOperation('capabilities', 'deleteSecret'), { path: { name } });
		return [{ json: { action, name, result } }];
	}
	const value = String(param(ctx, index, 'secretValue', ''));
	if (!value) throw new NodeOperationError(ctx.getNode(), 'Secret value is required');
	const result = await transport.requestJson(manifestOperation('capabilities', 'createSecret'), {
		body: { name, value, description: String(param(ctx, index, 'keyDescription', '') || param(ctx, index, 'secretDescription', '')) || null },
	});
	// The server should never echo the value, but never let it reach workflow output.
	return [{ json: { action: 'create', name, created: true, result: redactValue(result, [value]) } }];
}

async function skillsLibrary(ctx: IExecuteFunctions, transport: OpenHandsTransport, index: number): Promise<INodeExecutionData[]> {
	const action = String(param(ctx, index, 'skillAction', 'catalog'));
	const skillName = String(param(ctx, index, 'skillName', ''));
	const map: Record<string, () => Promise<unknown>> = {
		catalog: () => transport.requestJson(manifestOperation('capabilities', 'getSkillCatalog')),
		installed: () => transport.requestJson(manifestOperation('capabilities', 'listInstalledSkills')),
		sync: () => transport.requestJson(manifestOperation('capabilities', 'syncSkills')),
		get: () => transport.requestJson(manifestOperation('capabilities', 'getInstalledSkill'), { path: { skill_name: skillName } }),
		enable: () => transport.requestJson(manifestOperation('capabilities', 'setSkillEnabled'), { path: { skill_name: skillName }, body: { enabled: true } }),
		disable: () => transport.requestJson(manifestOperation('capabilities', 'setSkillEnabled'), { path: { skill_name: skillName }, body: { enabled: false } }),
		uninstall: () => transport.requestJson(manifestOperation('capabilities', 'uninstallSkill'), { path: { skill_name: skillName } }),
		install: () =>
			transport.requestJson(manifestOperation('capabilities', 'installSkill'), {
				body: { source: String(param(ctx, index, 'skillSource', '')), ref: String(param(ctx, index, 'skillRef', '')) || null, force: Boolean(param(ctx, index, 'skillForce', false)) },
			}),
	};
	const runner = map[action];
	if (!runner) throw new NodeOperationError(ctx.getNode(), `Unsupported skills action ${action}`);
	return [{ json: { action, result: (await runner()) as IDataObject } }];
}

async function modelRouterAdmin(ctx: IExecuteFunctions, transport: OpenHandsTransport, index: number): Promise<INodeExecutionData[]> {
	assertFingerprint(ctx, transport, index);
	const conversationId = String(param(ctx, index, 'path_conversation_id', ''));
	const action = String(param(ctx, index, 'routerAction', 'get'));
	if (action === 'get') {
		const result = await transport.requestJson(manifestOperation('conversation', 'getModelRouter'), { path: { conversation_id: conversationId } });
		return [{ json: { action, conversationId, result } }];
	}
	if (action === 'updateSelection') {
		const selection = JSON.parse(asJsonText(param(ctx, index, 'selectionJson', '{}')) || '{}');
		const result = await transport.requestJson(manifestOperation('conversation', 'updateModelRouter'), { path: { conversation_id: conversationId }, body: { selection } as never });
		return [{ json: { action, conversationId, result } }];
	}
	const result = await transport.requestJson(manifestOperation('conversation', 'addModelRouterRoute'), {
		path: { conversation_id: conversationId },
		body: {
			profile_name: String(param(ctx, index, 'routeProfileName', '')),
			route_name: String(param(ctx, index, 'routeName', '')) || null,
			base_route_name: String(param(ctx, index, 'baseRouteName', 'default')),
		},
	});
	return [{ json: { action, conversationId, result } }];
}

async function trajectoryAnalyzer(ctx: IExecuteFunctions, transport: OpenHandsTransport, index: number): Promise<INodeExecutionData[]> {
	assertFingerprint(ctx, transport, index);
	const conversationId = String(param(ctx, index, 'path_conversation_id', ''));
	const maxPages = clampNumber(param(ctx, index, 'maxEventPages', 5), 1, 20, 5);
	const info = await getConversationInfo(transport, conversationId);
	const searchOp = manifestOperation('events', 'searchEvents');
	const events: EventLike[] = [];
	let pageId: string | undefined;
	let pagesFetched = 0;
	for (let page = 0; page < maxPages; page++) {
		const response = (await transport.requestJson(searchOp, { path: { conversation_id: conversationId }, query: { limit: 100, ...(pageId ? { page_id: pageId } : {}) } })) as { items?: EventLike[]; next_page_id?: string | null };
		pagesFetched += 1;
		events.push(...(response.items ?? []));
		pageId = response.next_page_id ?? undefined;
		if (!pageId) break;
	}
	events.sort((a, b) => String(a.timestamp ?? '').localeCompare(String(b.timestamp ?? '')));
	const analysis = analyzeEvents(events);
	const json: IDataObject = {
		conversationId,
		connectionFingerprint: transport.fingerprint,
		rawStatus: info.execution_status as string,
		state: normalizeExecutionState(String(info.execution_status ?? '')).state,
		stats: (info.stats ?? null) as IDataObject | null,
		lastAssistantMessage: lastAssistantMessage(events),
		analysis: analysis as unknown as IDataObject,
		pagesFetched,
	} as IDataObject;
	const output: INodeExecutionData[] = [{ json }];
	if (param(ctx, index, 'includeTrajectory', false)) {
		const file = await transport.requestBinary(manifestOperation('workspace', 'downloadTrajectory'), { path: { conversation_id: conversationId } });
		const binaryPropertyName = String(param(ctx, index, 'binaryPropertyName', 'data'));
		const binary = await ctx.helpers.prepareBinaryData(file.data, file.fileName ?? `trajectory-${conversationId}.zip`, file.mimeType);
		output[0].binary = { [binaryPropertyName]: binary };
	}
	return output;
}

async function workspaceSnapshot(ctx: IExecuteFunctions, transport: OpenHandsTransport, index: number): Promise<INodeExecutionData[]> {
	assertFingerprint(ctx, transport, index);
	const conversationId = String(param(ctx, index, 'path_conversation_id', ''));
	const action = String(param(ctx, index, 'snapshotAction', 'snapshot'));
	if (action === 'snapshot') {
		const workspacePath = String(param(ctx, index, 'workspacePath', '/workspace'));
		const file = await transport.requestBinary(manifestOperation('workspace', 'archiveDirectoryRuntime'), {
			path: { runtime_conversation_id: conversationId },
			query: { path: workspacePath },
		});
		const binaryPropertyName = String(param(ctx, index, 'binaryPropertyName', 'data'));
		const binary = await ctx.helpers.prepareBinaryData(file.data, file.fileName ?? 'workspace.zip', file.mimeType);
		return [{ json: { action, conversationId, workspacePath, fileSize: file.data.length, mimeType: file.mimeType } as IDataObject, binary: { [binaryPropertyName]: binary } }];
	}
	const binaryPropertyName = String(param(ctx, index, 'binaryPropertyName', 'data'));
	const targetDir = String(param(ctx, index, 'targetDir', '/workspace/restored'));
	const buffer = await ctx.helpers.getBinaryDataBuffer(index, binaryPropertyName);
	const zipPath = `/tmp/oh-restore-${Date.now()}.zip`;
	await transport.uploadMultipart(manifestOperation('workspace', 'uploadFileRuntime'), {
		path: { runtime_conversation_id: conversationId },
		query: { path: zipPath },
		file: { data: buffer, filename: 'workspace.zip', contentType: 'application/zip' },
	});
	const command = await transport.requestJson(manifestOperation('workspace', 'executeCommandRuntime'), {
		path: { runtime_conversation_id: conversationId },
		body: { command: buildRestoreCommand(zipPath, targetDir), timeout: 300 },
	});
	return [{ json: { action: 'restore', conversationId, targetDir, zipPath, command: command as IDataObject } }];
}

async function gitReview(ctx: IExecuteFunctions, transport: OpenHandsTransport, index: number): Promise<INodeExecutionData[]> {
	assertFingerprint(ctx, transport, index);
	const conversationId = String(param(ctx, index, 'path_conversation_id', ''));
	const repoPath = String(param(ctx, index, 'gitPath', '/workspace'));
	const parts: Record<string, unknown> = {};
	const attempt = async (name: string, fn: () => Promise<unknown>): Promise<void> => {
		try {
			parts[name] = await fn();
		} catch (error) {
			parts[name] = { error: (error as Error).message };
		}
	};
	await attempt('changes', () => transport.requestJson(manifestOperation('workspace', 'gitChangesRuntime'), { path: { runtime_conversation_id: conversationId }, query: { path: repoPath } }));
	await attempt('diff', () => transport.requestJson(manifestOperation('workspace', 'gitDiffRuntime'), { path: { runtime_conversation_id: conversationId }, query: { path: repoPath } }));
	await attempt('commits', () => transport.requestJson(manifestOperation('workspace', 'gitCommitsRuntime'), { path: { runtime_conversation_id: conversationId }, query: { path: repoPath, limit: 10 } }));
	const owner = String(param(ctx, index, 'prOwner', ''));
	const repo = String(param(ctx, index, 'prRepo', ''));
	const prNumber = Number(param(ctx, index, 'prNumber', 0));
	if (owner && repo && prNumber > 0) {
		await attempt('pullRequest', () =>
			transport.requestJson(manifestOperation('workspace', 'getPullRequestStatus'), { path: { owner, repo, number: prNumber } }),
		);
	}
	return [{ json: { conversationId, repoPath, connectionFingerprint: transport.fingerprint, ...parts } as IDataObject }];
}

/** `/api/conversations/count` returns a bare integer; tolerate wrapped bodies too. */
export function conversationCount(body: unknown): number | null {
	if (typeof body === 'number') return body;
	if (body && typeof body === 'object' && typeof (body as { count?: unknown }).count === 'number') {
		return (body as { count: number }).count;
	}
	return null;
}

async function healthRoute(ctx: IExecuteFunctions, transport: OpenHandsTransport): Promise<INodeExecutionData[]> {
	const credential = (await ctx.getCredentials('openhandsServerApi')) as unknown as OpenHandsServerCredentialData;
	const baseUrl = normalizeBaseUrl(credential.baseUrl);
	const get = async (url: string): Promise<{ ok: boolean; ms: number; body?: unknown; error?: string }> => {
		const started = Date.now();
		try {
			const body = await ctx.helpers.httpRequestWithAuthentication.call(ctx, 'openhandsServerApi', { url, json: true, timeout: 15000 });
			return { ok: true, ms: Date.now() - started, body };
		} catch (error) {
			return { ok: false, ms: Date.now() - started, error: (error as Error).message };
		}
	};
	const [health, info, count] = await Promise.all([
		get(`${baseUrl}/health`),
		get(`${baseUrl}/server_info`),
		get(`${baseUrl}/api/conversations/count`),
	]);
	const version = (info.body as { version?: string } | undefined)?.version ?? 'unknown';
	const pinned = version === CONTRACT_VERSION;
	const healthy = health.ok && info.ok;
	const recommendation = !healthy ? 'do-not-route' : !pinned ? 'version-mismatch' : 'route-here';
	return [
		{
			json: {
				server: baseUrl,
				connectionFingerprint: transport.fingerprint,
				healthy,
				version,
				pinnedVersion: CONTRACT_VERSION,
				pinned,
				conversations: conversationCount(count.body),
				latencyMs: { health: health.ms, serverInfo: info.ms, count: count.ms },
				errors: { health: health.error ?? null, serverInfo: info.error ?? null, count: count.error ?? null },
				recommendation,
			} as IDataObject,
		},
	];
}

export async function executeAutonomy(
	ctx: IExecuteFunctions,
	transport: OpenHandsTransport,
	resource: string,
	operation: string,
	index: number,
): Promise<INodeExecutionData[] | undefined> {
	const run = async (fn: () => Promise<INodeExecutionData[]>): Promise<INodeExecutionData[]> => fn();
	if (resource === 'conversation') {
		switch (operation) {
			case 'runTaskAuto': return run(() => runTaskAuto(ctx, transport, index));
			case 'fanOut': return run(() => fanOut(ctx, transport, index));
			case 'subAgentOrchestrate': return run(() => subAgentOrchestrate(ctx, transport, index));
			case 'goalDrive': return run(() => goalDrive(ctx, transport, index));
			default: return undefined;
		}
	}
	if (resource === 'interaction') {
		switch (operation) {
			case 'pendingInbox': return run(() => pendingInbox(ctx, transport, index));
			case 'resolveBatch': return run(() => resolveBatch(ctx, transport, index));
			default: return undefined;
		}
	}
	if (resource === 'capabilities') {
		switch (operation) {
			case 'mcpOauthFlow': return run(() => mcpOauthFlow(ctx, transport, index));
			case 'secretsKeyRing': return run(() => secretsKeyRing(ctx, transport, index));
			case 'skillsLibrary': return run(() => skillsLibrary(ctx, transport, index));
			case 'modelRouterAdmin': return run(() => modelRouterAdmin(ctx, transport, index));
			case 'trajectoryAnalyzer': return run(() => trajectoryAnalyzer(ctx, transport, index));
			case 'workspaceSnapshot': return run(() => workspaceSnapshot(ctx, transport, index));
			case 'gitReview': return run(() => gitReview(ctx, transport, index));
			default: return undefined;
		}
	}
	if (resource === 'server' && operation === 'healthRoute') return run(() => healthRoute(ctx, transport));
	return undefined;
}
