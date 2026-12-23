import { createHash } from 'node:crypto';

export interface OpenHandsServerCredentialData {
	baseUrl: string;
	apiKey: string;
	authScheme?: 'session-api-key' | 'bearer';
	versionCheck?: 'strict' | 'warn';
	timeout?: number;
	/** Optional inline-agent provider fields stored on the server credential. */
	llmBaseUrl?: string;
	llmApiKey?: string;
	llmDefaultModel?: string;
}

export interface OpenHandsLlmCredentialData {
	baseUrl?: string;
	apiKey: string;
	defaultModel?: string;
}

/** Normalize a server URL: require http(s), drop trailing slashes and surrounding whitespace. */
export function normalizeBaseUrl(input: string): string {
	const trimmed = (input ?? '').trim();
	if (!trimmed) throw new Error('OpenHands server URL is required');
	let url: URL | undefined;
	try {
		url = new URL(trimmed);
	} catch {
		url = undefined;
	}
	if (!url) throw new Error(`Invalid OpenHands server URL: ${trimmed}`);
	if (url.protocol !== 'http:' && url.protocol !== 'https:') {
		throw new Error(`OpenHands server URL must use http or https, received ${url.protocol}`);
	}
	if (url.username || url.password) {
		throw new Error('OpenHands server URL must not contain credentials; use the API key field');
	}
	url.search = '';
	url.hash = '';
	return url.toString().replace(/\/+$/, '');
}

export function sha256Hex(value: string): string {
	return createHash('sha256').update(value, 'utf8').digest('hex');
}

/**
 * Non-secret identity of one connection. It is stable for the same base URL and
 * key, differs between servers, and cannot be reversed into the key.
 */
export function connectionFingerprint(connection: { baseUrl: string; apiKey: string }): string {
	const base = normalizeBaseUrl(connection.baseUrl);
	const keyDigest = sha256Hex(connection.apiKey ?? '').slice(0, 16);
	return `oh-${sha256Hex(`${base}|${keyDigest}`).slice(0, 24)}`;
}

/** Stable canonical JSON (sorted object keys) used for payload hashes. */
export function canonicalJson(value: unknown): string {
	const sort = (v: unknown): unknown => {
		if (Array.isArray(v)) return v.map(sort);
		if (v && typeof v === 'object') {
			return Object.fromEntries(
				Object.keys(v as Record<string, unknown>)
					.sort()
					.map((k) => [k, sort((v as Record<string, unknown>)[k])]),
			);
		}
		return v;
	};
	return JSON.stringify(sort(value));
}

export function payloadHash(value: unknown): string {
	return sha256Hex(canonicalJson(value));
}
