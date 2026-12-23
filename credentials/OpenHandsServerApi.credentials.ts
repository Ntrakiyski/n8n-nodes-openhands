import type { ICredentialTestRequest, Icon, ICredentialType, INodeProperties } from 'n8n-workflow';

export class OpenHandsServerApi implements ICredentialType {
	name = 'openhandsServerApi';

	displayName = 'OpenHands Server API';

	documentationUrl = 'https://docs.openhands.dev/sdk/guides/agent-server/local-server';

	icon: Icon = { light: 'file:openhands-light.svg', dark: 'file:openhands-dark.svg' };

	iconColor = 'orange-red' as const;

	properties: INodeProperties[] = [
		{
			displayName: 'Server URL',
			name: 'baseUrl',
			type: 'string',
			default: 'http://127.0.0.1:8000',
			placeholder: 'e.g. https://agent-server.example.com',
			required: true,
			description: 'Base URL of the OpenHands Agent Server (http or https, no trailing path)',
		},
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description:
				'Session API key (OH_SESSION_API_KEYS_0) or a bearer JWT accepted by the server. Every node uses only the credential selected on that node.',
		},
		{
			displayName: 'Authentication',
			name: 'authScheme',
			type: 'options',
			default: 'session-api-key',
			options: [
				{ name: 'Bearer Token (Authorization)', value: 'bearer' },
				{ name: 'Session API Key (X-Session-API-Key)', value: 'session-api-key' },
			],
			description: 'How the API key is sent. Use bearer when the key is a JWT.',
		},
		{
			displayName: 'Version Check',
			name: 'versionCheck',
			type: 'options',
			default: 'strict',
			options: [
				{ name: 'Exact (Pinned 1.73.1)', value: 'strict' },
				{ name: 'Warn Only (Unsupported Mode)', value: 'warn' },
			],
			description:
				'Strict fails fast when /server_info does not report the pinned contract version. Warn only continues with a logged warning.',
		},
		{
			displayName: 'Timeout (Seconds)',
			name: 'timeout',
			type: 'number',
			default: 60,
			typeOptions: { minValue: 1 },
		},
		{
			displayName: 'Inline LLM Base URL',
			name: 'llmBaseUrl',
			type: 'string',
			default: '',
			placeholder: 'e.g. https://api.openai.com/v1',
			description: 'Optional OpenAI-compatible endpoint used by inline-agent operations. Kept out of workflow JSON.',
		},
		{
			displayName: 'Inline LLM API Key',
			name: 'llmApiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			description: 'Optional model provider key used by inline-agent operations. Kept out of workflow JSON.',
		},
		{
			displayName: 'Inline LLM Default Model',
			name: 'llmDefaultModel',
			type: 'string',
			default: 'gpt-5.6',
			description: 'LiteLLM-style model name used when an inline-agent operation leaves Model empty',
		},
	];

	authenticate = {
		type: 'generic' as const,
		properties: {
			headers: {
				// Only the header for the selected scheme carries the key.
				'X-Session-API-Key': '={{$credentials.authScheme === "bearer" ? "" : $credentials.apiKey}}',
				Authorization: '={{$credentials.authScheme === "bearer" ? "Bearer " + $credentials.apiKey : ""}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl}}',
			url: '/api/conversations/count',
			method: 'GET',
		},
	};
}
