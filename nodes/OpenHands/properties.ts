import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';
import { ROUTE_MANIFEST } from '../../src/generated/route-manifest';
import type { ManifestBodyField, ManifestOperation, ManifestParam } from '../../src/generated/route-manifest';
import { SPECIAL_OPERATIONS } from './special';
import { agentBuilderProperties } from './agentProperties';
import { AUTONOMY_UI } from './autonomy';
export { agentBuilderProperties } from './agentProperties';

export const RESOURCES = ['server', 'conversation', 'interaction', 'events', 'workspace', 'capabilities'] as const;

const ACRONYMS = new Set([
	'id', 'ids', 'url', 'uri', 'api', 'llm', 'mcp', 'json', 'git', 'sha', 'http', 'https', 'ws', 'wss',
	'sdk', 'ip', 'vm', 'cpu', 'ram', 'oauth', 'jwt', 'db', 'sql', 'ui', 'acp', 'tls', 'mime', 'uuid',
]);

export function humanize(name: string): string {
	return name
		.split(/[_\-.]+/)
		.filter(Boolean)
		.map((word) => (ACRONYMS.has(word.toLowerCase()) ? word.toUpperCase() : word[0].toUpperCase() + word.slice(1)))
		.join(' ');
}

export function operationsForResource(resource: string): Array<ManifestOperation | (typeof SPECIAL_OPERATIONS)[number]> {
	const manifest = ROUTE_MANIFEST.filter((op) => op.resource === resource);
	const special = SPECIAL_OPERATIONS.filter((op) => op.resource === resource);
	return [...special, ...manifest];
}

export function findOperation(resource: string, operation: string): ManifestOperation | (typeof SPECIAL_OPERATIONS)[number] | undefined {
	return operationsForResource(resource).find((op) => op.operation === operation);
}

/**
 * Keep the stored operation when it belongs to the selected resource, otherwise
 * fall back to that resource's first operation. The Operation dropdown is a
 * single property whose options are filtered per resource in the UI, so a
 * resource switch can leave an operation that is no longer offered.
 */
export function resolveOperation(resource: string, operation: string): string {
	const operations = operationsForResource(resource);
	if (operations.some((op) => op.operation === operation)) return operation;
	return operations[0]?.operation ?? operation;
}

function fieldType(param: ManifestParam | ManifestBodyField): INodeProperties['type'] {
	if (param.enum) return 'options';
	switch (param.type) {
		case 'boolean':
			return 'boolean';
		case 'number':
		case 'integer':
			return 'number';
		case 'array':
		case 'object':
		case 'json':
			return 'json';
		default:
			return 'string';
	}
}

function paramProperty(
	param: ManifestParam | ManifestBodyField,
	name: string,
	scope: 'path' | 'query' | 'body',
	requiredInUi: boolean,
	extra: Partial<INodeProperties> = {},
): INodeProperties {
	const type = fieldType(param);
	const description = [
		param.description ?? '',
		'default' in param && param.default !== undefined ? `Default: ${typeof param.default === 'object' ? JSON.stringify(param.default) : String(param.default)}.` : '',
	].filter(Boolean).join(' ');
	const property: INodeProperties = {
		displayName: humanize(param.name),
		name,
		type,
		default: param.default !== undefined ? (param.default as INodeProperties['default']) : type === 'boolean' ? false : type === 'number' ? 0 : type === 'json' ? '{}' : '',
		description,
		...extra,
	};
	if (type === 'options') {
		property.options = (param.enum ?? []).map((value) => ({ name: value, value }));
		property.default = (param.default as string) ?? (param.enum?.[0] ?? '');
	}
	if (requiredInUi) property.required = true;
	return property;
}

function operationDisplay(op: ManifestOperation | (typeof SPECIAL_OPERATIONS)[number]): { name: string; value: string; description?: string; action?: string } {
	return { name: op.displayName, value: op.operation, description: 'summary' in op ? op.summary : undefined, action: op.displayName };
}

function hasConversationPath(op: ManifestOperation): boolean {
	return op.pathParams.some((p) => p.name === 'conversation_id' || p.name === 'runtime_conversation_id');
}

function conversationLocatorProperty(
	name: string,
	displayName: string,
	displayOptions: INodeProperties['displayOptions'],
	required: boolean,
	description = 'Choose a conversation from the list, or specify an ID using an expression',
): INodeProperties {
	return {
		displayName,
		name,
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		required,
		displayOptions,
		description,
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				typeOptions: { searchListMethod: 'searchConversations', searchable: true },
			},
			{
				displayName: 'By ID',
				name: 'id',
				type: 'string',
				placeholder: 'e.g. 1a2b3c4d5e6f7a8b',
			},
			{
				displayName: 'By URL',
				name: 'url',
				type: 'string',
				placeholder: 'e.g. https://agent.example.com/api/conversations/1a2b3c4d5e6f7a8b',
				extractValue: { type: 'regex', regex: /conversations\/([^/?#]+)/ },
			},
		],
	};
}

function guardedFingerprintProperty(op: ManifestOperation): INodeProperties {
	return {
		displayName: 'Expected Connection Fingerprint',
		name: 'expectedConnectionFingerprint',
		type: 'string',
		default: '',
		description:
			'Optional. The connectionFingerprint returned by Run Task. When set, the operation fails if this node is pointed at a different OpenHands server or credential.',
		displayOptions: { show: { resource: [op.resource], operation: [op.operation] } },
	};
}

function genericOperationProperties(op: ManifestOperation): INodeProperties[] {
	const show = { show: { resource: [op.resource], operation: [op.operation] } };
	const properties: INodeProperties[] = [];
	for (const param of op.pathParams) {
		if (param.name === 'conversation_id' || param.name === 'runtime_conversation_id') {
			properties.push(
				conversationLocatorProperty(`path_${param.name}`, 'Conversation Name or ID', show, true),
			);
			continue;
		}
		properties.push(paramProperty(param, `path_${param.name}`, 'path', true, { displayOptions: show }));
	}
	for (const param of op.queryParams.filter((p) => p.required)) {
		properties.push(paramProperty(param, `query_${param.name}`, 'query', true, { displayOptions: show }));
	}
	const optionalQuery = op.queryParams.filter((p) => !p.required);
	if (optionalQuery.length) {
		properties.push({
			displayName: 'Additional Query Fields',
			name: 'queryParams',
			type: 'collection',
			placeholder: 'Add query field',
			default: {},
			displayOptions: show,
			options: optionalQuery.map((param) => paramProperty(param, param.name, 'query', false)),
		});
	}
	if (op.requestContentType === 'application/json' && !op.typedJson) {
		for (const field of op.bodyFields.filter((f) => f.required && !op.secretFields.includes(f.name))) {
			properties.push(
				paramProperty(field, `body_${field.name}`, 'body', true, {
					displayOptions: show,
					...(op.secretFields.includes(field.name) ? { typeOptions: { password: true } } : {}),
				}),
			);
		}
		const optionalBody = op.bodyFields.filter((f) => !f.required && !op.secretFields.includes(f.name));
		if (optionalBody.length) {
			properties.push({
				displayName: 'Additional Fields',
				name: 'bodyFields',
				type: 'collection',
				placeholder: 'Add field',
				default: {},
				displayOptions: show,
				options: optionalBody.map((field) => paramProperty(field, field.name, 'body', false)),
			});
		}
		for (const field of op.bodyFields.filter((f) => op.secretFields.includes(f.name))) {
			properties.push(
				paramProperty(field, `body_${field.name}`, 'body', field.required, {
					displayOptions: show,
					type: field.type === 'json' ? 'json' : 'string',
					typeOptions: { password: true },
				}),
			);
		}
		properties.push({
			displayName: 'Advanced JSON Body',
			name: 'bodyAdvancedJson',
			type: 'json',
			default: '{}',
			description:
				`Optional JSON object merged over the typed body fields for this operation. ` +
				`Keys must be part of the ${op.bodySchema ?? 'request'} schema. Secret values are rejected; typed fields override this document.`,
			displayOptions: show,
		});
	}
	if (op.typedJson) {
		properties.push({
			displayName: op.bodySchema ? `${humanize(op.bodySchema.replace(/-Input$/, ''))} (JSON)` : 'Request Body (JSON)',
			name: 'bodyJson',
			type: 'json',
			default: '{}',
			required: op.method !== 'DELETE',
			description: `Full JSON request body (${op.bodySchema ?? 'free form'}). This typed field may carry the server-side secrets the operation needs; it is never merged into the generic Advanced JSON field.`,
			displayOptions: show,
		});
	}
	if (op.paginate) {
		properties.push(
			{
				displayName: 'Return All',
				name: 'returnAll',
				type: 'boolean',
				default: false,
				description: 'Whether to return all results or only up to a given limit',
				displayOptions: show,
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				default: 50,
				typeOptions: { minValue: 1, maxValue: 100 },
				description: 'Max number of results to return',
				displayOptions: { show: { ...show.show, returnAll: [false] } },
			},
			{
				displayName: 'Max Pages',
				name: 'maxPages',
				type: 'number',
				default: 10,
				typeOptions: { minValue: 1, maxValue: 100 },
				description: 'Hard bound on how many cursor pages are fetched',
				displayOptions: { show: { ...show.show, returnAll: [true] } },
			},
		);
	}
	if (op.binary || op.multipart) {
		properties.push({
			displayName: op.multipart ? 'Input Binary Field' : 'Output Binary Field',
			name: 'binaryPropertyName',
			type: 'string',
			default: 'data',
			displayOptions: show,
			description: op.multipart
				? 'Name of the input field that holds the file to upload'
				: 'Name of the output field that will hold the downloaded file',
		});
	}
	if (op.binary) {
		properties.push({
			displayName: 'File Name',
			name: 'fileName',
			type: 'string',
			default: '',
			placeholder: 'From response header',
			displayOptions: show,
			description: 'Optional override for the downloaded file name',
		});
	}
	if (hasConversationPath(op)) properties.push(guardedFingerprintProperty(op));

	if (op.custom === 'respondConfirmation') return [...properties, ...guardedConfirmationProperties()];
	if (op.custom === 'answerAskUser') return [...properties, ...guardedAskUserProperties()];
	if (op.custom === 'secretsMap') return [...properties, ...secretsMapProperties()];
	if (op.custom === 'switchLlm') return [...properties, ...switchLlmProperties()];
	if (op.custom === 'startConversation') return [...properties, ...agentBuilderProperties()];
	return properties;
}

export function runTaskProperties(): INodeProperties[] {
	const show = { show: { resource: ['conversation'], operation: ['runTask'] } };
	return [
		{
			displayName: 'Task',
			name: 'task',
			type: 'string',
			typeOptions: { rows: 3 },
			default: '',
			required: true,
			displayOptions: show,
			description: 'The message sent to the agent',
		},
		conversationLocatorProperty(
			'path_conversation_id',
			'Conversation Name or ID',
			show,
			false,
			'Optional existing conversation to continue. Leave empty to create a new one with the Agent settings.',
		),
		{
			displayName: 'Wait Seconds',
			name: 'waitSeconds',
			type: 'number',
			default: 60,
			typeOptions: { minValue: 0, maxValue: 300 },
			displayOptions: show,
			description: 'How long to wait for the run to settle (hard cap 300). Expiry is not a failure: the real state is returned with waitExhausted=true.',
		},
		{
			displayName: 'Return Immediately',
			name: 'returnImmediately',
			type: 'boolean',
			default: false,
			displayOptions: show,
			description: 'Whether to return right after starting the run instead of waiting',
		},
		{
			displayName: 'Expected Connection Fingerprint',
			name: 'expectedConnectionFingerprint',
			type: 'string',
			default: '',
			displayOptions: show,
			description: 'Optional. Fail if this node is connected to a different OpenHands server or credential than the one that produced the conversation ID.',
		},
		...agentBuilderProperties().map((property) => ({
			...property,
			displayName: 'Agent (New Conversations Only)',
			displayOptions: show,
		})),
	];
}

export function guardedConfirmationProperties(): INodeProperties[] {
	const show = { show: { resource: ['interaction'], operation: ['respondToConfirmation'] } };
	return [
		{
			displayName: 'Decision',
			name: 'decision',
			type: 'options',
			default: 'approve',
			displayOptions: show,
			options: [
				{ name: 'Approve', value: 'approve' },
				{ name: 'Reject', value: 'reject' },
			],
		},
		{ displayName: 'Reason', name: 'reason', type: 'string', default: '', displayOptions: show },
		{
			displayName: 'Interaction (Action Event ID)',
			name: 'interactionId',
			type: 'string',
			default: '',
			displayOptions: show,
			description: 'Optional expected action event ID. When set, the pending interaction must match it.',
		},
		{
			displayName: 'Expected Payload Hash',
			name: 'expectedPayloadHash',
			type: 'string',
			default: '',
			displayOptions: show,
			description: 'Optional canonical hash of the pending action. Rejects stale or replayed decisions.',
		},
	];
}

export function guardedAskUserProperties(): INodeProperties[] {
	const show = { show: { resource: ['interaction'], operation: ['answerAskUser'] } };
	return [
		{
			displayName: 'Ask ID',
			name: 'askId',
			type: 'string',
			default: '',
			required: true,
			displayOptions: show,
			description: 'The pending ask ID (tool call ID of the ask_user action)',
		},
		{ displayName: 'Option Index', name: 'optionIndex', type: 'number', default: 0, displayOptions: show },
		{ displayName: 'Text', name: 'text', type: 'string', default: '', displayOptions: show },
	];
}

export function secretsMapProperties(): INodeProperties[] {
	return [
		{
			displayName: 'Secrets',
			name: 'secrets',
			type: 'fixedCollection',
			typeOptions: { multipleValues: true },
			default: {},
			displayOptions: { show: { resource: ['interaction'], operation: ['updateSecrets'] } },
			options: [
				{
					displayName: 'Secret',
					name: 'secret',
					values: [
						{ displayName: 'Name', name: 'name', type: 'string', default: '' },
						{ displayName: 'Value', name: 'value', type: 'string', typeOptions: { password: true }, default: '' },
					],
				},
			],
		},
	];
}

export function switchLlmProperties(): INodeProperties[] {
	const show = { show: { resource: ['interaction'], operation: ['switchLlm'] } };
	return [
		{ displayName: 'Model', name: 'llmModel', type: 'string', default: 'gpt-5.6', displayOptions: show, required: true },
		{
			displayName: 'Advanced LLM JSON',
			name: 'llmAdvancedJson',
			type: 'json',
			default: '{}',
			displayOptions: show,
			description: 'Less common LLM fields. api_key comes from the OpenHands LLM API credential.',
		},
	];
}

/**
 * Hidden Operation metadata for n8n's node creator, which lists actions by
 * pairing each resource with an `operation` property carrying `show.resource`.
 * The visible selector has none on purpose: the MCP type generator expands
 * every such pair into a full parameter type (700 KB for this node). Hidden
 * properties are stripped before that generation and never rendered, so this
 * restores the Actions list without the expansion.
 */
function hiddenOperationMetadata(resource: string): INodeProperties {
	const operations = operationsForResource(resource);
	return {
		displayName: 'Operation',
		name: 'operation',
		type: 'hidden',
		default: '',
		// `show` feeds the action catalog; `hide` keeps this twin out of the
		// parameter engine so it can never affect the real operation value.
		displayOptions: { show: { resource: [resource] }, hide: { resource: [resource] } },
		options: operations.map(operationDisplay),
	};
}

export function buildNodeProperties(): INodeProperties[] {
	const properties: INodeProperties[] = [
		{
			displayName: 'Resource',
			name: 'resource',
			type: 'options',
			noDataExpression: true,
			default: 'conversation',
			options: RESOURCES.map((value) => ({ name: humanize(value), value })),
		},
	];
	const operationOptions: INodePropertyOptions[] = [];
	for (const resource of RESOURCES) {
		for (const op of operationsForResource(resource)) {
			operationOptions.push({
				...operationDisplay(op),
				displayOptions: { show: { resource: [resource] } },
			});
		}
	}
	properties.push({
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		// One selector whose options are filtered per resource. Giving each
		// resource its own `operation` selector makes n8n's MCP type generator
		// treat resource/operation as discriminators and emit a full parameter
		// type per pair: with 133 operations that inflated the definition past
		// 700 KB, which the MCP could not return. Option-level displayOptions
		// keeps the same dropdown behavior without the expansion.
		default: 'runTask',
		options: operationOptions,
	});
	for (const resource of RESOURCES) {
		// n8n's node creator needs these hidden twins; see hiddenOperationMetadata.
		properties.push(hiddenOperationMetadata(resource));
	}
	for (const resource of RESOURCES) {
		for (const op of operationsForResource(resource)) {
			if ('id' in op) properties.push(...genericOperationProperties(op));
		}
	}
	properties.push(...runTaskProperties());
	properties.push(...AUTONOMY_UI);
	properties.push({
		displayName: 'Output',
		name: 'outputMode',
		type: 'options',
		default: 'raw',
		noDataExpression: true,
		options: [
			{ name: 'Raw', value: 'raw', description: 'Return the response exactly as the server sent it' },
			{ name: 'Selected Fields', value: 'selected', description: 'Return only the top-level fields you list' },
			{ name: 'Simplified', value: 'simplified', description: 'Flatten nested objects and keep a compact set of fields' },
		],
		description: 'How much of the response to return. Defaults to Raw.',
	});
	properties.push({
		displayName: 'Selected Fields',
		name: 'selectedFields',
		type: 'string',
		default: '',
		placeholder: 'e.g. id,name,status',
		displayOptions: { show: { outputMode: ['selected'] } },
		description: 'Comma-separated top-level fields to keep in each output item',
	});
	return properties;
}
