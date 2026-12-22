// GENERATED FILE - do not edit. Run `npm run generate`.
// Source: openapi/openapi-1.73.1.json (sha256 08c8720906c9ed6c9669e64a0d0d04012dcf01c6707d044cd42acddeb182f482)
// Curated in scripts/operations.config.mjs.

export interface ManifestParam {
	name: string;
	in: 'path' | 'query' | 'header';
	required: boolean;
	type: 'string' | 'number' | 'integer' | 'boolean' | 'array' | 'object';
	enum?: string[];
	default?: unknown;
	description?: string;
	explode?: boolean;
}

export interface ManifestBodyField {
	name: string;
	required: boolean;
	type: 'string' | 'number' | 'integer' | 'boolean' | 'json' | 'binary';
	enum?: string[];
	default?: unknown;
	description?: string;
}

export interface ManifestOperation {
	id: string;
	resource: string;
	operation: string;
	displayName: string;
	summary: string;
	method: string;
	path: string;
	pathParams: ManifestParam[];
	queryParams: ManifestParam[];
	headerParams: ManifestParam[];
	bodySchema: string | null;
	bodyFields: ManifestBodyField[];
	requestContentType: string | null;
	responseContentType: string;
	safeRetry: boolean;
	binary: boolean;
	multipart: boolean;
	paginate: boolean;
	custom: string | null;
	typedJson: boolean;
	secretFields: string[];
}

export const CONTRACT_VERSION = "1.73.1";
export const CONTRACT_SHA256 = "08c8720906c9ed6c9669e64a0d0d04012dcf01c6707d044cd42acddeb182f482";

export const ROUTE_MANIFEST: ManifestOperation[] = [
	{
		"id": "get_init_status_api_init_get",
		"resource": "server",
		"operation": "getInitStatus",
		"displayName": "Get Init Status",
		"summary": "Get Init Status",
		"method": "GET",
		"path": "/api/init",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "initialize_server_api_init_post",
		"resource": "server",
		"operation": "initialize",
		"displayName": "Initialize Server",
		"summary": "Initialize Server",
		"method": "POST",
		"path": "/api/init",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "InitRequest",
		"bodyFields": [
			{
				"name": "allow_cors_origins",
				"required": false,
				"type": "json",
				"description": "CORS origins to add to the existing localhost allowlist."
			},
			{
				"name": "auth_public_keys",
				"required": false,
				"type": "json",
				"description": "Public keys that verify signed bearer tokens (JWTs) on the initialized server, each with its own required issuer and audience. They replace the keys the dormant server booted with, which only bootstrap the init call: a pool can share one key and an audience such as ``dormant``, while the keys delive"
			},
			{
				"name": "bash_events_dir",
				"required": false,
				"type": "string",
				"description": "Directory where bash events are persisted. Typically located inside the mounted user workspace."
			},
			{
				"name": "conversation_worktree_root",
				"required": false,
				"type": "string",
				"description": "Root directory for conversation git worktrees. Override this to point at the mounted user workspace."
			},
			{
				"name": "conversations_path",
				"required": false,
				"type": "string",
				"description": "Directory where conversations are persisted. Override this to point at the mounted user workspace."
			},
			{
				"name": "env",
				"required": false,
				"type": "json",
				"description": "Process environment variables to set before conversation services start. Useful for credentials consumed by tools (e.g. GITHUB_TOKEN). These are applied with ``os.environ.update``; existing values are overwritten."
			},
			{
				"name": "max_concurrent_runs",
				"required": false,
				"type": "integer",
				"description": "Override the conversation-step concurrency limit."
			},
			{
				"name": "previous_secret_keys",
				"required": false,
				"type": "json",
				"description": "Earlier values of secret_key (or of the first session_api_key it falls back to), used only to decrypt values saved under them; they are re-encrypted under the current key when next saved."
			},
			{
				"name": "secret_key",
				"required": false,
				"type": "string",
				"description": "Symmetric secret used to encrypt persisted secrets. Required when ``session_api_key_hashes`` is provided. Otherwise, if not provided, falls back to the first session_api_key (matching the default Config behavior)."
			},
			{
				"name": "session_api_key_hashes",
				"required": false,
				"type": "json",
				"description": "SHA-256 digests of per-user session API keys, each written ``sha256:<64 hex characters>``, so the server can verify a key without holding it. Accepted wherever ``session_api_keys`` is. Supplying this or ``session_api_keys`` replaces both lists the server booted with. A digest is never used as an enc"
			},
			{
				"name": "session_api_keys",
				"required": false,
				"type": "json",
				"description": "Per-user session API keys. If provided, all subsequent /api/* requests must authenticate with one of these keys via the X-Session-API-Key header. Supplying this or ``session_api_key_hashes`` replaces both lists the server booted with."
			},
			{
				"name": "telemetry",
				"required": false,
				"type": "json",
				"description": "Product-analytics policy for this pod. Without this, a warm-pool pod keeps whatever mode it booted with (normally 'disabled'), so a deployment that expects telemetry must supply it here."
			},
			{
				"name": "web_url",
				"required": false,
				"type": "string",
				"description": "External URL where this server is reachable, used for root-path calculation. Only honored when not already set in dormant config."
			},
			{
				"name": "webhooks",
				"required": false,
				"type": "json",
				"description": "Per-user webhooks (e.g. for streaming events back)."
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "list_models_api_llm_models_get",
		"resource": "server",
		"operation": "listModels",
		"displayName": "List Models",
		"summary": "List Models",
		"method": "GET",
		"path": "/api/llm/models",
		"pathParams": [],
		"queryParams": [
			{
				"name": "provider",
				"in": "query",
				"required": false,
				"type": "string",
				"description": "Filter models by provider (e.g., 'openai', 'anthropic')"
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "list_verified_models_api_llm_models_verified_get",
		"resource": "server",
		"operation": "listVerifiedModels",
		"displayName": "List Verified Models",
		"summary": "List Verified Models",
		"method": "GET",
		"path": "/api/llm/models/verified",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "list_providers_api_llm_providers_get",
		"resource": "server",
		"operation": "listProviders",
		"displayName": "List Providers",
		"summary": "List Providers",
		"method": "GET",
		"path": "/api/llm/providers",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "list_available_tools_api_tools__get",
		"resource": "server",
		"operation": "listTools",
		"displayName": "List Available Tools",
		"summary": "List Available Tools",
		"method": "GET",
		"path": "/api/tools/",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "get_tool_catalog_api_tools_catalog_get",
		"resource": "server",
		"operation": "getToolCatalog",
		"displayName": "Get Tool Catalog",
		"summary": "Get Tool Catalog",
		"method": "GET",
		"path": "/api/tools/catalog",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "get_hooks_api_hooks_post",
		"resource": "server",
		"operation": "getHooks",
		"displayName": "Get Hooks",
		"summary": "Get Hooks",
		"method": "POST",
		"path": "/api/hooks",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "HooksRequest",
		"bodyFields": [
			{
				"name": "load_project_hooks",
				"required": false,
				"type": "boolean",
				"default": true,
				"description": "Load project hooks from {project_dir}/.openhands/hooks.json"
			},
			{
				"name": "load_user_hooks",
				"required": false,
				"type": "boolean",
				"default": true,
				"description": "Load user hooks from ~/.openhands/hooks.json"
			},
			{
				"name": "project_dir",
				"required": false,
				"type": "string",
				"description": "Workspace directory path for project hooks"
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "get_sub_agents_api_sub_agents_post",
		"resource": "server",
		"operation": "getSubAgents",
		"displayName": "Get Sub Agents",
		"summary": "Get Sub Agents",
		"method": "POST",
		"path": "/api/sub-agents",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "SubAgentsRequest",
		"bodyFields": [
			{
				"name": "load_builtin",
				"required": false,
				"type": "boolean",
				"default": true,
				"description": "Load SDK built-in agents (general-purpose, code-explorer, ...)"
			},
			{
				"name": "load_project",
				"required": false,
				"type": "boolean",
				"default": true,
				"description": "Load project agents from the workspace"
			},
			{
				"name": "load_user",
				"required": false,
				"type": "boolean",
				"default": true,
				"description": "Load user agents from ~/.agents/agents and ~/.openhands/agents"
			},
			{
				"name": "project_dir",
				"required": false,
				"type": "string",
				"description": "Workspace directory path for project agents"
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "start_conversation_api_conversations_post",
		"resource": "conversation",
		"operation": "startConversation",
		"displayName": "Start Conversation",
		"summary": "Start Conversation",
		"method": "POST",
		"path": "/api/conversations",
		"pathParams": [],
		"queryParams": [
			{
				"name": "include_skills",
				"in": "query",
				"required": false,
				"type": "boolean",
				"default": false
			}
		],
		"headerParams": [],
		"bodySchema": "StartConversationRequest",
		"bodyFields": [
			{
				"name": "agent",
				"required": false,
				"type": "json"
			},
			{
				"name": "agent_definitions",
				"required": false,
				"type": "json",
				"description": "Agent definitions from the client's registry. These are registered on the server so that task tools can see user-registered subagents."
			},
			{
				"name": "agent_launch_additions",
				"required": false,
				"type": "json",
				"description": "Deployment context applied after agent or Agent Profile resolution. The stored Agent Profile is not modified."
			},
			{
				"name": "agent_profile_id",
				"required": false,
				"type": "string",
				"description": "Stored Agent Profile to launch. The server resolves it with its own stores. Mutually exclusive with the other agent sources."
			},
			{
				"name": "agent_settings",
				"required": false,
				"type": "json",
				"description": "Reference-free agent settings, validated with the AgentSettingsBase `agent_kind` discriminator. The server builds the agent from them at launch. Ignored when `agent` is set."
			},
			{
				"name": "autotitle",
				"required": false,
				"type": "boolean",
				"default": true,
				"description": "If true, automatically generate a title for the conversation from the first user message. Precedence: title_llm_profile (if set and loads) → agent.llm → message truncation."
			},
			{
				"name": "client_tools",
				"required": false,
				"type": "json",
				"description": "Tools defined by the client via JSON spec. These tools have no server-side executor — when the agent calls them, an ActionEvent is emitted over the WebSocket and the client handles execution. The SDK returns an acknowledgment observation immediately."
			},
			{
				"name": "confirmation_policy",
				"required": false,
				"type": "json"
			},
			{
				"name": "container",
				"required": false,
				"type": "json",
				"description": "Resources for the conversation's container (Docker runtime)."
			},
			{
				"name": "conversation_id",
				"required": false,
				"type": "string",
				"description": "Optional conversation ID. If not provided, a random UUID will be generated."
			},
			{
				"name": "conversation_runtime",
				"required": false,
				"type": "string",
				"enum": [
					"local",
					"docker"
				],
				"description": "Runtime that executes this conversation. Unset uses the server's configured `conversation_runtime`; another value is only accepted when the server lists it in `available_conversation_runtimes`."
			},
			{
				"name": "hook_config",
				"required": false,
				"type": "json",
				"description": "Optional hook configuration for this conversation. Hooks are shell scripts that run at key lifecycle events (PreToolUse, PostToolUse, UserPromptSubmit, Stop, etc.). If both hook_config and plugins are provided, they are merged with explicit hooks running before plugin hooks."
			},
			{
				"name": "initial_message",
				"required": false,
				"type": "json",
				"description": "Initial message to pass to the LLM"
			},
			{
				"name": "max_budget_per_run",
				"required": false,
				"type": "number",
				"description": "Hard cost ceiling in USD, checked against the conversation's accumulated LLM cost across all of its LLMs after each agent step, so a step may overshoot it. Despite the name, accumulated cost does not reset between runs. When reached, the run stops with a `MaxBudgetReached` error. `None` disables the"
			},
			{
				"name": "max_iterations",
				"required": false,
				"type": "integer",
				"default": 500,
				"description": "If set, the max number of iterations the agent will run before stopping. This is useful to prevent infinite loops."
			},
			{
				"name": "observability_metadata",
				"required": false,
				"type": "json",
				"description": "Trace-level metadata to attach to observability backends. Values must be scalars or homogeneous scalar lists supported by OpenTelemetry."
			},
			{
				"name": "observability_parent_span_context",
				"required": false,
				"type": "string",
				"description": "Serialized parent span context used to attach this conversation to an upstream automation or integration trace."
			},
			{
				"name": "observability_span_name",
				"required": false,
				"type": "string",
				"default": "conversation",
				"description": "Optional named child span to emit under the conversation root. Use stable, low-cardinality names because observability backends may use span names for grouping or signal routing."
			},
			{
				"name": "observability_tags",
				"required": false,
				"type": "json",
				"description": "Tags to attach to the conversation root observability span."
			},
			{
				"name": "parent_conversation_id",
				"required": false,
				"type": "string",
				"description": "Optional ID of an existing conversation that owns this one. The parent must already exist and share this conversation's workspace."
			},
			{
				"name": "plugins",
				"required": false,
				"type": "json",
				"description": "List of plugins to load for this conversation. Plugins are loaded and their skills/MCP config are merged into the agent. Hooks are extracted and stored for runtime execution."
			},
			{
				"name": "prompt",
				"required": false,
				"type": "string",
				"description": "Optional prompt that replaces the default title-generation user message. Use {conversation_content} to place the first user message and {max_length} to place the title length limit. If the conversation placeholder is omitted, the message is appended automatically. Empty or unset values use the defau"
			},
			{
				"name": "secrets",
				"required": false,
				"type": "json",
				"description": "Secrets available in the conversation"
			},
			{
				"name": "secrets_encrypted",
				"required": false,
				"type": "boolean",
				"default": false,
				"description": "If true, indicates that secret values in the agent configuration are cipher-encrypted and should be decrypted by the server before use. This enables secure round-tripping of settings through untrusted clients (e.g., frontend) that received encrypted values via the X-Expose-Secrets header. Flow: clie"
			},
			{
				"name": "security_analyzer",
				"required": false,
				"type": "json",
				"description": "Optional security analyzer to evaluate action risks."
			},
			{
				"name": "stuck_detection",
				"required": false,
				"type": "boolean",
				"default": true,
				"description": "If true, the conversation will use stuck detection to prevent infinite loops."
			},
			{
				"name": "tags",
				"required": false,
				"type": "json",
				"description": "Key-value tags for the conversation. Keys must be lowercase alphanumeric. Values are arbitrary strings up to 256 characters."
			},
			{
				"name": "title_llm_profile",
				"required": false,
				"type": "string",
				"description": "Optional LLM profile name for title generation. If set, the LLM is loaded from LLMProfileStore (~/.openhands/profiles/) and used for LLM-based title generation. This enables using a fast/cheap model for titles regardless of the agent's main model. If not set (or profile loading fails), title generat"
			},
			{
				"name": "tool_module_qualnames",
				"required": false,
				"type": "json",
				"description": "Mapping of tool names to their module qualnames from the client's registry. These modules will be dynamically imported on the server to register the tools for this conversation."
			},
			{
				"name": "user_id",
				"required": false,
				"type": "string",
				"description": "Optional user ID supplied by the hosting deployment, used to correlate this conversation with the identity that deployment already established. When set it is passed to Laminar.set_trace_user_id() so traces can be queried by user, and — where a host has enabled product analytics — it is reused verba"
			},
			{
				"name": "workspace",
				"required": true,
				"type": "json",
				"description": "Local workspace implementation that operates on the host filesystem."
			},
			{
				"name": "worktree",
				"required": false,
				"type": "boolean",
				"default": false,
				"description": "If true and the workspace is already inside a git repository, create a dedicated git worktree for this conversation under the server's conversation worktree root (by default `/tmp/conversation-worktrees/<conversation_id>/<project_name>`)."
			},
			{
				"name": "worktree_options",
				"required": false,
				"type": "json",
				"description": "How the worktree is created (`worktree=True`); unset: defaults."
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": "startConversation",
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "batch_get_conversations_api_conversations_get",
		"resource": "conversation",
		"operation": "batchGetConversations",
		"displayName": "Batch Get Conversations",
		"summary": "Batch Get Conversations",
		"method": "GET",
		"path": "/api/conversations",
		"pathParams": [],
		"queryParams": [
			{
				"name": "ids",
				"in": "query",
				"required": true,
				"type": "array",
				"explode": true
			},
			{
				"name": "include_skills",
				"in": "query",
				"required": false,
				"type": "boolean",
				"default": false
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "count_conversations_api_conversations_count_get",
		"resource": "conversation",
		"operation": "countConversations",
		"displayName": "Count Conversations",
		"summary": "Count Conversations",
		"method": "GET",
		"path": "/api/conversations/count",
		"pathParams": [],
		"queryParams": [
			{
				"name": "status",
				"in": "query",
				"required": false,
				"type": "string",
				"enum": [
					"idle",
					"running",
					"paused",
					"waiting_for_confirmation",
					"finished",
					"error",
					"stuck",
					"deleting"
				]
			},
			{
				"name": "archived",
				"in": "query",
				"required": false,
				"type": "boolean",
				"default": false
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "search_conversations_api_conversations_search_get",
		"resource": "conversation",
		"operation": "searchConversations",
		"displayName": "Search Conversations",
		"summary": "Search Conversations",
		"method": "GET",
		"path": "/api/conversations/search",
		"pathParams": [],
		"queryParams": [
			{
				"name": "page_id",
				"in": "query",
				"required": false,
				"type": "string"
			},
			{
				"name": "limit",
				"in": "query",
				"required": false,
				"type": "integer",
				"default": 100
			},
			{
				"name": "status",
				"in": "query",
				"required": false,
				"type": "string",
				"enum": [
					"idle",
					"running",
					"paused",
					"waiting_for_confirmation",
					"finished",
					"error",
					"stuck",
					"deleting"
				]
			},
			{
				"name": "sort_order",
				"in": "query",
				"required": false,
				"type": "string",
				"enum": [
					"CREATED_AT",
					"UPDATED_AT",
					"CREATED_AT_DESC",
					"UPDATED_AT_DESC"
				]
			},
			{
				"name": "archived",
				"in": "query",
				"required": false,
				"type": "boolean",
				"default": false
			},
			{
				"name": "include_skills",
				"in": "query",
				"required": false,
				"type": "boolean",
				"default": false
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": true,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "unload_conversations_api_conversations_unload_post",
		"resource": "conversation",
		"operation": "unloadConversations",
		"displayName": "Unload Conversations",
		"summary": "Unload Conversations",
		"method": "POST",
		"path": "/api/conversations/unload",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "UnloadConversationsRequest",
		"bodyFields": [
			{
				"name": "timeout_seconds",
				"required": false,
				"type": "number",
				"default": 10,
				"description": "Deadline, from the request, for trajectory journals to upload. Closing conversations always finishes first."
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "get_conversation_api_conversations__conversation_id__get",
		"resource": "conversation",
		"operation": "getConversation",
		"displayName": "Get Conversation",
		"summary": "Get Conversation",
		"method": "GET",
		"path": "/api/conversations/{conversation_id}",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [
			{
				"name": "include_skills",
				"in": "query",
				"required": false,
				"type": "boolean",
				"default": false
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "update_conversation_api_conversations__conversation_id__patch",
		"resource": "conversation",
		"operation": "updateConversation",
		"displayName": "Update Conversation",
		"summary": "Update Conversation",
		"method": "PATCH",
		"path": "/api/conversations/{conversation_id}",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "UpdateConversationRequest",
		"bodyFields": [
			{
				"name": "max_budget_per_run",
				"required": false,
				"type": "number",
				"description": "New hard cost ceiling in USD. Applies to the running conversation from its next step. Omit to leave unchanged; send `null` to remove the limit."
			},
			{
				"name": "tags",
				"required": false,
				"type": "json",
				"description": "Key-value tags to set on the conversation. Keys must be lowercase alphanumeric. Values are arbitrary strings up to 256 characters. Replaces all existing tags when provided."
			},
			{
				"name": "title",
				"required": false,
				"type": "string",
				"description": "New conversation title"
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "delete_conversation_api_conversations__conversation_id__delete",
		"resource": "conversation",
		"operation": "deleteConversation",
		"displayName": "Delete Conversation",
		"summary": "Delete Conversation",
		"method": "DELETE",
		"path": "/api/conversations/{conversation_id}",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "get_conversation_agent_final_response_api_conversations__conversation_id__agent_final_response_get",
		"resource": "conversation",
		"operation": "getAgentFinalResponse",
		"displayName": "Get Conversation Agent Final Response",
		"summary": "Get Conversation Agent Final Response",
		"method": "GET",
		"path": "/api/conversations/{conversation_id}/agent_final_response",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "archive_conversation_api_conversations__conversation_id__archive_post",
		"resource": "conversation",
		"operation": "archiveConversation",
		"displayName": "Archive Conversation",
		"summary": "Archive Conversation",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/archive",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "unarchive_conversation_api_conversations__conversation_id__unarchive_post",
		"resource": "conversation",
		"operation": "unarchiveConversation",
		"displayName": "Unarchive Conversation",
		"summary": "Unarchive Conversation",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/unarchive",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "fork_conversation_api_conversations__conversation_id__fork_post",
		"resource": "conversation",
		"operation": "forkConversation",
		"displayName": "Fork Conversation",
		"summary": "Fork Conversation",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/fork",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [
			{
				"name": "include_skills",
				"in": "query",
				"required": false,
				"type": "boolean",
				"default": false
			}
		],
		"headerParams": [],
		"bodySchema": "ForkConversationRequest",
		"bodyFields": [
			{
				"name": "from_event_id",
				"required": false,
				"type": "string",
				"description": "If set, fork only the branch up to and including this event and set the fork's HEAD there. If null (default), copy the whole conversation."
			},
			{
				"name": "id",
				"required": false,
				"type": "string",
				"description": "ID for the forked conversation (auto-generated if null)"
			},
			{
				"name": "reset_metrics",
				"required": false,
				"type": "boolean",
				"default": true,
				"description": "If true, cost/token stats start fresh on the fork. If false, metrics are copied from the source."
			},
			{
				"name": "tags",
				"required": false,
				"type": "json",
				"description": "Optional tags for the forked conversation. Keys must be lowercase alphanumeric."
			},
			{
				"name": "title",
				"required": false,
				"type": "string",
				"description": "Optional title for the forked conversation"
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "navigate_conversation_api_conversations__conversation_id__navigate_post",
		"resource": "conversation",
		"operation": "navigateConversation",
		"displayName": "Navigate Conversation",
		"summary": "Navigate Conversation",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/navigate",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [
			{
				"name": "include_skills",
				"in": "query",
				"required": false,
				"type": "boolean",
				"default": false
			}
		],
		"headerParams": [],
		"bodySchema": "NavigateConversationRequest",
		"bodyFields": [
			{
				"name": "event_id",
				"required": false,
				"type": "string",
				"description": "Event to make the new HEAD, re-rooting the active branch the agent runs on. All branches stay on disk; this creates no new conversation. ``None`` selects the empty tree."
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "condense_conversation_api_conversations__conversation_id__condense_post",
		"resource": "conversation",
		"operation": "condenseConversation",
		"displayName": "Condense Conversation",
		"summary": "Condense Conversation",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/condense",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "ask_agent_api_conversations__conversation_id__ask_agent_post",
		"resource": "conversation",
		"operation": "askAgent",
		"displayName": "Ask Agent",
		"summary": "Ask Agent",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/ask_agent",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "AskAgentRequest",
		"bodyFields": [
			{
				"name": "question",
				"required": true,
				"type": "string",
				"description": "The question to ask the agent"
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "start_child_conversation_api_conversations__conversation_id__children_post",
		"resource": "conversation",
		"operation": "startChildConversation",
		"displayName": "Start Child Conversation",
		"summary": "Start Child Conversation",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/children",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "StartChildConversationRequest",
		"bodyFields": [
			{
				"name": "isolation",
				"required": false,
				"type": "string",
				"enum": [
					"worktree",
					"shared"
				],
				"default": "worktree",
				"description": "Workspace isolation for the child. 'worktree' runs it in a git worktree carved from the parent's workspace when that workspace is a git repository with a usable base commit; otherwise it shares the parent's directory. 'shared' always uses the parent's directory. Backends that manage workspaces thems"
			},
			{
				"name": "task",
				"required": true,
				"type": "string",
				"description": "Self-contained brief delivered to the child as its first user message."
			},
			{
				"name": "title",
				"required": false,
				"type": "string",
				"description": "Optional title for the child conversation."
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "start_goal_in_conversation_api_conversations__conversation_id__goal_post",
		"resource": "conversation",
		"operation": "startGoal",
		"displayName": "Start Goal In Conversation",
		"summary": "Start Goal In Conversation",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/goal",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "StartGoalRequest",
		"bodyFields": [
			{
				"name": "max_iterations",
				"required": false,
				"type": "integer",
				"default": 10,
				"description": "Maximum audit rounds before giving up."
			},
			{
				"name": "objective",
				"required": true,
				"type": "string",
				"description": "The goal objective to pursue and audit."
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "resume_goal_in_conversation_api_conversations__conversation_id__goal_resume_post",
		"resource": "conversation",
		"operation": "resumeGoal",
		"displayName": "Resume Goal In Conversation",
		"summary": "Resume Goal In Conversation",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/goal/resume",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "stop_goal_in_conversation_api_conversations__conversation_id__goal_stop_post",
		"resource": "conversation",
		"operation": "stopGoal",
		"displayName": "Stop Goal In Conversation",
		"summary": "Stop Goal In Conversation",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/goal/stop",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "send_message_api_conversations__conversation_id__events_post",
		"resource": "conversation",
		"operation": "sendMessage",
		"displayName": "Send Message",
		"summary": "Send Message",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/events",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "SendMessageRequest",
		"bodyFields": [
			{
				"name": "content",
				"required": false,
				"type": "json"
			},
			{
				"name": "role",
				"required": false,
				"type": "string",
				"enum": [
					"user",
					"system",
					"assistant",
					"tool"
				],
				"default": "user"
			},
			{
				"name": "run",
				"required": false,
				"type": "boolean",
				"default": false,
				"description": "Whether the agent loop should automatically run if not running"
			},
			{
				"name": "sender_conversation_id",
				"required": false,
				"type": "string",
				"description": "The conversation sending this message, when an agent rather than the user sends it. The saved message records it as its `sender` (`conversation:<id hex>`) and opens with a line telling the receiving agent which conversation sent it, that the user did not, and that it approves nothing on the user's b"
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "run_conversation_api_conversations__conversation_id__run_post",
		"resource": "conversation",
		"operation": "runConversation",
		"displayName": "Run Conversation",
		"summary": "Run Conversation",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/run",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "pause_conversation_api_conversations__conversation_id__pause_post",
		"resource": "conversation",
		"operation": "pauseConversation",
		"displayName": "Pause Conversation",
		"summary": "Pause Conversation",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/pause",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "interrupt_conversation_api_conversations__conversation_id__interrupt_post",
		"resource": "conversation",
		"operation": "interruptConversation",
		"displayName": "Interrupt Conversation",
		"summary": "Interrupt Conversation",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/interrupt",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "get_local_conversation_runtime_api_conversations__conversation_id__runtime_get",
		"resource": "conversation",
		"operation": "getRuntime",
		"displayName": "Get Local Conversation Runtime",
		"summary": "Get Local Conversation Runtime",
		"method": "GET",
		"path": "/api/conversations/{conversation_id}/runtime",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "reprovision_local_conversation_runtime_api_conversations__conversation_id__runtime_reprovision_post",
		"resource": "conversation",
		"operation": "reprovisionRuntime",
		"displayName": "Reprovision Local Conversation Runtime",
		"summary": "Reprovision Local Conversation Runtime",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/runtime/reprovision",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "get_conversation_model_router_api_conversations__conversation_id__model_router_get",
		"resource": "conversation",
		"operation": "getModelRouter",
		"displayName": "Get Conversation Model Router",
		"summary": "Get Conversation Model Router",
		"method": "GET",
		"path": "/api/conversations/{conversation_id}/model_router",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "update_conversation_model_router_api_conversations__conversation_id__model_router_patch",
		"resource": "conversation",
		"operation": "updateModelRouter",
		"displayName": "Update Conversation Model Router",
		"summary": "Update Conversation Model Router",
		"method": "PATCH",
		"path": "/api/conversations/{conversation_id}/model_router",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "ModelRouterUpdateRequest",
		"bodyFields": [
			{
				"name": "selection",
				"required": true,
				"type": "json"
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "add_conversation_model_router_route_api_conversations__conversation_id__model_router_routes_post",
		"resource": "conversation",
		"operation": "addModelRouterRoute",
		"displayName": "Add Conversation Model Router Route",
		"summary": "Add Conversation Model Router Route",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/model_router/routes",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "AddModelRouterRouteRequest",
		"bodyFields": [
			{
				"name": "base_route_name",
				"required": false,
				"type": "string",
				"default": "default",
				"description": "Route name assigned to the conversation's current LLM when it must be wrapped in a model router."
			},
			{
				"name": "profile_name",
				"required": true,
				"type": "string",
				"description": "Saved LLM profile to install as a route."
			},
			{
				"name": "route_name",
				"required": false,
				"type": "string",
				"description": "Optional route name to add to the model router. Defaults to profile_name."
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "add_conversation_mcp_servers_api_conversations__conversation_id__mcp_post",
		"resource": "conversation",
		"operation": "addMcpServers",
		"displayName": "Add Conversation Mcp Servers",
		"summary": "Add Conversation Mcp Servers",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/mcp",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "AddMCPServersRequest",
		"bodyFields": [
			{
				"name": "mcp_servers",
				"required": false,
				"type": "json",
				"description": "MCP servers to add to this conversation by server name."
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": true,
		"secretFields": []
	},
	{
		"id": "set_conversation_confirmation_policy_api_conversations__conversation_id__confirmation_policy_post",
		"resource": "interaction",
		"operation": "setConfirmationPolicy",
		"displayName": "Set Conversation Confirmation Policy",
		"summary": "Set Conversation Confirmation Policy",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/confirmation_policy",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "SetConfirmationPolicyRequest",
		"bodyFields": [
			{
				"name": "policy",
				"required": true,
				"type": "json"
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "respond_to_confirmation_api_conversations__conversation_id__events_respond_to_confirmation_post",
		"resource": "interaction",
		"operation": "respondToConfirmation",
		"displayName": "Respond To Confirmation",
		"summary": "Respond To Confirmation",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/events/respond_to_confirmation",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "ConfirmationResponseRequest",
		"bodyFields": [
			{
				"name": "accept",
				"required": true,
				"type": "boolean"
			},
			{
				"name": "reason",
				"required": false,
				"type": "string",
				"default": "User rejected the action."
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": "respondConfirmation",
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "answer_ask_user_api_conversations__conversation_id__ask_user_answer_post",
		"resource": "interaction",
		"operation": "answerAskUser",
		"displayName": "Answer Ask User",
		"summary": "Answer Ask User",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/ask_user/answer",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "AskUserAnswerRequest",
		"bodyFields": [
			{
				"name": "ask_id",
				"required": true,
				"type": "string",
				"description": "Id of the agent's `ask_user` call (its ActionEvent) answered."
			},
			{
				"name": "option_index",
				"required": false,
				"type": "integer",
				"description": "The option picked, counted from 0."
			},
			{
				"name": "text",
				"required": false,
				"type": "string",
				"description": "The user's own words, instead of an option or with one."
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": "answerAskUser",
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "update_conversation_secrets_api_conversations__conversation_id__secrets_post",
		"resource": "interaction",
		"operation": "updateSecrets",
		"displayName": "Update Conversation Secrets",
		"summary": "Update Conversation Secrets",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/secrets",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "UpdateSecretsRequest",
		"bodyFields": [
			{
				"name": "secrets",
				"required": true,
				"type": "json",
				"description": "Dictionary mapping secret keys to values"
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": "secretsMap",
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "set_conversation_security_analyzer_api_conversations__conversation_id__security_analyzer_post",
		"resource": "interaction",
		"operation": "setSecurityAnalyzer",
		"displayName": "Set Conversation Security Analyzer",
		"summary": "Set Conversation Security Analyzer",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/security_analyzer",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "SetSecurityAnalyzerRequest",
		"bodyFields": [
			{
				"name": "security_analyzer",
				"required": true,
				"type": "json",
				"description": "The security analyzer to set"
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "switch_conversation_llm_api_conversations__conversation_id__switch_llm_post",
		"resource": "interaction",
		"operation": "switchLlm",
		"displayName": "Switch Conversation Llm",
		"summary": "Switch Conversation Llm",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/switch_llm",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "Body_switch_conversation_llm_api_conversations__conversation_id__switch_llm_post",
		"bodyFields": [
			{
				"name": "llm",
				"required": true,
				"type": "json",
				"description": "Language model interface for OpenHands agents."
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": "switchLlm",
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "switch_conversation_profile_api_conversations__conversation_id__switch_profile_post",
		"resource": "interaction",
		"operation": "switchProfile",
		"displayName": "Switch Conversation Profile",
		"summary": "Switch Conversation Profile",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/switch_profile",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "Body_switch_conversation_profile_api_conversations__conversation_id__switch_profile_post",
		"bodyFields": [
			{
				"name": "profile_name",
				"required": true,
				"type": "string"
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "switch_conversation_reasoning_effort_api_conversations__conversation_id__switch_reasoning_effort_post",
		"resource": "interaction",
		"operation": "switchReasoningEffort",
		"displayName": "Switch Conversation Reasoning Effort",
		"summary": "Switch Conversation Reasoning Effort",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/switch_reasoning_effort",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "Body_switch_conversation_reasoning_effort_api_conversations__conversation_id__switch_reasoning_effort_post",
		"bodyFields": [
			{
				"name": "effort",
				"required": false,
				"type": "string"
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "search_conversation_events_api_conversations__conversation_id__events_search_get",
		"resource": "events",
		"operation": "searchEvents",
		"displayName": "Search Conversation Events",
		"summary": "Search Conversation Events",
		"method": "GET",
		"path": "/api/conversations/{conversation_id}/events/search",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [
			{
				"name": "page_id",
				"in": "query",
				"required": false,
				"type": "string"
			},
			{
				"name": "limit",
				"in": "query",
				"required": false,
				"type": "integer",
				"default": 100
			},
			{
				"name": "kind",
				"in": "query",
				"required": false,
				"type": "string"
			},
			{
				"name": "source",
				"in": "query",
				"required": false,
				"type": "string"
			},
			{
				"name": "body",
				"in": "query",
				"required": false,
				"type": "string"
			},
			{
				"name": "sort_order",
				"in": "query",
				"required": false,
				"type": "string",
				"enum": [
					"TIMESTAMP",
					"TIMESTAMP_DESC"
				]
			},
			{
				"name": "timestamp__gte",
				"in": "query",
				"required": false,
				"type": "string"
			},
			{
				"name": "timestamp__lt",
				"in": "query",
				"required": false,
				"type": "string"
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "batch_get_conversation_events_via_post_api_conversations__conversation_id__events_batch_post",
		"resource": "events",
		"operation": "batchGetEvents",
		"displayName": "Batch Get Conversation Events Via Post",
		"summary": "Batch Get Conversation Events Via Post",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/events/batch",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "count_conversation_events_api_conversations__conversation_id__events_count_get",
		"resource": "events",
		"operation": "countEvents",
		"displayName": "Count Conversation Events",
		"summary": "Count Conversation Events",
		"method": "GET",
		"path": "/api/conversations/{conversation_id}/events/count",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [
			{
				"name": "kind",
				"in": "query",
				"required": false,
				"type": "string"
			},
			{
				"name": "source",
				"in": "query",
				"required": false,
				"type": "string"
			},
			{
				"name": "body",
				"in": "query",
				"required": false,
				"type": "string"
			},
			{
				"name": "timestamp__gte",
				"in": "query",
				"required": false,
				"type": "string"
			},
			{
				"name": "timestamp__lt",
				"in": "query",
				"required": false,
				"type": "string"
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "get_conversation_event_api_conversations__conversation_id__events__event_id__get",
		"resource": "events",
		"operation": "getEvent",
		"displayName": "Get Conversation Event",
		"summary": "Get Conversation Event",
		"method": "GET",
		"path": "/api/conversations/{conversation_id}/events/{event_id}",
		"pathParams": [
			{
				"name": "event_id",
				"in": "path",
				"required": true,
				"type": "string"
			},
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "batch_get_conversation_events_api_conversations__conversation_id__events_get",
		"resource": "events",
		"operation": "getEventsByIds",
		"displayName": "Batch Get Conversation Events",
		"summary": "Batch Get Conversation Events",
		"method": "GET",
		"path": "/api/conversations/{conversation_id}/events",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "react_to_message_api_conversations__conversation_id__reactions_post",
		"resource": "events",
		"operation": "reactToMessage",
		"displayName": "React To Message",
		"summary": "React To Message",
		"method": "POST",
		"path": "/api/conversations/{conversation_id}/reactions",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "ReactionRequest",
		"bodyFields": [
			{
				"name": "emoji",
				"required": true,
				"type": "string",
				"enum": [
					"eyes",
					"+1",
					"white_check_mark",
					"tada",
					"thinking_face",
					"heart"
				],
				"description": "The emoji, as a shortcode."
			},
			{
				"name": "removed",
				"required": false,
				"type": "boolean",
				"default": false,
				"description": "True to remove the reaction."
			},
			{
				"name": "target_event_id",
				"required": false,
				"type": "string",
				"description": "The message to react to; the agent's latest when left out."
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "execute_bash_command_api_bash_execute_bash_command_post",
		"resource": "workspace",
		"operation": "executeCommand",
		"displayName": "Execute Bash Command",
		"summary": "Execute Bash Command",
		"method": "POST",
		"path": "/api/bash/execute_bash_command",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "ExecuteBashRequest",
		"bodyFields": [
			{
				"name": "command",
				"required": true,
				"type": "string",
				"description": "The bash command to execute"
			},
			{
				"name": "cwd",
				"required": false,
				"type": "string",
				"description": "The current working directory"
			},
			{
				"name": "timeout",
				"required": false,
				"type": "integer",
				"default": 300,
				"description": "The max number of seconds a command may be permitted to run."
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "start_bash_command_api_bash_start_bash_command_post",
		"resource": "workspace",
		"operation": "startCommand",
		"displayName": "Start Bash Command",
		"summary": "Start Bash Command",
		"method": "POST",
		"path": "/api/bash/start_bash_command",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "ExecuteBashRequest",
		"bodyFields": [
			{
				"name": "command",
				"required": true,
				"type": "string",
				"description": "The bash command to execute"
			},
			{
				"name": "cwd",
				"required": false,
				"type": "string",
				"description": "The current working directory"
			},
			{
				"name": "timeout",
				"required": false,
				"type": "integer",
				"default": 300,
				"description": "The max number of seconds a command may be permitted to run."
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "stop_bash_command_api_bash_bash_commands__command_id__stop_post",
		"resource": "workspace",
		"operation": "stopCommand",
		"displayName": "Stop Bash Command",
		"summary": "Stop Bash Command",
		"method": "POST",
		"path": "/api/bash/bash_commands/{command_id}/stop",
		"pathParams": [
			{
				"name": "command_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "search_bash_events_api_bash_bash_events_search_get",
		"resource": "workspace",
		"operation": "searchBashEvents",
		"displayName": "Search Bash Events",
		"summary": "Search Bash Events",
		"method": "GET",
		"path": "/api/bash/bash_events/search",
		"pathParams": [],
		"queryParams": [
			{
				"name": "kind__eq",
				"in": "query",
				"required": false,
				"type": "string",
				"enum": [
					"BashCommand",
					"BashOutput"
				]
			},
			{
				"name": "command_id__eq",
				"in": "query",
				"required": false,
				"type": "string"
			},
			{
				"name": "timestamp__gte",
				"in": "query",
				"required": false,
				"type": "string"
			},
			{
				"name": "timestamp__lt",
				"in": "query",
				"required": false,
				"type": "string"
			},
			{
				"name": "order__gt",
				"in": "query",
				"required": false,
				"type": "integer",
				"description": "Only returns BashOutput events with order > this value. Useful for polling to fetch only new events since the last poll."
			},
			{
				"name": "sort_order",
				"in": "query",
				"required": false,
				"type": "string",
				"enum": [
					"TIMESTAMP",
					"TIMESTAMP_DESC"
				]
			},
			{
				"name": "page_id",
				"in": "query",
				"required": false,
				"type": "string"
			},
			{
				"name": "limit",
				"in": "query",
				"required": false,
				"type": "integer",
				"default": 100
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "get_bash_event_api_bash_bash_events__event_id__get",
		"resource": "workspace",
		"operation": "getBashEvent",
		"displayName": "Get Bash Event",
		"summary": "Get Bash Event",
		"method": "GET",
		"path": "/api/bash/bash_events/{event_id}",
		"pathParams": [
			{
				"name": "event_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "batch_get_bash_events_api_bash_bash_events__get",
		"resource": "workspace",
		"operation": "batchGetBashEvents",
		"displayName": "Batch Get Bash Events",
		"summary": "Batch Get Bash Events",
		"method": "GET",
		"path": "/api/bash/bash_events/",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "clear_all_bash_events_api_bash_bash_events_delete",
		"resource": "workspace",
		"operation": "clearBashEvents",
		"displayName": "Clear All Bash Events",
		"summary": "Clear All Bash Events",
		"method": "DELETE",
		"path": "/api/bash/bash_events",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "execute_bash_command_api_conversations__runtime_conversation_id__bash_execute_bash_command_post",
		"resource": "workspace",
		"operation": "executeCommandRuntime",
		"displayName": "Execute Bash Command",
		"summary": "Execute Bash Command",
		"method": "POST",
		"path": "/api/conversations/{runtime_conversation_id}/bash/execute_bash_command",
		"pathParams": [
			{
				"name": "runtime_conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "ExecuteBashRequest",
		"bodyFields": [
			{
				"name": "command",
				"required": true,
				"type": "string",
				"description": "The bash command to execute"
			},
			{
				"name": "cwd",
				"required": false,
				"type": "string",
				"description": "The current working directory"
			},
			{
				"name": "timeout",
				"required": false,
				"type": "integer",
				"default": 300,
				"description": "The max number of seconds a command may be permitted to run."
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "start_bash_command_api_conversations__runtime_conversation_id__bash_start_bash_command_post",
		"resource": "workspace",
		"operation": "startCommandRuntime",
		"displayName": "Start Bash Command",
		"summary": "Start Bash Command",
		"method": "POST",
		"path": "/api/conversations/{runtime_conversation_id}/bash/start_bash_command",
		"pathParams": [
			{
				"name": "runtime_conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "ExecuteBashRequest",
		"bodyFields": [
			{
				"name": "command",
				"required": true,
				"type": "string",
				"description": "The bash command to execute"
			},
			{
				"name": "cwd",
				"required": false,
				"type": "string",
				"description": "The current working directory"
			},
			{
				"name": "timeout",
				"required": false,
				"type": "integer",
				"default": 300,
				"description": "The max number of seconds a command may be permitted to run."
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "stop_bash_command_api_conversations__runtime_conversation_id__bash_bash_commands__command_id__stop_post",
		"resource": "workspace",
		"operation": "stopCommandRuntime",
		"displayName": "Stop Bash Command",
		"summary": "Stop Bash Command",
		"method": "POST",
		"path": "/api/conversations/{runtime_conversation_id}/bash/bash_commands/{command_id}/stop",
		"pathParams": [
			{
				"name": "command_id",
				"in": "path",
				"required": true,
				"type": "string"
			},
			{
				"name": "runtime_conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "search_bash_events_api_conversations__runtime_conversation_id__bash_bash_events_search_get",
		"resource": "workspace",
		"operation": "searchBashEventsRuntime",
		"displayName": "Search Bash Events",
		"summary": "Search Bash Events",
		"method": "GET",
		"path": "/api/conversations/{runtime_conversation_id}/bash/bash_events/search",
		"pathParams": [
			{
				"name": "runtime_conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [
			{
				"name": "kind__eq",
				"in": "query",
				"required": false,
				"type": "string",
				"enum": [
					"BashCommand",
					"BashOutput"
				]
			},
			{
				"name": "command_id__eq",
				"in": "query",
				"required": false,
				"type": "string"
			},
			{
				"name": "timestamp__gte",
				"in": "query",
				"required": false,
				"type": "string"
			},
			{
				"name": "timestamp__lt",
				"in": "query",
				"required": false,
				"type": "string"
			},
			{
				"name": "order__gt",
				"in": "query",
				"required": false,
				"type": "integer",
				"description": "Only returns BashOutput events with order > this value. Useful for polling to fetch only new events since the last poll."
			},
			{
				"name": "sort_order",
				"in": "query",
				"required": false,
				"type": "string",
				"enum": [
					"TIMESTAMP",
					"TIMESTAMP_DESC"
				]
			},
			{
				"name": "page_id",
				"in": "query",
				"required": false,
				"type": "string"
			},
			{
				"name": "limit",
				"in": "query",
				"required": false,
				"type": "integer",
				"default": 100
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "get_bash_event_api_conversations__runtime_conversation_id__bash_bash_events__event_id__get",
		"resource": "workspace",
		"operation": "getBashEventRuntime",
		"displayName": "Get Bash Event",
		"summary": "Get Bash Event",
		"method": "GET",
		"path": "/api/conversations/{runtime_conversation_id}/bash/bash_events/{event_id}",
		"pathParams": [
			{
				"name": "event_id",
				"in": "path",
				"required": true,
				"type": "string"
			},
			{
				"name": "runtime_conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "batch_get_bash_events_api_conversations__runtime_conversation_id__bash_bash_events__get",
		"resource": "workspace",
		"operation": "batchGetBashEventsRuntime",
		"displayName": "Batch Get Bash Events",
		"summary": "Batch Get Bash Events",
		"method": "GET",
		"path": "/api/conversations/{runtime_conversation_id}/bash/bash_events/",
		"pathParams": [
			{
				"name": "runtime_conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "clear_all_bash_events_api_conversations__runtime_conversation_id__bash_bash_events_delete",
		"resource": "workspace",
		"operation": "clearBashEventsRuntime",
		"displayName": "Clear All Bash Events",
		"summary": "Clear All Bash Events",
		"method": "DELETE",
		"path": "/api/conversations/{runtime_conversation_id}/bash/bash_events",
		"pathParams": [
			{
				"name": "runtime_conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "download_file_query_api_file_download_get",
		"resource": "workspace",
		"operation": "downloadFile",
		"displayName": "Download File Query",
		"summary": "Download File Query",
		"method": "GET",
		"path": "/api/file/download",
		"pathParams": [],
		"queryParams": [
			{
				"name": "path",
				"in": "query",
				"required": true,
				"type": "string",
				"description": "Absolute file path"
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/octet-stream",
		"safeRetry": true,
		"binary": true,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "archive_directory_api_file_archive_get",
		"resource": "workspace",
		"operation": "archiveDirectory",
		"displayName": "Archive Directory",
		"summary": "Archive Directory",
		"method": "GET",
		"path": "/api/file/archive",
		"pathParams": [],
		"queryParams": [
			{
				"name": "path",
				"in": "query",
				"required": true,
				"type": "string",
				"description": "Absolute path of the directory to archive. If it is not a git repository but holds exactly one git repository (up to three levels down), that repository is archived instead, for both formats; pass the repository itself, or a directory holding zero or several repositories, to control what is archived"
			},
			{
				"name": "format",
				"in": "query",
				"required": false,
				"type": "string",
				"enum": [
					"git-delta",
					"tar.gz"
				],
				"default": "git-delta",
				"description": "Archive format: 'git-delta' for a git patch of the working-tree changes against a base ref (requires a git repository); 'tar.gz' for a gzip tarball of the files (works on non-git directories too). Both formats archive the directory at path, except that a non-repository path holding exactly one git r"
			},
			{
				"name": "base_ref",
				"in": "query",
				"required": false,
				"type": "string",
				"description": "Only for format='git-delta': base ref to diff against. Defaults to the auto-detected comparison ref (origin branch, merge-base, or the empty tree for a fresh repo). Ignored for format='tar.gz'."
			},
			{
				"name": "use_default_excludes",
				"in": "query",
				"required": false,
				"type": "boolean",
				"default": true,
				"description": "Whether to apply the built-in default exclude patterns (node_modules/, .venv/, caches, build outputs, etc.). Defaults to true for compact archives; set false to allow a full workspace capture, including fat directories."
			},
			{
				"name": "exclude",
				"in": "query",
				"required": false,
				"type": "array",
				"description": "Additional glob patterns to exclude (repeatable, e.g. ?exclude=foo&exclude=*.bin). Combined with the built-in default excludes when use_default_excludes=true; used by itself when use_default_excludes=false.",
				"explode": true
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/octet-stream",
		"safeRetry": true,
		"binary": true,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "get_home_directory_api_file_home_get",
		"resource": "workspace",
		"operation": "getHomeDirectory",
		"displayName": "Get Home Directory",
		"summary": "Get Home Directory",
		"method": "GET",
		"path": "/api/file/home",
		"pathParams": [],
		"queryParams": [
			{
				"name": "include_hidden",
				"in": "query",
				"required": false,
				"type": "boolean",
				"default": false,
				"description": "Include hidden top-level directories in `favorites`"
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "search_subdirs_api_file_search_subdirs_get",
		"resource": "workspace",
		"operation": "searchSubdirs",
		"displayName": "Search Subdirs",
		"summary": "Search Subdirs",
		"method": "GET",
		"path": "/api/file/search_subdirs",
		"pathParams": [],
		"queryParams": [
			{
				"name": "path",
				"in": "query",
				"required": true,
				"type": "string",
				"description": "Absolute directory path to list subdirectories of"
			},
			{
				"name": "page_id",
				"in": "query",
				"required": false,
				"type": "string"
			},
			{
				"name": "limit",
				"in": "query",
				"required": false,
				"type": "integer",
				"default": 100
			},
			{
				"name": "include_hidden",
				"in": "query",
				"required": false,
				"type": "boolean",
				"default": false
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "create_directory_api_file_create_directory_post",
		"resource": "workspace",
		"operation": "createDirectory",
		"displayName": "Create Directory",
		"summary": "Create Directory",
		"method": "POST",
		"path": "/api/file/create_directory",
		"pathParams": [],
		"queryParams": [
			{
				"name": "path",
				"in": "query",
				"required": true,
				"type": "string",
				"description": "Absolute directory path to create"
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "upload_file_query_api_file_upload_post",
		"resource": "workspace",
		"operation": "uploadFile",
		"displayName": "Upload File Query",
		"summary": "Upload File Query",
		"method": "POST",
		"path": "/api/file/upload",
		"pathParams": [],
		"queryParams": [
			{
				"name": "path",
				"in": "query",
				"required": true,
				"type": "string",
				"description": "Absolute file path"
			}
		],
		"headerParams": [],
		"bodySchema": "Body_upload_file_query_api_file_upload_post",
		"bodyFields": [
			{
				"name": "file",
				"required": true,
				"type": "binary"
			}
		],
		"requestContentType": "multipart/form-data",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": true,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "download_trajectory_api_file_download_trajectory__conversation_id__get",
		"resource": "workspace",
		"operation": "downloadTrajectory",
		"displayName": "Download Trajectory",
		"summary": "Download Trajectory",
		"method": "GET",
		"path": "/api/file/download-trajectory/{conversation_id}",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/octet-stream",
		"safeRetry": true,
		"binary": true,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "download_file_query_api_conversations__runtime_conversation_id__file_download_get",
		"resource": "workspace",
		"operation": "downloadFileRuntime",
		"displayName": "Download File Query",
		"summary": "Download File Query",
		"method": "GET",
		"path": "/api/conversations/{runtime_conversation_id}/file/download",
		"pathParams": [
			{
				"name": "runtime_conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [
			{
				"name": "path",
				"in": "query",
				"required": true,
				"type": "string",
				"description": "Absolute file path"
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/octet-stream",
		"safeRetry": true,
		"binary": true,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "archive_directory_api_conversations__runtime_conversation_id__file_archive_get",
		"resource": "workspace",
		"operation": "archiveDirectoryRuntime",
		"displayName": "Archive Directory",
		"summary": "Archive Directory",
		"method": "GET",
		"path": "/api/conversations/{runtime_conversation_id}/file/archive",
		"pathParams": [
			{
				"name": "runtime_conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [
			{
				"name": "path",
				"in": "query",
				"required": true,
				"type": "string",
				"description": "Absolute path of the directory to archive. If it is not a git repository but holds exactly one git repository (up to three levels down), that repository is archived instead, for both formats; pass the repository itself, or a directory holding zero or several repositories, to control what is archived"
			},
			{
				"name": "format",
				"in": "query",
				"required": false,
				"type": "string",
				"enum": [
					"git-delta",
					"tar.gz"
				],
				"default": "git-delta",
				"description": "Archive format: 'git-delta' for a git patch of the working-tree changes against a base ref (requires a git repository); 'tar.gz' for a gzip tarball of the files (works on non-git directories too). Both formats archive the directory at path, except that a non-repository path holding exactly one git r"
			},
			{
				"name": "base_ref",
				"in": "query",
				"required": false,
				"type": "string",
				"description": "Only for format='git-delta': base ref to diff against. Defaults to the auto-detected comparison ref (origin branch, merge-base, or the empty tree for a fresh repo). Ignored for format='tar.gz'."
			},
			{
				"name": "use_default_excludes",
				"in": "query",
				"required": false,
				"type": "boolean",
				"default": true,
				"description": "Whether to apply the built-in default exclude patterns (node_modules/, .venv/, caches, build outputs, etc.). Defaults to true for compact archives; set false to allow a full workspace capture, including fat directories."
			},
			{
				"name": "exclude",
				"in": "query",
				"required": false,
				"type": "array",
				"description": "Additional glob patterns to exclude (repeatable, e.g. ?exclude=foo&exclude=*.bin). Combined with the built-in default excludes when use_default_excludes=true; used by itself when use_default_excludes=false.",
				"explode": true
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/octet-stream",
		"safeRetry": true,
		"binary": true,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "create_directory_api_conversations__runtime_conversation_id__file_create_directory_post",
		"resource": "workspace",
		"operation": "createDirectoryRuntime",
		"displayName": "Create Directory",
		"summary": "Create Directory",
		"method": "POST",
		"path": "/api/conversations/{runtime_conversation_id}/file/create_directory",
		"pathParams": [
			{
				"name": "runtime_conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [
			{
				"name": "path",
				"in": "query",
				"required": true,
				"type": "string",
				"description": "Absolute directory path to create"
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "upload_file_query_api_conversations__runtime_conversation_id__file_upload_post",
		"resource": "workspace",
		"operation": "uploadFileRuntime",
		"displayName": "Upload File Query",
		"summary": "Upload File Query",
		"method": "POST",
		"path": "/api/conversations/{runtime_conversation_id}/file/upload",
		"pathParams": [
			{
				"name": "runtime_conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [
			{
				"name": "path",
				"in": "query",
				"required": true,
				"type": "string",
				"description": "Absolute file path"
			}
		],
		"headerParams": [],
		"bodySchema": "Body_upload_file_query_api_conversations__runtime_conversation_id__file_upload_post",
		"bodyFields": [
			{
				"name": "file",
				"required": true,
				"type": "binary"
			}
		],
		"requestContentType": "multipart/form-data",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": true,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "download_trajectory_api_conversations__runtime_conversation_id__file_download_trajectory__conversation_id__get",
		"resource": "workspace",
		"operation": "downloadTrajectoryRuntime",
		"displayName": "Download Trajectory",
		"summary": "Download Trajectory",
		"method": "GET",
		"path": "/api/conversations/{runtime_conversation_id}/file/download-trajectory/{conversation_id}",
		"pathParams": [
			{
				"name": "conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			},
			{
				"name": "runtime_conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/octet-stream",
		"safeRetry": true,
		"binary": true,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "git_changes_query_api_git_changes_get",
		"resource": "workspace",
		"operation": "gitChanges",
		"displayName": "Git Changes Query",
		"summary": "Git Changes Query",
		"method": "GET",
		"path": "/api/git/changes",
		"pathParams": [],
		"queryParams": [
			{
				"name": "path",
				"in": "query",
				"required": true,
				"type": "string",
				"description": "The git repository path"
			},
			{
				"name": "ref",
				"in": "query",
				"required": false,
				"type": "string",
				"description": "Optional git ref to diff against (e.g. 'HEAD' for git status-style changes, or a commit hash). When omitted, the upstream/default branch is auto-detected."
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "git_commits_query_api_git_commits_get",
		"resource": "workspace",
		"operation": "gitCommits",
		"displayName": "Git Commits Query",
		"summary": "Git Commits Query",
		"method": "GET",
		"path": "/api/git/commits",
		"pathParams": [],
		"queryParams": [
			{
				"name": "path",
				"in": "query",
				"required": true,
				"type": "string",
				"description": "The git repository path"
			},
			{
				"name": "limit",
				"in": "query",
				"required": false,
				"type": "integer",
				"default": 50,
				"description": "Maximum commits to return"
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "git_commit_changes_query_api_git_commits__sha__changes_get",
		"resource": "workspace",
		"operation": "gitCommitChanges",
		"displayName": "Git Commit Changes Query",
		"summary": "Git Commit Changes Query",
		"method": "GET",
		"path": "/api/git/commits/{sha}/changes",
		"pathParams": [
			{
				"name": "sha",
				"in": "path",
				"required": true,
				"type": "string",
				"description": "Commit SHA"
			}
		],
		"queryParams": [
			{
				"name": "path",
				"in": "query",
				"required": true,
				"type": "string",
				"description": "The git repository path"
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "git_diff_query_api_git_diff_get",
		"resource": "workspace",
		"operation": "gitDiff",
		"displayName": "Git Diff Query",
		"summary": "Git Diff Query",
		"method": "GET",
		"path": "/api/git/diff",
		"pathParams": [],
		"queryParams": [
			{
				"name": "path",
				"in": "query",
				"required": true,
				"type": "string",
				"description": "The file path to get diff for"
			},
			{
				"name": "ref",
				"in": "query",
				"required": false,
				"type": "string",
				"description": "Optional git ref to diff against (e.g. 'HEAD' for git status-style changes, or a commit hash). When omitted, the upstream/default branch is auto-detected."
			},
			{
				"name": "commit",
				"in": "query",
				"required": false,
				"type": "string",
				"description": "Optional commit SHA. When set, the diff is the change that commit introduced (vs its first parent), read entirely from git objects so deleted files still render. Mutually exclusive with 'ref'."
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "git_repositories_search_api_git_repositories_search_get",
		"resource": "workspace",
		"operation": "searchRepositories",
		"displayName": "Git Repositories Search",
		"summary": "Git Repositories Search",
		"method": "GET",
		"path": "/api/git/repositories/search",
		"pathParams": [],
		"queryParams": [
			{
				"name": "provider",
				"in": "query",
				"required": true,
				"type": "string",
				"enum": [
					"github",
					"gitlab",
					"bitbucket",
					"azure_devops",
					"bitbucket_data_center"
				],
				"description": "Git provider to search"
			},
			{
				"name": "query",
				"in": "query",
				"required": false,
				"type": "string",
				"description": "Optional repository name filter"
			},
			{
				"name": "limit",
				"in": "query",
				"required": false,
				"type": "integer",
				"default": 100,
				"description": "Maximum repositories to return"
			},
			{
				"name": "page_id",
				"in": "query",
				"required": false,
				"type": "string",
				"description": "Provider-specific page cursor"
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "git_pull_request_status_api_git_repositories__owner___repo__pull_requests__number__get",
		"resource": "workspace",
		"operation": "getPullRequestStatus",
		"displayName": "Git Pull Request Status",
		"summary": "Git Pull Request Status",
		"method": "GET",
		"path": "/api/git/repositories/{owner}/{repo}/pull-requests/{number}",
		"pathParams": [
			{
				"name": "owner",
				"in": "path",
				"required": true,
				"type": "string"
			},
			{
				"name": "repo",
				"in": "path",
				"required": true,
				"type": "string"
			},
			{
				"name": "number",
				"in": "path",
				"required": true,
				"type": "integer"
			}
		],
		"queryParams": [
			{
				"name": "provider",
				"in": "query",
				"required": true,
				"type": "string",
				"enum": [
					"github",
					"gitlab",
					"bitbucket",
					"azure_devops",
					"bitbucket_data_center"
				],
				"description": "Git provider hosting the repository"
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "git_changes_query_api_conversations__runtime_conversation_id__git_changes_get",
		"resource": "workspace",
		"operation": "gitChangesRuntime",
		"displayName": "Git Changes Query",
		"summary": "Git Changes Query",
		"method": "GET",
		"path": "/api/conversations/{runtime_conversation_id}/git/changes",
		"pathParams": [
			{
				"name": "runtime_conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [
			{
				"name": "path",
				"in": "query",
				"required": true,
				"type": "string",
				"description": "The git repository path"
			},
			{
				"name": "ref",
				"in": "query",
				"required": false,
				"type": "string",
				"description": "Optional git ref to diff against (e.g. 'HEAD' for git status-style changes, or a commit hash). When omitted, the upstream/default branch is auto-detected."
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "git_commits_query_api_conversations__runtime_conversation_id__git_commits_get",
		"resource": "workspace",
		"operation": "gitCommitsRuntime",
		"displayName": "Git Commits Query",
		"summary": "Git Commits Query",
		"method": "GET",
		"path": "/api/conversations/{runtime_conversation_id}/git/commits",
		"pathParams": [
			{
				"name": "runtime_conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [
			{
				"name": "path",
				"in": "query",
				"required": true,
				"type": "string",
				"description": "The git repository path"
			},
			{
				"name": "limit",
				"in": "query",
				"required": false,
				"type": "integer",
				"default": 50,
				"description": "Maximum commits to return"
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "git_commit_changes_query_api_conversations__runtime_conversation_id__git_commits__sha__changes_get",
		"resource": "workspace",
		"operation": "gitCommitChangesRuntime",
		"displayName": "Git Commit Changes Query",
		"summary": "Git Commit Changes Query",
		"method": "GET",
		"path": "/api/conversations/{runtime_conversation_id}/git/commits/{sha}/changes",
		"pathParams": [
			{
				"name": "sha",
				"in": "path",
				"required": true,
				"type": "string",
				"description": "Commit SHA"
			},
			{
				"name": "runtime_conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [
			{
				"name": "path",
				"in": "query",
				"required": true,
				"type": "string",
				"description": "The git repository path"
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "git_diff_query_api_conversations__runtime_conversation_id__git_diff_get",
		"resource": "workspace",
		"operation": "gitDiffRuntime",
		"displayName": "Git Diff Query",
		"summary": "Git Diff Query",
		"method": "GET",
		"path": "/api/conversations/{runtime_conversation_id}/git/diff",
		"pathParams": [
			{
				"name": "runtime_conversation_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [
			{
				"name": "path",
				"in": "query",
				"required": true,
				"type": "string",
				"description": "The file path to get diff for"
			},
			{
				"name": "ref",
				"in": "query",
				"required": false,
				"type": "string",
				"description": "Optional git ref to diff against (e.g. 'HEAD' for git status-style changes, or a commit hash). When omitted, the upstream/default branch is auto-detected."
			},
			{
				"name": "commit",
				"in": "query",
				"required": false,
				"type": "string",
				"description": "Optional commit SHA. When set, the diff is the change that commit introduced (vs its first parent), read entirely from git objects so deleted files still render. Mutually exclusive with 'ref'."
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "list_workspaces_api_workspaces_get",
		"resource": "workspace",
		"operation": "listWorkspaces",
		"displayName": "List Workspaces",
		"summary": "List Workspaces",
		"method": "GET",
		"path": "/api/workspaces",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "add_workspaces_api_workspaces_post",
		"resource": "workspace",
		"operation": "addWorkspaces",
		"displayName": "Add Workspaces",
		"summary": "Add Workspaces",
		"method": "POST",
		"path": "/api/workspaces",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "AddWorkspacesRequest",
		"bodyFields": [
			{
				"name": "workspaces",
				"required": true,
				"type": "json"
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "delete_workspace_api_workspaces_delete",
		"resource": "workspace",
		"operation": "deleteWorkspace",
		"displayName": "Delete Workspace",
		"summary": "Delete Workspace",
		"method": "DELETE",
		"path": "/api/workspaces",
		"pathParams": [],
		"queryParams": [
			{
				"name": "path",
				"in": "query",
				"required": true,
				"type": "string",
				"description": "Absolute workspace path to remove"
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "add_workspace_parents_api_workspaces_parents_post",
		"resource": "workspace",
		"operation": "addWorkspaceParents",
		"displayName": "Add Workspace Parents",
		"summary": "Add Workspace Parents",
		"method": "POST",
		"path": "/api/workspaces/parents",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "AddWorkspaceParentsRequest",
		"bodyFields": [
			{
				"name": "parents",
				"required": true,
				"type": "json"
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "delete_workspace_parent_api_workspaces_parents_delete",
		"resource": "workspace",
		"operation": "deleteWorkspaceParent",
		"displayName": "Delete Workspace Parent",
		"summary": "Delete Workspace Parent",
		"method": "DELETE",
		"path": "/api/workspaces/parents",
		"pathParams": [],
		"queryParams": [
			{
				"name": "path",
				"in": "query",
				"required": true,
				"type": "string",
				"description": "Absolute workspace parent path to remove"
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "list_agent_profiles_api_agent_profiles_get",
		"resource": "capabilities",
		"operation": "listAgentProfiles",
		"displayName": "List Agent Profiles",
		"summary": "List Agent Profiles",
		"method": "GET",
		"path": "/api/agent-profiles",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "get_agent_profile_api_agent_profiles__name__get",
		"resource": "capabilities",
		"operation": "getAgentProfile",
		"displayName": "Get Agent Profile",
		"summary": "Get Agent Profile",
		"method": "GET",
		"path": "/api/agent-profiles/{name}",
		"pathParams": [
			{
				"name": "name",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "save_agent_profile_api_agent_profiles__name__post",
		"resource": "capabilities",
		"operation": "saveAgentProfile",
		"displayName": "Save Agent Profile",
		"summary": "Save Agent Profile",
		"method": "POST",
		"path": "/api/agent-profiles/{name}",
		"pathParams": [
			{
				"name": "name",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "delete_agent_profile_api_agent_profiles__name__delete",
		"resource": "capabilities",
		"operation": "deleteAgentProfile",
		"displayName": "Delete Agent Profile",
		"summary": "Delete Agent Profile",
		"method": "DELETE",
		"path": "/api/agent-profiles/{name}",
		"pathParams": [
			{
				"name": "name",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "materialize_agent_profile_api_agent_profiles__name__materialize_post",
		"resource": "capabilities",
		"operation": "materializeAgentProfile",
		"displayName": "Materialize Agent Profile",
		"summary": "Materialize Agent Profile",
		"method": "POST",
		"path": "/api/agent-profiles/{name}/materialize",
		"pathParams": [
			{
				"name": "name",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "MaterializeAgentProfileRequest",
		"bodyFields": [
			{
				"name": "profile",
				"required": false,
				"type": "json",
				"description": "Draft profile to evaluate instead of the stored one. The path name overrides the draft's name."
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "rename_agent_profile_api_agent_profiles__name__rename_post",
		"resource": "capabilities",
		"operation": "renameAgentProfile",
		"displayName": "Rename Agent Profile",
		"summary": "Rename Agent Profile",
		"method": "POST",
		"path": "/api/agent-profiles/{name}/rename",
		"pathParams": [
			{
				"name": "name",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "RenameAgentProfileRequest",
		"bodyFields": [
			{
				"name": "new_name",
				"required": true,
				"type": "string"
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "activate_agent_profile_api_agent_profiles__profile_id__activate_post",
		"resource": "capabilities",
		"operation": "activateAgentProfile",
		"displayName": "Activate Agent Profile",
		"summary": "Activate Agent Profile",
		"method": "POST",
		"path": "/api/agent-profiles/{profile_id}/activate",
		"pathParams": [
			{
				"name": "profile_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "list_profiles_api_profiles_get",
		"resource": "capabilities",
		"operation": "listProfiles",
		"displayName": "List Profiles",
		"summary": "List Profiles",
		"method": "GET",
		"path": "/api/profiles",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "get_profile_api_profiles__name__get",
		"resource": "capabilities",
		"operation": "getProfile",
		"displayName": "Get Profile",
		"summary": "Get Profile",
		"method": "GET",
		"path": "/api/profiles/{name}",
		"pathParams": [
			{
				"name": "name",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "save_profile_api_profiles__name__post",
		"resource": "capabilities",
		"operation": "saveProfile",
		"displayName": "Save Profile",
		"summary": "Save Profile",
		"method": "POST",
		"path": "/api/profiles/{name}",
		"pathParams": [
			{
				"name": "name",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "SaveProfileRequest",
		"bodyFields": [
			{
				"name": "include_secrets",
				"required": false,
				"type": "boolean",
				"default": true,
				"description": "Whether to persist the API key with the profile."
			},
			{
				"name": "llm",
				"required": true,
				"type": "json",
				"description": "Language model interface for OpenHands agents."
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "delete_profile_api_profiles__name__delete",
		"resource": "capabilities",
		"operation": "deleteProfile",
		"displayName": "Delete Profile",
		"summary": "Delete Profile",
		"method": "DELETE",
		"path": "/api/profiles/{name}",
		"pathParams": [
			{
				"name": "name",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "activate_profile_api_profiles__name__activate_post",
		"resource": "capabilities",
		"operation": "activateProfile",
		"displayName": "Activate Profile",
		"summary": "Activate Profile",
		"method": "POST",
		"path": "/api/profiles/{name}/activate",
		"pathParams": [
			{
				"name": "name",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "rename_profile_api_profiles__name__rename_post",
		"resource": "capabilities",
		"operation": "renameProfile",
		"displayName": "Rename Profile",
		"summary": "Rename Profile",
		"method": "POST",
		"path": "/api/profiles/{name}/rename",
		"pathParams": [
			{
				"name": "name",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "RenameProfileRequest",
		"bodyFields": [
			{
				"name": "new_name",
				"required": true,
				"type": "string"
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "validate_profile_api_profiles__name__validate_post",
		"resource": "capabilities",
		"operation": "validateProfile",
		"displayName": "Validate Profile",
		"summary": "Validate Profile",
		"method": "POST",
		"path": "/api/profiles/{name}/validate",
		"pathParams": [
			{
				"name": "name",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "ValidateProfileRequest",
		"bodyFields": [
			{
				"name": "llm",
				"required": true,
				"type": "json",
				"description": "Language model interface for OpenHands agents."
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "get_settings_api_settings_get",
		"resource": "capabilities",
		"operation": "getSettings",
		"displayName": "Get Settings",
		"summary": "Get Settings",
		"method": "GET",
		"path": "/api/settings",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "update_settings_api_settings_patch",
		"resource": "capabilities",
		"operation": "updateSettings",
		"displayName": "Update Settings",
		"summary": "Update Settings",
		"method": "PATCH",
		"path": "/api/settings",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "SettingsUpdateRequest",
		"bodyFields": [
			{
				"name": "active_agent_profile_id",
				"required": false,
				"type": "string",
				"description": "Stable id of the active AgentProfile to persist; null clears it."
			},
			{
				"name": "active_meta_profile",
				"required": false,
				"type": "string",
				"description": "Name of the active meta-profile to persist; null clears it."
			},
			{
				"name": "active_profile",
				"required": false,
				"type": "string",
				"description": "Name of the active LLM profile to persist; null clears it."
			},
			{
				"name": "agent_settings_diff",
				"required": false,
				"type": "json"
			},
			{
				"name": "conversation_settings_diff",
				"required": false,
				"type": "json"
			},
			{
				"name": "misc_settings_diff",
				"required": false,
				"type": "json"
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": true,
		"secretFields": []
	},
	{
		"id": "get_agent_settings_schema_api_settings_agent_schema_get",
		"resource": "capabilities",
		"operation": "getAgentSettingsSchema",
		"displayName": "Get Agent Settings Schema",
		"summary": "Get Agent Settings Schema",
		"method": "GET",
		"path": "/api/settings/agent-schema",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "get_conversation_settings_schema_api_settings_conversation_schema_get",
		"resource": "capabilities",
		"operation": "getConversationSettingsSchema",
		"displayName": "Get Conversation Settings Schema",
		"summary": "Get Conversation Settings Schema",
		"method": "GET",
		"path": "/api/settings/conversation-schema",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "list_experimental_features_api_settings_experimental_get",
		"resource": "capabilities",
		"operation": "listExperimentalFeatures",
		"displayName": "List Experimental Features",
		"summary": "List Experimental Features",
		"method": "GET",
		"path": "/api/settings/experimental",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "update_experimental_feature_api_settings_experimental__key__patch",
		"resource": "capabilities",
		"operation": "updateExperimentalFeature",
		"displayName": "Update Experimental Feature",
		"summary": "Update Experimental Feature",
		"method": "PATCH",
		"path": "/api/settings/experimental/{key}",
		"pathParams": [
			{
				"name": "key",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "ExperimentalFeatureUpdate",
		"bodyFields": [
			{
				"name": "enabled",
				"required": true,
				"type": "boolean"
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "list_secrets_api_settings_secrets_get",
		"resource": "capabilities",
		"operation": "listSecrets",
		"displayName": "List Secrets",
		"summary": "List Secrets",
		"method": "GET",
		"path": "/api/settings/secrets",
		"pathParams": [],
		"queryParams": [
			{
				"name": "agent_profile_id",
				"in": "query",
				"required": false,
				"type": "string"
			}
		],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "get_secret_value_api_settings_secrets__name__get",
		"resource": "capabilities",
		"operation": "getSecretValue",
		"displayName": "Get Secret Value",
		"summary": "Get Secret Value",
		"method": "GET",
		"path": "/api/settings/secrets/{name}",
		"pathParams": [
			{
				"name": "name",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "create_secret_api_settings_secrets_put",
		"resource": "capabilities",
		"operation": "createSecret",
		"displayName": "Create Secret",
		"summary": "Create Secret",
		"method": "PUT",
		"path": "/api/settings/secrets",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "SecretCreateRequest",
		"bodyFields": [
			{
				"name": "description",
				"required": false,
				"type": "string"
			},
			{
				"name": "name",
				"required": true,
				"type": "string"
			},
			{
				"name": "value",
				"required": true,
				"type": "string"
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": [
			"value"
		]
	},
	{
		"id": "delete_secret_api_settings_secrets__name__delete",
		"resource": "capabilities",
		"operation": "deleteSecret",
		"displayName": "Delete Secret",
		"summary": "Delete Secret",
		"method": "DELETE",
		"path": "/api/settings/secrets/{name}",
		"pathParams": [
			{
				"name": "name",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "create_mcp_server_api_settings_mcp__settings_key__post",
		"resource": "capabilities",
		"operation": "createMcpServer",
		"displayName": "Create Mcp Server",
		"summary": "Create Mcp Server",
		"method": "POST",
		"path": "/api/settings/mcp/{settings_key}",
		"pathParams": [
			{
				"name": "settings_key",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "MCPServer-Input",
		"bodyFields": [
			{
				"name": "args",
				"required": false,
				"type": "json"
			},
			{
				"name": "auth",
				"required": false,
				"type": "json"
			},
			{
				"name": "command",
				"required": false,
				"type": "string"
			},
			{
				"name": "cwd",
				"required": false,
				"type": "string"
			},
			{
				"name": "description",
				"required": false,
				"type": "string"
			},
			{
				"name": "enabled",
				"required": false,
				"type": "boolean",
				"default": true,
				"description": "Whether this server is exposed to the agent. A disabled server stays fully configured -- including its secrets -- but is skipped when MCP tools are created and when servers are forwarded to an ACP subprocess."
			},
			{
				"name": "env",
				"required": false,
				"type": "json"
			},
			{
				"name": "headers",
				"required": false,
				"type": "json"
			},
			{
				"name": "icon",
				"required": false,
				"type": "string"
			},
			{
				"name": "keep_alive",
				"required": false,
				"type": "boolean"
			},
			{
				"name": "sse_read_timeout",
				"required": false,
				"type": "number"
			},
			{
				"name": "timeout",
				"required": false,
				"type": "number"
			},
			{
				"name": "transport",
				"required": false,
				"type": "string",
				"enum": [
					"stdio",
					"http",
					"streamable-http",
					"sse"
				]
			},
			{
				"name": "url",
				"required": false,
				"type": "string"
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": true,
		"secretFields": []
	},
	{
		"id": "patch_mcp_server_api_settings_mcp__settings_key__patch",
		"resource": "capabilities",
		"operation": "patchMcpServer",
		"displayName": "Patch Mcp Server",
		"summary": "Patch Mcp Server",
		"method": "PATCH",
		"path": "/api/settings/mcp/{settings_key}",
		"pathParams": [
			{
				"name": "settings_key",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "MCPServerPatch",
		"bodyFields": [
			{
				"name": "args",
				"required": false,
				"type": "json"
			},
			{
				"name": "auth",
				"required": false,
				"type": "json"
			},
			{
				"name": "command",
				"required": false,
				"type": "string"
			},
			{
				"name": "cwd",
				"required": false,
				"type": "string"
			},
			{
				"name": "description",
				"required": false,
				"type": "string"
			},
			{
				"name": "enabled",
				"required": false,
				"type": "boolean",
				"description": "Switch the server off (false) or back on (true) without touching the rest of its configuration. A null clears the override, which restores the canonical default (enabled)."
			},
			{
				"name": "env",
				"required": false,
				"type": "json"
			},
			{
				"name": "headers",
				"required": false,
				"type": "json"
			},
			{
				"name": "icon",
				"required": false,
				"type": "string"
			},
			{
				"name": "keep_alive",
				"required": false,
				"type": "boolean"
			},
			{
				"name": "sse_read_timeout",
				"required": false,
				"type": "number"
			},
			{
				"name": "timeout",
				"required": false,
				"type": "number"
			},
			{
				"name": "transport",
				"required": false,
				"type": "string",
				"enum": [
					"stdio",
					"http",
					"streamable-http",
					"sse"
				]
			},
			{
				"name": "url",
				"required": false,
				"type": "string"
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": true,
		"secretFields": []
	},
	{
		"id": "delete_mcp_server_api_settings_mcp__settings_key__delete",
		"resource": "capabilities",
		"operation": "deleteMcpServer",
		"displayName": "Delete Mcp Server",
		"summary": "Delete Mcp Server",
		"method": "DELETE",
		"path": "/api/settings/mcp/{settings_key}",
		"pathParams": [
			{
				"name": "settings_key",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "test_mcp_server_api_mcp_test_post",
		"resource": "capabilities",
		"operation": "testMcpServer",
		"displayName": "Test an MCP server configuration",
		"summary": "Test an MCP server configuration",
		"method": "POST",
		"path": "/api/mcp/test",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "MCPTestRequest",
		"bodyFields": [
			{
				"name": "name",
				"required": false,
				"type": "string",
				"default": "test-server",
				"description": "Name to use for the server inside the temporary MCP server map. Only affects error messages -- does not need to match any persisted setting."
			},
			{
				"name": "server",
				"required": true,
				"type": "json"
			},
			{
				"name": "timeout",
				"required": false,
				"type": "number",
				"default": 15,
				"description": "Seconds to wait for connection + tools/list to complete."
			},
			{
				"name": "tool_call",
				"required": false,
				"type": "json",
				"description": "Optional read-only tool to invoke after listing succeeds, so callers can verify credentials the server only exercises on tool invocation. Its outcome is reported verbatim in `tool_result` without affecting `ok`."
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": true,
		"secretFields": []
	},
	{
		"id": "start_mcp_oauth_api_mcp_oauth_start_post",
		"resource": "capabilities",
		"operation": "startMcpOauth",
		"displayName": "Start an MCP OAuth install probe",
		"summary": "Start an MCP OAuth install probe",
		"method": "POST",
		"path": "/api/mcp/oauth/start",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "MCPOAuthStartRequest",
		"bodyFields": [
			{
				"name": "callback_base_url",
				"required": false,
				"type": "string",
				"description": "Agent-server base URL as the user's browser reaches it, e.g. `https://canvas.example.com`. When set and the server has no `web_url`, a dynamically registered OAuth client is redirected to `<callback_base_url>/api/mcp/oauth/redirect` instead of a loopback port on the agent-server host, which a browse"
			},
			{
				"name": "name",
				"required": false,
				"type": "string",
				"default": "test-server",
				"description": "Name to use for the server inside the temporary MCP server map. Only affects error messages -- does not need to match any persisted setting."
			},
			{
				"name": "server",
				"required": true,
				"type": "json"
			},
			{
				"name": "timeout",
				"required": false,
				"type": "number",
				"default": 15,
				"description": "Seconds to wait for connection + tools/list to complete."
			},
			{
				"name": "tool_call",
				"required": false,
				"type": "json",
				"description": "Optional read-only tool to invoke after listing succeeds, so callers can verify credentials the server only exercises on tool invocation. Its outcome is reported verbatim in `tool_result` without affecting `ok`."
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": true,
		"secretFields": []
	},
	{
		"id": "get_mcp_oauth_status_api_mcp_oauth_status__job_id__get",
		"resource": "capabilities",
		"operation": "getMcpOauthStatus",
		"displayName": "Get an MCP OAuth install probe status",
		"summary": "Get an MCP OAuth install probe status",
		"method": "GET",
		"path": "/api/mcp/oauth/status/{job_id}",
		"pathParams": [
			{
				"name": "job_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "submit_mcp_oauth_callback_api_mcp_oauth_callback__job_id__post",
		"resource": "capabilities",
		"operation": "submitMcpOauthCallback",
		"displayName": "Submit an MCP OAuth callback URL",
		"summary": "Submit an MCP OAuth callback URL",
		"method": "POST",
		"path": "/api/mcp/oauth/callback/{job_id}",
		"pathParams": [
			{
				"name": "job_id",
				"in": "path",
				"required": true,
				"type": "string"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "MCPOAuthCallbackRequest",
		"bodyFields": [
			{
				"name": "callback_url",
				"required": true,
				"type": "string"
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "get_skills_api_skills_post",
		"resource": "capabilities",
		"operation": "getSkills",
		"displayName": "Get Skills",
		"summary": "Get Skills",
		"method": "POST",
		"path": "/api/skills",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "SkillsRequest",
		"bodyFields": [
			{
				"name": "load_org",
				"required": false,
				"type": "boolean",
				"default": true,
				"description": "Load organization-level skills"
			},
			{
				"name": "load_project",
				"required": false,
				"type": "boolean",
				"default": true,
				"description": "Load project skills from workspace"
			},
			{
				"name": "load_public",
				"required": false,
				"type": "boolean",
				"default": true,
				"description": "Load public skills from OpenHands/extensions repo"
			},
			{
				"name": "load_registered_marketplaces",
				"required": false,
				"type": "boolean",
				"description": "Load auto_load registered marketplaces independently of load_public. Null keeps the legacy behavior of following load_public."
			},
			{
				"name": "load_user",
				"required": false,
				"type": "boolean",
				"default": true,
				"description": "Load user skills from ~/.openhands/skills/"
			},
			{
				"name": "marketplace_path",
				"required": false,
				"type": "string",
				"description": "Relative marketplace JSON path for public skills. Set to null to load all public skills."
			},
			{
				"name": "org_configs",
				"required": false,
				"type": "json",
				"description": "Organization/user skill repositories to load concurrently"
			},
			{
				"name": "project_dir",
				"required": false,
				"type": "string",
				"description": "Workspace directory path for project skills"
			},
			{
				"name": "registered_marketplaces",
				"required": false,
				"type": "json",
				"description": "Marketplace registrations for plugin-based skill loading. Registrations with auto_load=True or a list of plugin names add their skills to the public skills."
			},
			{
				"name": "sandbox_config",
				"required": false,
				"type": "json",
				"description": "Sandbox skills configuration"
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "get_skill_catalog_api_skills_catalog_get",
		"resource": "capabilities",
		"operation": "getSkillCatalog",
		"displayName": "Get Skill Catalog",
		"summary": "Get Skill Catalog",
		"method": "GET",
		"path": "/api/skills/catalog",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "list_installed_skills_endpoint_api_skills_installed_get",
		"resource": "capabilities",
		"operation": "listInstalledSkills",
		"displayName": "List Installed Skills Endpoint",
		"summary": "List Installed Skills Endpoint",
		"method": "GET",
		"path": "/api/skills/installed",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "get_installed_skill_endpoint_api_skills_installed__skill_name__get",
		"resource": "capabilities",
		"operation": "getInstalledSkill",
		"displayName": "Get Installed Skill Endpoint",
		"summary": "Get Installed Skill Endpoint",
		"method": "GET",
		"path": "/api/skills/installed/{skill_name}",
		"pathParams": [
			{
				"name": "skill_name",
				"in": "path",
				"required": true,
				"type": "string",
				"description": "Skill name (lowercase alphanumeric, hyphens)"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "set_skill_enabled_endpoint_api_skills_installed__skill_name__patch",
		"resource": "capabilities",
		"operation": "setSkillEnabled",
		"displayName": "Set Skill Enabled Endpoint",
		"summary": "Set Skill Enabled Endpoint",
		"method": "PATCH",
		"path": "/api/skills/installed/{skill_name}",
		"pathParams": [
			{
				"name": "skill_name",
				"in": "path",
				"required": true,
				"type": "string",
				"description": "Skill name (lowercase alphanumeric, hyphens)"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "UpdateSkillStateRequest",
		"bodyFields": [
			{
				"name": "enabled",
				"required": true,
				"type": "boolean"
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "uninstall_skill_endpoint_api_skills_installed__skill_name__delete",
		"resource": "capabilities",
		"operation": "uninstallSkill",
		"displayName": "Uninstall Skill Endpoint",
		"summary": "Uninstall Skill Endpoint",
		"method": "DELETE",
		"path": "/api/skills/installed/{skill_name}",
		"pathParams": [
			{
				"name": "skill_name",
				"in": "path",
				"required": true,
				"type": "string",
				"description": "Skill name (lowercase alphanumeric, hyphens)"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "install_skill_endpoint_api_skills_install_post",
		"resource": "capabilities",
		"operation": "installSkill",
		"displayName": "Install Skill Endpoint",
		"summary": "Install Skill Endpoint",
		"method": "POST",
		"path": "/api/skills/install",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": "InstallSkillRequest",
		"bodyFields": [
			{
				"name": "force",
				"required": false,
				"type": "boolean",
				"default": false,
				"description": "If true, overwrite existing installation"
			},
			{
				"name": "ref",
				"required": false,
				"type": "string",
				"description": "Optional branch, tag, or commit to install"
			},
			{
				"name": "repo_path",
				"required": false,
				"type": "string",
				"description": "Subdirectory path within the repository (for monorepos)"
			},
			{
				"name": "source",
				"required": true,
				"type": "string",
				"description": "Skill source - git URL, GitHub shorthand (github:owner/repo, optionally followed by the skill's path in the repository), or local path. Examples: 'github:OpenHands/extensions/skills/github', 'https://github.com/OpenHands/extensions.git' with repo_path 'skills/github', '/path/to/skill'"
			}
		],
		"requestContentType": "application/json",
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "refresh_skill_endpoint_api_skills_installed__skill_name__refresh_post",
		"resource": "capabilities",
		"operation": "refreshSkill",
		"displayName": "Refresh Skill Endpoint",
		"summary": "Refresh Skill Endpoint",
		"method": "POST",
		"path": "/api/skills/installed/{skill_name}/refresh",
		"pathParams": [
			{
				"name": "skill_name",
				"in": "path",
				"required": true,
				"type": "string",
				"description": "Skill name (lowercase alphanumeric, hyphens)"
			}
		],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": true,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	},
	{
		"id": "sync_skills_api_skills_sync_post",
		"resource": "capabilities",
		"operation": "syncSkills",
		"displayName": "Sync Skills",
		"summary": "Sync Skills",
		"method": "POST",
		"path": "/api/skills/sync",
		"pathParams": [],
		"queryParams": [],
		"headerParams": [],
		"bodySchema": null,
		"bodyFields": [],
		"requestContentType": null,
		"responseContentType": "application/json",
		"safeRetry": false,
		"binary": false,
		"multipart": false,
		"paginate": false,
		"custom": null,
		"typedJson": false,
		"secretFields": []
	}
];
