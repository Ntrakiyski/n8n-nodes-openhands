import type { IDataObject, IExecuteFunctions, INodeExecutionData } from 'n8n-workflow';
import type { ManifestOperation } from '../../src/generated/route-manifest';
import { parseAdvancedJson } from './agentConfig';
import { findOperation } from './properties';
import { assertFingerprint, executeCustom, executeSpecial } from './special';
import { asConversationId } from './output';
import { OpenHandsTransport } from './transport';
import type { RequestArgs } from './transport';

function asText(value: unknown): string {
	if (value === undefined || value === null) return '';
	if (typeof value === 'string') return value;
	return JSON.stringify(value);
}

function collectArgs(ctx: IExecuteFunctions, op: ManifestOperation, itemIndex: number, secrets: string[]): RequestArgs {
	const args: RequestArgs = { path: {}, query: {}, body: {} };
	for (const param of op.pathParams) {
		const raw = ctx.getNodeParameter(`path_${param.name}`, itemIndex);
		args.path![param.name] =
			param.name === 'conversation_id' || param.name === 'runtime_conversation_id'
				? asConversationId(raw)
				: raw;
	}
	const queryCollection = ctx.getNodeParameter('queryParams', itemIndex, {}) as Record<string, unknown>;
	for (const param of op.queryParams) {
		const value = param.required
			? ctx.getNodeParameter(`query_${param.name}`, itemIndex, param.default ?? '')
			: queryCollection[param.name];
		if (value !== undefined) args.query![param.name] = value;
	}
	if (op.requestContentType === 'application/json') {
		if (op.typedJson) {
			args.advancedJson = asText(ctx.getNodeParameter('bodyJson', itemIndex, '{}'));
		} else {
			const bodyCollection = ctx.getNodeParameter('bodyFields', itemIndex, {}) as Record<string, unknown>;
			for (const field of op.bodyFields) {
				if (op.secretFields.includes(field.name)) {
					args.body![field.name] = ctx.getNodeParameter(`body_${field.name}`, itemIndex, '');
				} else if (field.required) {
					args.body![field.name] = ctx.getNodeParameter(`body_${field.name}`, itemIndex);
				} else if (bodyCollection[field.name] !== undefined) {
					args.body![field.name] = bodyCollection[field.name];
				}
			}
			const advanced = asText(ctx.getNodeParameter('bodyAdvancedJson', itemIndex, '{}'));
			parseAdvancedJson(advanced, {
				allowedKeys: op.bodyFields.map((field) => field.name),
				secrets,
				context: `the ${op.displayName} request body`,
			});
			args.advancedJson = advanced;
		}
	}
	return args;
}

function shapeResult(result: unknown): INodeExecutionData[] {
	if (Array.isArray(result)) {
		if (result.length && result.every((entry) => entry && typeof entry === 'object' && !Array.isArray(entry))) {
			return result.map((entry) => ({ json: entry as IDataObject }));
		}
		return [{ json: { result } as IDataObject }];
	}
	if (result && typeof result === 'object') return [{ json: result as IDataObject }];
	return [{ json: { result } as IDataObject }];
}

async function executeGeneric(
	ctx: IExecuteFunctions,
	transport: OpenHandsTransport,
	op: ManifestOperation,
	itemIndex: number,
	secrets: string[],
): Promise<INodeExecutionData[]> {
	if (op.pathParams.some((p) => p.name === 'conversation_id' || p.name === 'runtime_conversation_id')) {
		assertFingerprint(ctx, transport, itemIndex);
	}
	const args = collectArgs(ctx, op, itemIndex, secrets);
	if (op.binary) {
		const file = await transport.requestBinary(op, args);
		const binaryPropertyName = String(ctx.getNodeParameter('binaryPropertyName', itemIndex, 'data'));
		const fileName = String(ctx.getNodeParameter('fileName', itemIndex, '') || file.fileName || 'download.bin');
		const binary = await ctx.helpers.prepareBinaryData(file.data, fileName, file.mimeType);
		return [
			{
				json: { fileName, mimeType: file.mimeType, fileSize: file.data.length } as IDataObject,
				binary: { [binaryPropertyName]: binary },
			},
		];
	}
	if (op.multipart) {
		const binaryPropertyName = String(ctx.getNodeParameter('binaryPropertyName', itemIndex, 'data'));
		const metadata = ctx.helpers.assertBinaryData(itemIndex, binaryPropertyName);
		const buffer = await ctx.helpers.getBinaryDataBuffer(itemIndex, binaryPropertyName);
		const result = await transport.uploadMultipart(op, {
			...args,
			file: {
				data: buffer,
				filename: metadata.fileName ?? 'upload.bin',
				contentType: metadata.mimeType,
			},
		});
		return shapeResult(result);
	}
	if (op.paginate) {
		const returnAll = Boolean(ctx.getNodeParameter('returnAll', itemIndex, false));
		const limit = Number(ctx.getNodeParameter('limit', itemIndex, 50));
		const maxPages = Math.min(Math.max(Number(ctx.getNodeParameter('maxPages', itemIndex, 10)), 1), 100);
		const output: INodeExecutionData[] = [];
		let pageId: string | undefined;
		for (let page = 0; page < maxPages; page++) {
			const response = (await transport.requestJson(op, {
				...args,
				query: { ...args.query, ...(pageId ? { page_id: pageId } : {}) },
			})) as { items?: unknown[]; next_page_id?: string | null };
			const items = response?.items ?? [];
			for (const entry of items) {
				if (!returnAll && output.length >= limit) break;
				output.push({ json: (entry && typeof entry === 'object' ? entry : { result: entry }) as IDataObject });
			}
			pageId = response?.next_page_id ?? undefined;
			if (!pageId || (!returnAll && output.length >= limit)) break;
		}
		return output;
	}
	return shapeResult(await transport.requestJson(op, args));
}

export async function executeOperation(
	ctx: IExecuteFunctions,
	transport: OpenHandsTransport,
	resource: string,
	operation: string,
	itemIndex: number,
	secrets: string[],
): Promise<INodeExecutionData[]> {
	const special = await executeSpecial(ctx, transport, resource, operation, itemIndex);
	if (special) return special;
	const op = findOperation(resource, operation);
	if (!op || !('id' in op)) {
		throw new Error(`Unknown operation ${resource}.${operation}`);
	}
	const custom = await executeCustom(ctx, transport, op, itemIndex);
	if (custom) return custom;
	return executeGeneric(ctx, transport, op, itemIndex, secrets);
}
