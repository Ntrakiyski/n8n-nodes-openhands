import type { INodeType, INodeTypeDescription, ISupplyDataFunctions, SupplyData } from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';
import { DynamicTool } from '@langchain/core/tools';
import { buildStartPayload, textContent } from '../OpenHands/agentConfig';
import type { AgentBuilderValues } from '../OpenHands/agentConfig';
import { manifestOperation, pendingInteractionOf, waitForRun, finalResponseOf, getLlmCredential } from '../OpenHands/core';
import type { OpenHandsLlmCredentialData, OpenHandsServerCredentialData } from '../OpenHands/connection';
import { ensureCompatibleVersion, OpenHandsApiError, OpenHandsTransport } from '../OpenHands/transport';
import type { TransportHost } from '../OpenHands/transport';

function asJsonText(value: unknown, fallback = ''): string {
	if (value === undefined || value === null) return fallback;
	if (typeof value === 'string') return value;
	if (typeof value === 'object') {
		if (!Array.isArray(value) && Object.keys(value as object).length === 0) return fallback;
		return JSON.stringify(value);
	}
	return String(value);
}

/**
 * Exposes one OpenHands Agent Server as an n8n AI Agent tool: the agent
 * delegates a subtask, OpenHands runs it, and the final answer comes back.
 */
export class OpenHandsTool implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'OpenHands Tool',
		name: 'openHandsTool',
		icon: 'file:openhands.png',
		group: ['transform'],
		version: 1,
		description: 'Let an n8n AI Agent delegate a subtask to an OpenHands conversation',
		defaults: { name: 'OpenHands Tool' },
		inputs: [],
		outputs: [NodeConnectionTypes.AiTool],
		outputNames: ['Tool'],
		credentials: [
			{ name: 'openhandsServerApi', required: true },
			{ name: 'openhandsLlmApi', required: false },
		],
		properties: [
			{
				displayName: 'Tool Name',
				name: 'toolName',
				type: 'string',
				default: 'openhands',
				required: true,
				description: 'Name the AI Agent sees when it decides to call this tool',
			},
			{
				displayName: 'Tool Description',
				name: 'toolDescription',
				type: 'string',
				typeOptions: { rows: 3 },
				default: 'Delegate a software task to an OpenHands agent. Pass a clear, self-contained task.',
				required: true,
			},
			{
				displayName: 'Task Template',
				name: 'taskTemplate',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '{{input}}',
				description: 'The task sent to OpenHands. {{input}} is replaced by the tool argument; without it the input is appended.',
			},
			{
				displayName: 'Wait Seconds',
				name: 'waitSeconds',
				type: 'number',
				default: 120,
				typeOptions: { minValue: 0, maxValue: 300 },
				description: 'How long the tool waits for the OpenHands run before returning its real state',
			},
			{
				displayName: 'Agent',
				name: 'agentConfig',
				type: 'collection',
				placeholder: 'Add agent option',
				default: {},
				options: [
					{ displayName: 'Workspace Directory', name: 'workspaceDir', type: 'string', default: '/workspace' },
					{ displayName: 'Model', name: 'llmModel', type: 'string', default: 'gpt-5.6' },
					{ displayName: 'System Prompt', name: 'systemPrompt', type: 'string', typeOptions: { rows: 2 }, default: '' },
					{ displayName: 'Tools (JSON)', name: 'toolsJson', type: 'json', default: '[]', description: 'Tool specs, for example [{"name":"terminal","params":{}}]' },
					{ displayName: 'Confirmation Policy', name: 'confirmationPolicy', type: 'options', default: 'never', options: [{ name: 'Never Confirm (tool runs unattended)', value: 'never' }, { name: 'Always Confirm', value: 'always' }] },
					{ displayName: 'Max Iterations', name: 'maxIterations', type: 'number', default: 100 },
					{ displayName: 'Max Budget per Run', name: 'maxBudgetPerRun', type: 'number', default: 0 },
				],
			},
		],
	};

	async supplyData(this: ISupplyDataFunctions, itemIndex: number): Promise<SupplyData> {
		const toolName = String(this.getNodeParameter('toolName', itemIndex, 'openhands'));
		const toolDescription = String(this.getNodeParameter('toolDescription', itemIndex, 'Delegate a task to OpenHands'));
		const taskTemplate = String(this.getNodeParameter('taskTemplate', itemIndex, '{{input}}'));
		const waitSeconds = Math.min(Math.max(Number(this.getNodeParameter('waitSeconds', itemIndex, 120)) || 0, 0), 300);
		const config = this.getNodeParameter('agentConfig', itemIndex, {}) as Record<string, unknown>;
		const credential = (await this.getCredentials('openhandsServerApi')) as unknown as OpenHandsServerCredentialData;
		let llmCredential: OpenHandsLlmCredentialData | undefined;
		try {
			llmCredential = (await this.getCredentials('openhandsLlmApi')) as unknown as OpenHandsLlmCredentialData;
		} catch {
			llmCredential = undefined;
		}
		const connection: OpenHandsServerCredentialData = {
			baseUrl: credential.baseUrl,
			apiKey: credential.apiKey,
			authScheme: credential.authScheme ?? 'session-api-key',
			versionCheck: credential.versionCheck ?? 'strict',
			timeout: credential.timeout,
		};
		const host: TransportHost = {
			httpRequest: (options) => this.helpers.httpRequest(options),
			logger: { warn: (message) => this.logger.warn(message) },
		};
		const transport = new OpenHandsTransport(host, connection);
		await ensureCompatibleVersion(host, connection);

		const buildTask = (input: string): string => {
			if (taskTemplate.includes('{{input}}')) return taskTemplate.split('{{input}}').join(input);
			return taskTemplate.trim() ? `${taskTemplate}\n\n${input}` : input;
		};

		const tool = new DynamicTool({
			name: toolName,
			description: toolDescription,
			func: async (input: string): Promise<string> => {
				try {
					const agentValues: AgentBuilderValues = {
						agentSource: 'inline',
						llmModel: String(config.llmModel ?? 'gpt-5.6'),
						tools: [],
						systemPrompt: String(config.systemPrompt ?? ''),
						workspaceDir: String(config.workspaceDir ?? '/workspace'),
						confirmationPolicy: (String(config.confirmationPolicy ?? 'never') as AgentBuilderValues['confirmationPolicy']),
						maxIterations: Number(config.maxIterations ?? 100),
						maxBudgetPerRun: Number(config.maxBudgetPerRun ?? 0) > 0 ? Number(config.maxBudgetPerRun) : undefined,
					};
					const toolsJson = asJsonText(config.toolsJson, '');
					if (toolsJson.trim()) {
						const specs = JSON.parse(toolsJson) as Array<{ name: string; params?: Record<string, unknown> }>;
						agentValues.tools = specs.map((spec) => spec.name);
					}
					const startOp = manifestOperation('conversation', 'startConversation');
					const payload = buildStartPayload(agentValues, llmCredential, startOp);
					const info = (await transport.requestJson(startOp, { body: payload.extras })) as Record<string, unknown>;
					const conversationId = String(info.id ?? '');
					await transport.requestJson(manifestOperation('conversation', 'sendMessage'), {
						path: { conversation_id: conversationId },
						body: { content: textContent(buildTask(input)), run: true },
					});
					const wait = await waitForRun(transport, conversationId, { waitSeconds, pollIntervalSeconds: 3, stopOnPending: true });
					const finalResponse = wait.state.complete || wait.waitExhausted ? await finalResponseOf(transport, conversationId, wait.events) : null;
					if (wait.state.complete && finalResponse) return finalResponse;
					return JSON.stringify({
						conversationId,
						state: wait.state.state,
						complete: wait.state.complete,
						finalResponse,
						pendingInteraction: pendingInteractionOf(wait.pending, wait.events),
					});
				} catch (error) {
					if (error instanceof OpenHandsApiError) return `OpenHands error (${error.status ?? 'network'}): ${error.message}`;
					return `OpenHands error: ${(error as Error).message}`;
				}
			},
		});
		return { response: tool };
	}
}
