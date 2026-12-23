import { randomBytes } from 'node:crypto';
import { sleep } from 'n8n-workflow';
import type { IDataObject, IHttpRequestOptions } from 'n8n-workflow';
import { CONTRACT_VERSION } from '../../src/generated/route-manifest';
import type { ManifestBodyField, ManifestOperation, ManifestParam } from '../../src/generated/route-manifest';
import { connectionFingerprint, normalizeBaseUrl } from './connection';
import type { OpenHandsServerCredentialData } from './connection';

export interface TransportLogger {
	warn(message: string): void;
}

export interface TransportHost {
	httpRequest(options: IHttpRequestOptions): Promise<unknown>;
	/** True when httpRequest already authenticates through the node credential helper. */
	authenticated?: boolean;
	logger?: TransportLogger;
}

export class OpenHandsApiError extends Error {
	constructor(
		message: string,
		readonly status: number | undefined,
		readonly detail?: string,
	) {
		super(message);
		this.name = 'OpenHandsApiError';
	}
}

export class VersionMismatchError extends Error {
	constructor(
		readonly expected: string,
		readonly actual: string,
	) {
		super(
			`OpenHands Agent Server version ${actual} does not match the pinned contract ${expected}. ` +
				'Use a matching server, or set "Version Check" to "Warn Only" in the credential for an explicit unsupported mode.',
		);
		this.name = 'VersionMismatchError';
	}
}

export interface RequestArgs {
	path?: Record<string, unknown>;
	query?: Record<string, unknown>;
	body?: Record<string, unknown>;
	advancedJson?: string;
	headers?: Record<string, string>;
}

const SECRET_PATTERNS: RegExp[] = [
	/sk-[A-Za-z0-9_-]{8,}/g,
	/Bearer\s+[A-Za-z0-9._~+/=-]{8,}/gi,
	/https?:\/\/[^\s"']*(?:resume|token|secret|key)[^\s"']*/gi,
];

/** Redact credentials and truncate oversized text before it reaches logs or errors. */
export function redactSecrets(text: string, secrets: string[] = [], maxLength = 800): string {
	let output = String(text ?? '');
	for (const secret of secrets) {
		if (!secret || secret.length < 4) continue;
		output = output.split(secret).join('[redacted]');
	}
	for (const pattern of SECRET_PATTERNS) output = output.replace(pattern, '[redacted]');
	output = output.replace(/\s+/g, ' ').trim();
	return output.length > maxLength ? `${output.slice(0, maxLength)}… [truncated]` : output;
}

const SENSITIVE_OUTPUT_KEY = /(^|_)(api[_-]?key|apikey|secret|token|password|authorization)$/i;

/**
 * Deep-copy a server response with known secret values replaced and
 * secret-bearing leaf keys masked. Use it before a response reaches node output.
 */
export function redactValue<T>(value: T, secrets: string[] = []): T {
	if (typeof value === 'string') {
		let output: string = value;
		for (const secret of secrets) {
			if (secret && secret.length >= 4) output = output.split(secret).join('[redacted]');
		}
		return output as unknown as T;
	}
	if (Array.isArray(value)) return value.map((entry) => redactValue(entry, secrets)) as unknown as T;
	if (value && typeof value === 'object') {
		const output: Record<string, unknown> = {};
		for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
			output[key] = SENSITIVE_OUTPUT_KEY.test(key) ? '[redacted]' : redactValue(entry, secrets);
		}
		return output as unknown as T;
	}
	return value;
}

function statusOf(error: unknown): number | undefined {
	const candidate = error as { httpCode?: number; statusCode?: number; status?: number; response?: { status?: number } };
	return candidate?.httpCode ?? candidate?.statusCode ?? candidate?.status ?? candidate?.response?.status;
}

function detailOf(error: unknown): string {
	const candidate = error as { response?: { body?: unknown }; error?: unknown; message?: string; description?: string };
	const body = candidate?.response?.body ?? candidate?.error;
	if (typeof body === 'string') return body;
	if (body !== undefined) return JSON.stringify(body);
	return candidate?.description ?? candidate?.message ?? String(error);
}

export function buildAuthHeaders(connection: OpenHandsServerCredentialData): Record<string, string> {
	const scheme = connection.authScheme ?? 'session-api-key';
	return scheme === 'bearer'
		? { Authorization: `Bearer ${connection.apiKey}` }
		: { 'X-Session-API-Key': connection.apiKey };
}

export function buildPath(template: string, values: Record<string, unknown> = {}): string {
	return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
		const value = values[name];
		if (value === undefined || value === null || value === '') {
			throw new OpenHandsApiError(`Missing required path parameter "${name}"`, undefined);
		}
		return encodeURIComponent(String(value));
	});
}

export function buildQuery(params: ManifestParam[], values: Record<string, unknown> = {}): Record<string, unknown> {
	const query: Record<string, unknown> = {};
	for (const param of params) {
		let value = values[param.name];
		if (value === undefined || value === null || value === '') continue;
		if (param.type === 'array') {
			const array = Array.isArray(value) ? value : parseJsonArray(value, param.name);
			value = param.explode === false ? array.join(',') : array;
		} else if (param.type === 'boolean' && typeof value === 'string') {
			value = value.trim().toLowerCase() === 'true';
		} else if ((param.type === 'number' || param.type === 'integer') && typeof value === 'string') {
			value = Number(value);
			if (Number.isNaN(value)) throw new OpenHandsApiError(`Query parameter "${param.name}" must be a number`, undefined);
		}
		query[param.name] = value;
	}
	return query;
}

function parseJsonText(text: string, message: string): unknown {
	let parsed: unknown;
	let parseFailure: unknown;
	try {
		parsed = JSON.parse(text);
	} catch (error) {
		parseFailure = error;
	}
	if (parseFailure) throw new OpenHandsApiError(`${message}: ${(parseFailure as Error).message}`, undefined);
	return parsed;
}

function parseJsonArray(value: unknown, name: string): unknown[] {
	if (typeof value !== 'string') return value as unknown[];
	const parsed = parseJsonText(value, `Query parameter "${name}" must be a JSON array`);
	if (!Array.isArray(parsed)) {
		throw new OpenHandsApiError(`Query parameter "${name}" must be a JSON array`, undefined);
	}
	return parsed;
}

export function coerceFieldValue(field: ManifestBodyField, value: unknown): unknown {
	if (field.type === 'json' && typeof value === 'string') {
		const trimmed = value.trim();
		if (!trimmed) return undefined;
		return parseJsonText(trimmed, `Field "${field.name}" must be valid JSON`);
	}
	if (field.type === 'number' || field.type === 'integer') {
		if (value === '' || value === undefined || value === null) return undefined;
		const num = Number(value);
		if (Number.isNaN(num)) throw new OpenHandsApiError(`Field "${field.name}" must be a number`, undefined);
		return field.type === 'integer' ? Math.trunc(num) : num;
	}
	if (field.type === 'boolean') return typeof value === 'string' ? value.trim().toLowerCase() === 'true' : !!value;
	if (value === '') return undefined;
	return value;
}

export function buildBody(
	operation: ManifestOperation,
	values: Record<string, unknown> = {},
	advancedJson?: string,
): Record<string, unknown> | undefined {
	if (!operation.requestContentType) return undefined;
	let advanced: Record<string, unknown> = {};
	if (advancedJson && advancedJson.trim()) {
		const parsed = parseJsonText(advancedJson, 'Advanced JSON body is invalid');
		if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
			throw new OpenHandsApiError('Advanced JSON body must be a JSON object', undefined);
		}
		advanced = parsed as Record<string, unknown>;
	}
	const typed: Record<string, unknown> = {};
	if (!operation.typedJson) {
		for (const field of operation.bodyFields) {
			const value = coerceFieldValue(field, values[field.name]);
			if (value !== undefined) typed[field.name] = value;
		}
	}
	// Secret fields are accepted from the typed/password fields, never from the
	// advanced JSON document.
	for (const name of operation.secretFields ?? []) delete advanced[name];
	// Typed fields always override the advanced document.
	const body = { ...advanced, ...typed };
	return Object.keys(body).length ? body : undefined;
}

export function buildMultipart(
	parts: Array<{ name: string; value?: string; filename?: string; contentType?: string; data?: Buffer }>,
): { body: Buffer; contentType: string } {
	const boundary = `----openhands${randomBytes(8).toString('hex')}`;
	const chunks: Buffer[] = [];
	for (const part of parts) {
		let header = `--${boundary}\r\nContent-Disposition: form-data; name="${part.name}"`;
		if (part.filename) header += `; filename="${part.filename.replace(/"/g, '')}"`;
		header += '\r\n';
		if (part.contentType) header += `Content-Type: ${part.contentType}\r\n`;
		header += '\r\n';
		chunks.push(Buffer.from(header, 'utf8'));
		chunks.push(part.data ?? Buffer.from(part.value ?? '', 'utf8'));
		chunks.push(Buffer.from('\r\n', 'utf8'));
	}
	chunks.push(Buffer.from(`--${boundary}--\r\n`, 'utf8'));
	return { body: Buffer.concat(chunks), contentType: `multipart/form-data; boundary=${boundary}` };
}

const VERSION_CACHE_TTL_MS = 5 * 60 * 1000;
const versionCache = new Map<string, { version: string; at: number }>();

/**
 * Check the selected server's version against the pinned contract. Cache state
 * is keyed by connection fingerprint, so one server's result never affects another.
 */
export async function ensureCompatibleVersion(
	host: TransportHost,
	connection: OpenHandsServerCredentialData,
): Promise<{ version: string; fingerprint: string; warning?: string }> {
	const baseUrl = normalizeBaseUrl(connection.baseUrl);
	const fingerprint = connectionFingerprint(connection);
	const cached = versionCache.get(fingerprint);
	let version = cached && Date.now() - cached.at < VERSION_CACHE_TTL_MS ? cached.version : undefined;
	if (!version) {
		const headers = host.authenticated
			? { Accept: 'application/json' }
			: { Accept: 'application/json', ...buildAuthHeaders(connection) };
		let info: { version?: string } | undefined;
		let requestError: unknown;
		try {
			info = (await host.httpRequest({
				url: `${baseUrl}/server_info`,
				method: 'GET',
				headers,
				json: true,
				timeout: (connection.timeout ?? 60) * 1000,
			})) as { version?: string };
		} catch (error) {
			requestError = error;
		}
		if (requestError) {
			throw new OpenHandsApiError(
				`Could not read /server_info from ${baseUrl}: ${redactSecrets(detailOf(requestError), [connection.apiKey])}`,
				statusOf(requestError),
			);
		}
		version = String(info?.version ?? 'unknown');
		versionCache.set(fingerprint, { version, at: Date.now() });
	}
	if (version !== CONTRACT_VERSION) {
		if ((connection.versionCheck ?? 'strict') === 'strict') {
			throw new VersionMismatchError(CONTRACT_VERSION, version);
		}
		const warning = `OpenHands server ${baseUrl} reports ${version}, pinned contract is ${CONTRACT_VERSION}; continuing because the credential uses warn-only mode.`;
		host.logger?.warn(warning);
		return { version, fingerprint, warning };
	}
	return { version, fingerprint };
}

export interface TransportOptions {
	timeoutSeconds?: number;
	retryDelaysMs?: number[];
	maxResponseBodyBytes?: number;
	/** Extra secret values (for example an LLM key) to redact from errors. */
	secrets?: string[];
}

export class OpenHandsTransport {
	readonly fingerprint: string;

	constructor(
		private readonly host: TransportHost,
		private readonly connection: OpenHandsServerCredentialData,
		private readonly options: TransportOptions = {},
	) {
		this.fingerprint = connectionFingerprint(connection);
	}

	private baseUrl(): string {
		return normalizeBaseUrl(this.connection.baseUrl);
	}

	private async withRetry<T>(operation: ManifestOperation, run: () => Promise<T>): Promise<T> {
		const delays = this.options.retryDelaysMs ?? [1000, 3000];
		const attempts = operation.safeRetry ? delays.length + 1 : 1;
		let lastError: unknown;
		for (let attempt = 0; attempt < attempts; attempt++) {
			try {
				return await run();
			} catch (error) {
				lastError = error;
				const status = statusOf(error);
				const retryable = status === undefined || status === 429 || status >= 500;
				if (attempt + 1 >= attempts || !retryable) break;
				await sleep(delays[attempt]);
			}
		}
		throw lastError;
	}

	private secrets(): string[] {
		return [this.connection.apiKey, ...(this.options.secrets ?? [])].filter((secret): secret is string => Boolean(secret));
	}

	private authHeaders(extra: Record<string, string>): Record<string, string> {
		return this.host.authenticated
			? { ...extra }
			: { ...buildAuthHeaders(this.connection), ...extra };
	}

	private wrapError(error: unknown): OpenHandsApiError {
		if (error instanceof OpenHandsApiError) return error;
		const status = statusOf(error);
		const detail = redactSecrets(detailOf(error), this.secrets());
		return new OpenHandsApiError(
			`OpenHands request failed${status ? ` (HTTP ${status})` : ''}: ${detail}`,
			status,
			detail,
		);
	}

	async requestJson<T = IDataObject>(operation: ManifestOperation, args: RequestArgs = {}): Promise<T> {
		const url = `${this.baseUrl()}${buildPath(operation.path, args.path)}`;
		const qs = buildQuery(operation.queryParams, args.query) as IDataObject;
		const headers: Record<string, string> = this.authHeaders({
			Accept: 'application/json',
			...args.headers,
		});
		const body = buildBody(operation, args.body, args.advancedJson);
		const requestOptions: IHttpRequestOptions = {
			url,
			method: operation.method as IHttpRequestOptions['method'],
			headers,
			qs,
			json: true,
			timeout: (this.options.timeoutSeconds ?? this.connection.timeout ?? 60) * 1000,
		};
		if (body !== undefined) requestOptions.body = body;
		try {
			return await this.withRetry(operation, () => this.host.httpRequest(requestOptions) as Promise<T>);
		} catch (error) {
			throw this.wrapError(error);
		}
	}

	async requestText(operation: ManifestOperation, args: RequestArgs = {}): Promise<string> {
		const url = `${this.baseUrl()}${buildPath(operation.path, args.path)}`;
		const qs = buildQuery(operation.queryParams, args.query) as IDataObject;
		const headers: Record<string, string> = this.authHeaders({ Accept: 'text/plain', ...args.headers });
		const body = buildBody(operation, args.body, args.advancedJson);
		const requestOptions: IHttpRequestOptions = {
			url,
			method: operation.method as IHttpRequestOptions['method'],
			headers,
			qs,
			encoding: 'text',
			timeout: (this.options.timeoutSeconds ?? this.connection.timeout ?? 60) * 1000,
		};
		if (body !== undefined) {
			requestOptions.body = body;
			requestOptions.json = true;
		}
		try {
			return await this.withRetry(operation, () => this.host.httpRequest(requestOptions) as Promise<string>);
		} catch (error) {
			throw this.wrapError(error);
		}
	}

	async requestBinary(
		operation: ManifestOperation,
		args: RequestArgs = {},
	): Promise<{ data: Buffer; mimeType: string; fileName?: string }> {
		const url = `${this.baseUrl()}${buildPath(operation.path, args.path)}`;
		const qs = buildQuery(operation.queryParams, args.query) as IDataObject;
		const headers: Record<string, string> = this.authHeaders({ Accept: '*/*', ...args.headers });
		const requestOptions: IHttpRequestOptions = {
			url,
			method: operation.method as IHttpRequestOptions['method'],
			headers,
			qs,
			encoding: 'arraybuffer',
			returnFullResponse: true,
			timeout: (this.options.timeoutSeconds ?? this.connection.timeout ?? 120) * 1000,
			maxResponseBodyBytes: this.options.maxResponseBodyBytes,
		};
		try {
			const response = (await this.withRetry(operation, () => this.host.httpRequest(requestOptions))) as {
				body: Buffer | ArrayBuffer;
				headers?: Record<string, string>;
			};
			const headersOut = response.headers ?? {};
			const contentDisposition = headersOut['content-disposition'] ?? headersOut['Content-Disposition'] ?? '';
			const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(contentDisposition);
			return {
				data: Buffer.isBuffer(response.body) ? response.body : Buffer.from(response.body),
				mimeType: headersOut['content-type'] ?? headersOut['Content-Type'] ?? 'application/octet-stream',
				fileName: match ? decodeURIComponent(match[1]) : undefined,
			};
		} catch (error) {
			throw this.wrapError(error);
		}
	}

	async uploadMultipart(
		operation: ManifestOperation,
		args: RequestArgs & { file: { data: Buffer; filename: string; contentType?: string; fieldName?: string } },
	): Promise<unknown> {
		const url = `${this.baseUrl()}${buildPath(operation.path, args.path)}`;
		const qs = buildQuery(operation.queryParams, args.query) as IDataObject;
		const parts: Array<{ name: string; value?: string; filename?: string; contentType?: string; data?: Buffer }> = [];
		const fileField = operation.bodyFields.find((f) => f.type === 'binary')?.name ?? args.file.fieldName ?? 'file';
		for (const field of operation.bodyFields) {
			if (field.type === 'binary') continue;
			const value = coerceFieldValue(field, args.body?.[field.name]);
			if (value !== undefined) parts.push({ name: field.name, value: typeof value === 'string' ? value : JSON.stringify(value) });
		}
		if (args.advancedJson?.trim()) {
			const extra = JSON.parse(args.advancedJson);
			for (const [name, value] of Object.entries(extra)) {
				if (name === fileField) continue;
				parts.push({ name, value: typeof value === 'string' ? value : JSON.stringify(value) });
			}
		}
		parts.push({
			name: fileField,
			filename: args.file.filename,
			contentType: args.file.contentType ?? 'application/octet-stream',
			data: args.file.data,
		});
		const { body, contentType } = buildMultipart(parts);
		const requestOptions: IHttpRequestOptions = {
			url,
			method: operation.method as IHttpRequestOptions['method'],
			headers: this.authHeaders({ 'Content-Type': contentType, Accept: 'application/json' }),
			qs,
			body,
			timeout: (this.options.timeoutSeconds ?? this.connection.timeout ?? 120) * 1000,
		};
		try {
			return await this.withRetry(operation, () => this.host.httpRequest(requestOptions));
		} catch (error) {
			throw this.wrapError(error);
		}
	}
}

/** Read a response header value from a full response, case-insensitively. */
export function headerValue(headers: Record<string, string> | undefined, name: string): string | undefined {
	if (!headers) return undefined;
	const key = Object.keys(headers).find((k) => k.toLowerCase() === name.toLowerCase());
	return key ? headers[key] : undefined;
}
