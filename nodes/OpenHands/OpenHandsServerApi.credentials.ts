import type { ICredentialTestRequest, Icon, ICredentialType, INodeProperties } from 'n8n-workflow';

export class OpenHandsServerApi implements ICredentialType {
	name = 'openhandsServerApi';

	displayName = 'OpenHands Server API';

	documentationUrl = 'https://docs.openhands.dev/sdk/guides/agent-server/local-server';

	icon: Icon = 'file:openhands.png';

	properties: INodeProperties[] = [
		{
			displayName: 'Server URL',
			name: 'baseUrl',
			type: 'string',
			default: 'http://127.0.0.1:8000',
			placeholder: 'https://agent-server.example.com',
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
	];

	authenticate = {
		type: 'generic' as const,
		properties: {
			headers: {
				'X-Session-API-Key': '={{$credentials.apiKey}}',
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
