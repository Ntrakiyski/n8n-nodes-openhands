import type {
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodeListSearchResult,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import { normalizeBaseUrl } from './connection';
import type { OpenHandsServerCredentialData } from './connection';
import { executeOperation } from './execute';
import { buildNodeProperties, findOperation, resolveOperation } from './properties';
import { applyOutputMode, markDeleted } from './output';
import type { OutputMode } from './output';
import { getLlmCredential } from './core';
import { ensureCompatibleVersion, OpenHandsApiError, OpenHandsTransport, VersionMismatchError } from './transport';
import type { TransportHost } from './transport';

async function loadOptionsRequest(
	this: ILoadOptionsFunctions,
	path: string,
): Promise<unknown> {
	const credential = (await this.getCredentials('openhandsServerApi')) as unknown as OpenHandsServerCredentialData;
	const baseUrl = normalizeBaseUrl(credential.baseUrl);
	return this.helpers.httpRequestWithAuthentication.call(this, 'openhandsServerApi', {
		url: `${baseUrl}${path}`,
		method: 'GET',
		json: true,
		timeout: (credential.timeout ?? 60) * 1000,
	});
}

export async function getAgentProfiles(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	try {
		const response = (await loadOptionsRequest.call(this, '/api/agent-profiles')) as {
			profiles?: Array<{ id?: string; name?: string; agent_kind?: string }>;
		};
		// agent_profile_id needs the profile id; a name is not a valid substitute.
		return (response.profiles ?? [])
			.filter((profile) => profile.id)
			.map((profile) => ({
				name: `${profile.name ?? profile.id}${profile.agent_kind ? ` (${profile.agent_kind})` : ''}`,
				value: String(profile.id),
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

export async function searchConversations(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	const response = (await loadOptionsRequest.call(this, '/api/conversations/search?limit=100')) as {
		items?: Array<{ id?: string; title?: string; execution_status?: string }>;
	};
	const needle = (filter ?? '').trim().toLowerCase();
	const results = (response.items ?? [])
		.filter((conversation) => conversation.id)
		.filter((conversation) => {
			if (!needle) return true;
			const haystack = `${conversation.title ?? ''} ${conversation.id}`.toLowerCase();
			return haystack.includes(needle);
		})
		.map((conversation) => ({
			name: conversation.title
				? `${conversation.title} (${conversation.id})`
				: String(conversation.id),
			value: String(conversation.id),
		}));
	return { results };
}

export class OpenHands implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'OpenHands',
		name: 'openHands',
		icon: { light: 'file:openhands-light.svg', dark: 'file:openhands-dark.svg' },
		group: ['transform'],
		version: 1,
		usableAsTool: true,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Work with an OpenHands Agent Server: conversations, interactions, events, workspaces and capabilities',
		defaults: { name: 'OpenHands' },
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{ name: 'openhandsServerApi', required: true },
		],
		properties: buildNodeProperties(),
	};

	methods = {
		loadOptions: { getAgentProfiles, getTools },
		listSearch: { searchConversations },
	};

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
		const llmCredential = await getLlmCredential(this);
		const secrets = [connection.apiKey, llmCredential?.apiKey ?? ''].filter(Boolean);
		const host: TransportHost = {
			httpRequest: (options) =>
				this.helpers.httpRequestWithAuthentication.call(this, 'openhandsServerApi', options),
			authenticated: true,
			logger: { warn: (message) => this.logger.warn(message) },
		};
		const transport = new OpenHandsTransport(host, connection, { secrets });

		await ensureCompatibleVersion(host, connection);

		for (let i = 0; i < items.length; i++) {
			try {
				const resource = String(this.getNodeParameter('resource', i));
				const operation = resolveOperation(resource, String(this.getNodeParameter('operation', i)));
				const outputMode = String(this.getNodeParameter('outputMode', i, 'raw')) as OutputMode;
				const selectedFields = String(this.getNodeParameter('selectedFields', i, ''));
				const op = findOperation(resource, operation);
				const method = op && 'id' in op ? op.method : undefined;
				const result = await executeOperation(this, transport, resource, operation, i, secrets);
				for (const entry of result) {
					const shaped = applyOutputMode(markDeleted(entry, method), { outputMode, selectedFields });
					returnData.push({ ...shaped, pairedItem: { item: i } });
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
