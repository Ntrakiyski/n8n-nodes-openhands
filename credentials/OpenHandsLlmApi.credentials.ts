import type { Icon, ICredentialType, INodeProperties } from 'n8n-workflow';

/**
 * Optional standalone LLM credentials type kept for existing workflows. Inline-agent
 * operations read the optional LLM fields on OpenHands Server API first and fall back
 * to this credential when it is still attached to a node.
 */
export class OpenHandsLlmApi implements ICredentialType {
	name = 'openhandsLlmApi';

	displayName = 'OpenHands LLM API';

	documentationUrl = 'https://models.litellm.ai/';

	icon: Icon = { light: 'file:openhands-light.svg', dark: 'file:openhands-dark.svg' };

	iconColor = 'orange-red' as const;

	properties: INodeProperties[] = [
		{
			displayName: 'Base URL',
			name: 'baseUrl',
			type: 'string',
			default: '',
			placeholder: 'e.g. https://api.openai.com/v1',
			required: true,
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
