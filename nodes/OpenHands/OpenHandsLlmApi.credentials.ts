import type { Icon, ICredentialType, INodeProperties } from 'n8n-workflow';

/**
 * Optional LLM credentials used by inline-agent operations. Keeping the key
 * here (never on the node) means workflow JSON never contains a model key.
 */
export class OpenHandsLlmApi implements ICredentialType {
	name = 'openhandsLlmApi';

	displayName = 'OpenHands LLM API';

	documentationUrl = 'https://models.litellm.ai/';

	icon: Icon = 'file:openhands.png';

	properties: INodeProperties[] = [
		{
			displayName: 'Base URL',
			name: 'baseUrl',
			type: 'string',
			default: '',
			placeholder: 'https://api.openai.com/v1',
			description: 'OpenAI-compatible endpoint for the model provider',
		},
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
		},
		{
			displayName: 'Default Model',
			name: 'defaultModel',
			type: 'string',
			default: 'gpt-5.6',
			description: 'LiteLLM-style model name used when the node leaves Model empty',
		},
	];

	authenticate = {
		type: 'generic' as const,
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test = {
		request: {
			baseURL: '={{$credentials.baseUrl}}',
			url: '/models',
			headers: { Authorization: '=Bearer {{$credentials.apiKey}}' },
		},
	};
}
