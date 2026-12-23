import type { IDataObject, INodeExecutionData } from 'n8n-workflow';

export type OutputMode = 'raw' | 'simplified' | 'selected';

/**
 * Read a conversation id that may come from a resourceLocator value
 * (`{ mode, value }`) or a legacy plain string. Keeps older workflows working.
 */
export function asConversationId(value: unknown): string {
	if (value && typeof value === 'object' && 'value' in (value as Record<string, unknown>)) {
		return String((value as { value?: unknown }).value ?? '').trim();
	}
	return String(value ?? '').trim();
}

const SIMPLIFIED_FIELD_CAP = 10;

function isPlainObject(value: unknown): value is Record<string, unknown> {
	return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Flatten one level of nested objects into dotted keys and cap the result so a
 * Simplified item stays compact. Arrays and primitives are kept as-is.
 */
export function simplifyJson(json: IDataObject): IDataObject {
	const flattened: IDataObject = {};
	for (const [key, value] of Object.entries(json)) {
		if (isPlainObject(value)) {
			for (const [innerKey, innerValue] of Object.entries(value)) {
				flattened[`${key}.${innerKey}`] = innerValue as IDataObject[string];
			}
		} else {
			flattened[key] = value as IDataObject[string];
		}
	}
	if (Object.keys(flattened).length <= SIMPLIFIED_FIELD_CAP) return flattened;
	return Object.fromEntries(Object.entries(flattened).slice(0, SIMPLIFIED_FIELD_CAP)) as IDataObject;
}

/** Keep only the requested top-level fields; missing fields are omitted. */
export function selectFields(json: IDataObject, fields: string[]): IDataObject {
	const selected: IDataObject = {};
	for (const field of fields) {
		const key = field.trim();
		if (key && key in json) selected[key] = json[key] as IDataObject[string];
	}
	return selected;
}

export interface OutputOptions {
	outputMode?: OutputMode;
	selectedFields?: string;
}

/**
 * Apply the configured output mode to a single item. Binary items and the raw
 * mode pass through untouched, so default behavior is unchanged.
 */
export function applyOutputMode(item: INodeExecutionData, options: OutputOptions): INodeExecutionData {
	if (item.binary || !item.json) return item;
	switch (options.outputMode) {
		case 'simplified':
			return { ...item, json: simplifyJson(item.json) };
		case 'selected': {
			const fields = String(options.selectedFields ?? '')
				.split(',')
				.map((field) => field.trim())
				.filter(Boolean);
			if (!fields.length) return item;
			return { ...item, json: selectFields(item.json, fields) };
		}
		default:
			return item;
	}
}

/** Convert an empty DELETE response into `{ deleted: true }` for a clear result. */
export function markDeleted(item: INodeExecutionData, method: string | undefined): INodeExecutionData {
	if (method !== 'DELETE') return item;
	const json = item.json ?? {};
	const definedKeys = Object.keys(json).filter((key) => json[key] !== undefined);
	if (definedKeys.length === 0) return { ...item, json: { deleted: true } };
	return item;
}
