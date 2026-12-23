import type { ManifestOperation } from '../../src/generated/route-manifest';
import type { OpenHandsLlmCredentialData } from './connection';

export interface AdvancedJsonOptions {
	/** Top-level keys allowed in the document. Undefined allows any key. */
	allowedKeys?: string[];
	/** Extra top-level keys rejected even when they exist in the schema. */
	forbiddenTopLevel?: string[];
	/** Secret values that must never appear in the document. */
	secrets?: string[];
	context: string;
}

const SECRET_KEY_PATTERN = /(^|_)(api[_-]?key|apikey|secret|token|password|authorization|credential|session[_-]?api[_-]?key)($|_)/i;

/** Reject secret-bearing keys (deep) and known secret values inside an advanced JSON document. */
export function assertNoSecretKeys(value: unknown, secrets: string[] = [], path = '$'): void {
	if (Array.isArray(value)) {
		value.forEach((entry, index) => assertNoSecretKeys(entry, secrets, `${path}[${index}]`));
		return;
	}
	if (value && typeof value === 'object') {
		for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
			if (SECRET_KEY_PATTERN.test(key)) {
				throw new Error(
					`Advanced JSON may not contain secret-bearing key "${key}" at ${path}. ` +
						'Use the typed credential or password fields instead.',
				);
			}
			assertNoSecretKeys(entry, secrets, `${path}.${key}`);
		}
		return;
	}
	if (typeof value === 'string') {
		for (const secret of secrets) {
			if (secret && secret.length >= 4 && value.includes(secret)) {
				throw new Error(`Advanced JSON at ${path} contains a credential value. Remove it and select the credential instead.`);
			}
		}
	}
}

function parseJsonText(text: string, message: string): unknown {
	let parsed: unknown;
	let parseFailure: unknown;
	try {
		parsed = JSON.parse(text);
	} catch (error) {
		parseFailure = error;
	}
	if (parseFailure) throw new Error(`${message}: ${(parseFailure as Error).message}`);
	return parsed;
}

export function parseAdvancedJson(
	text: string | undefined,
	options: AdvancedJsonOptions,
): Record<string, unknown> | undefined {
	if (!text || !text.trim()) return undefined;
	const parsed = parseJsonText(text, 'Advanced JSON is invalid');
	if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
		throw new Error('Advanced JSON must be a JSON object');
	}
	const doc = parsed as Record<string, unknown>;
	if (options.allowedKeys) {
		const unknown = Object.keys(doc).filter((key) => !options.allowedKeys!.includes(key));
		if (unknown.length) {
			throw new Error(
				`Advanced JSON has keys that are not part of ${options.context}: ${unknown.join(', ')}. ` +
					`Allowed keys: ${options.allowedKeys.join(', ')}`,
			);
		}
	}
	for (const key of options.forbiddenTopLevel ?? []) {
		if (key in doc) throw new Error(`Advanced JSON may not set "${key}" for ${options.context}; use the typed field instead.`);
	}
	assertNoSecretKeys(doc, options.secrets ?? []);
	return doc;
}

/** Deep merge where the typed (second) document wins over the advanced (first) one. */
export function mergeWithTyped(
	advanced: Record<string, unknown> | undefined,
	typed: Record<string, unknown>,
): Record<string, unknown> {
	const merge = (base: unknown, override: unknown): unknown => {
		if (
			base && override &&
			typeof base === 'object' && typeof override === 'object' &&
			!Array.isArray(base) && !Array.isArray(override)
		) {
			const result: Record<string, unknown> = { ...(base as Record<string, unknown>) };
			for (const [key, value] of Object.entries(override as Record<string, unknown>)) {
				result[key] = merge(result[key], value);
			}
			return result;
		}
		return override === undefined ? base : override;
	};
	return merge(advanced ?? {}, typed) as Record<string, unknown>;
}

export interface AgentBuilderValues {
	agentSource?: 'profile' | 'inline';
	agentProfileId?: string;
	llmModel?: string;
	llmAdvancedJson?: string;
	tools?: string[];
	toolSpecs?: Array<{ name: string; params?: Record<string, unknown> }>;
	systemPrompt?: string;
	agentExtraJson?: string;
	mcpConfigJson?: string;
	skillsJson?: string;
	workspaceDir?: string;
	confirmationPolicy?: 'always' | 'never' | 'risky';
	riskyThreshold?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
	confirmUnknown?: boolean;
	maxBudgetPerRun?: number;
	maxIterations?: number;
	tagsJson?: string;
	titleLlmProfile?: string;
	advancedJson?: string;
}

export interface AgentBuilderResult {
	agent?: Record<string, unknown>;
	agent_profile_id?: string;
	confirmation_policy: Record<string, unknown>;
	workspace: { working_dir: string };
	extras: Record<string, unknown>;
	warnings: string[];
}

export function buildConfirmationPolicy(
	kind: AgentBuilderValues['confirmationPolicy'],
	threshold: AgentBuilderValues['riskyThreshold'] = 'HIGH',
	confirmUnknown = true,
): Record<string, unknown> {
	switch (kind ?? 'always') {
		case 'never':
			return { kind: 'NeverConfirm' };
		case 'risky':
			return { kind: 'ConfirmRisky', threshold, confirm_unknown: confirmUnknown };
		case 'always':
		default:
			return { kind: 'AlwaysConfirm' };
	}
}

/**
 * Build the conversation start payload from typed fields plus optional advanced
 * JSON. Typed fields always override the advanced document.
 */
export function buildStartPayload(
	values: AgentBuilderValues,
	llmCredential: OpenHandsLlmCredentialData | undefined,
	operation?: ManifestOperation,
): AgentBuilderResult {
	const warnings: string[] = [];
	const workspaceDir = (values.workspaceDir ?? '').trim();
	if (!workspaceDir) throw new Error('Workspace Directory is required');
	const advanced = parseAdvancedJson(values.advancedJson, {
		allowedKeys: operation?.bodyFields.map((f) => f.name),
		forbiddenTopLevel: ['workspace', 'confirmation_policy', 'secrets', 'secrets_encrypted', 'initial_message'],
		secrets: [llmCredential?.apiKey ?? ''],
		context: 'the conversation start request',
	});

	const policy = buildConfirmationPolicy(values.confirmationPolicy, values.riskyThreshold, values.confirmUnknown);
	const typed: Record<string, unknown> = {
		workspace: { working_dir: workspaceDir },
		confirmation_policy: policy,
	};
	if (values.maxBudgetPerRun !== undefined) typed.max_budget_per_run = values.maxBudgetPerRun;
	if (values.maxIterations !== undefined) typed.max_iterations = values.maxIterations;
	if (values.titleLlmProfile) typed.title_llm_profile = values.titleLlmProfile;
	if (values.tagsJson?.trim()) {
		typed.tags = parseJsonText(values.tagsJson, 'Tags must be valid JSON');
	}

	let agent: Record<string, unknown> | undefined;
	if ((values.agentSource ?? 'inline') === 'profile') {
		if (!values.agentProfileId) throw new Error('Agent Profile is required when Agent Source is "Profile"');
		typed.agent_profile_id = values.agentProfileId;
	} else {
		const llm: Record<string, unknown> = {
			model: values.llmModel || llmCredential?.defaultModel || 'gpt-5.6',
		};
		if (llmCredential?.apiKey) llm.api_key = llmCredential.apiKey;
		if (llmCredential?.baseUrl) llm.base_url = llmCredential.baseUrl;
		if (values.llmAdvancedJson?.trim()) {
			const llmExtra = parseAdvancedJson(values.llmAdvancedJson, {
				allowedKeys: undefined,
				forbiddenTopLevel: ['api_key', 'base_url'],
				secrets: [llmCredential?.apiKey ?? ''],
				context: 'the LLM configuration',
			});
			Object.assign(llm, llmExtra);
		}
		agent = { llm };
		const toolSpecs = values.toolSpecs?.length
			? values.toolSpecs
			: (values.tools ?? []).map((name) => ({ name, params: {} }));
		const usableTools = toolSpecs.filter((spec) => spec.name);
		if (usableTools.length) {
			agent.tools = usableTools.map((spec) => ({ name: spec.name, params: spec.params ?? {} }));
		}
		if (values.systemPrompt?.trim()) agent.system_prompt = values.systemPrompt;
		if (values.mcpConfigJson?.trim()) {
			agent.mcp_config = parseJsonText(values.mcpConfigJson, 'MCP Config must be valid JSON');
		}
		if (values.skillsJson?.trim()) {
			const skills = parseJsonText(values.skillsJson, 'Skills must be a JSON array');
			if (!Array.isArray(skills)) throw new Error('Skills must be a JSON array');
			agent.agent_context = { skills };
		}
		if (values.agentExtraJson?.trim()) {
			const extra = parseAdvancedJson(values.agentExtraJson, {
				allowedKeys: undefined,
				forbiddenTopLevel: ['llm'],
				secrets: [llmCredential?.apiKey ?? ''],
				context: 'the agent configuration',
			});
			agent = mergeWithTyped(extra, agent);
		}
		typed.agent = agent;
	}

	const merged = mergeWithTyped(advanced, typed);
	return {
		agent,
		agent_profile_id: typed.agent_profile_id as string | undefined,
		confirmation_policy: merged.confirmation_policy as Record<string, unknown>,
		workspace: merged.workspace as { working_dir: string },
		extras: merged,
		warnings,
	};
}

/** Text content part for SendMessageRequest. */
export function textContent(text: string): Array<Record<string, unknown>> {
	return [{ type: 'text', text }];
}
