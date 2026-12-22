import type {
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';
import { normalizeBaseUrl } from './connection';
import type { OpenHandsServerCredentialData } from './connection';
import { executeOperation } from './execute';
import { buildNodeProperties } from './properties';
import { getLlmCredential } from './core';
import { buildAuthHeaders, ensureCompatibleVersion, OpenHandsApiError, OpenHandsTransport, VersionMismatchError } from './transport';
import type { TransportHost } from './transport';

async function loadOptionsRequest(
	this: ILoadOptionsFunctions,
	path: string,
): Promise<unknown> {
	const credential = (await this.getCredentials('openhandsServerApi')) as unknown as OpenHandsServerCredentialData;
	const baseUrl = normalizeBaseUrl(credential.baseUrl);
	return this.helpers.httpRequest({
		url: `${baseUrl}${path}`,
		method: 'GET',
		headers: { ...buildAuthHeaders(credential), Accept: 'application/json' },
		json: true,
		timeout: (credential.timeout ?? 60) * 1000,
	});
}

export async function getAgentProfiles(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	try {
		const response = (await loadOptionsRequest.call(this, '/api/agent-profiles')) as {
			profiles?: Array<{ id?: string; name?: string; agent_kind?: string }>;
		};
		return (response.profiles ?? [])
			.filter((profile) => profile.id || profile.name)
			.map((profile) => ({
				name: `${profile.name ?? profile.id}${profile.agent_kind ? ` (${profile.agent_kind})` : ''}`,
				value: String(profile.id ?? profile.name),
			}));
	} catch {
		return [];
	}
}

export async function getTools(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	try {
		const response = (await loadOptionsRequest.call(this, '/api/tools/')) as unknown;
		const tools = Array.isArray(response) ? response : [];
		return tools.map((tool) => ({ name: String(tool), value: String(tool) }));
	} catch {
		return [];
	}
}

export class OpenHands implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'OpenHands',
		name: 'openHands',
		icon: 'file:openhands.png',
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Work with an OpenHands Agent Server: conversations, interactions, events, workspaces and capabilities',
		defaults: { name: 'OpenHands' },
		inputs: ['main'],
		outputs: ['main'],
		credentials: [
			{ name: 'openhandsServerApi', required: true },
			{ name: 'openhandsLlmApi', required: false },
		],
		properties: buildNodeProperties(),
	};

	methods = { loadOptions: { getAgentProfiles, getTools } };

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];
		const credential = (await this.getCredentials('openhandsServerApi')) as unknown as OpenHandsServerCredentialData;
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
		const llmCredential = await getLlmCredential(this);
		const secrets = [connection.apiKey, llmCredential?.apiKey ?? ''].filter(Boolean);

		await ensureCompatibleVersion(host, connection);

		for (let i = 0; i < items.length; i++) {
			try {
				const resource = String(this.getNodeParameter('resource', i));
				const operation = String(this.getNodeParameter('operation', i));
				const result = await executeOperation(this, transport, resource, operation, i, secrets);
				for (const entry of result) {
					returnData.push({ ...entry, pairedItem: { item: i } });
				}
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				if (error instanceof VersionMismatchError || error instanceof OpenHandsApiError) {
					throw new NodeOperationError(this.getNode(), error.message, { itemIndex: i });
				}
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}
		}
		return [returnData];
	}
}
