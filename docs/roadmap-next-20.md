# Next 20: nodes and configs for a fully autonomous agentic solution

Built only from OpenHands SDK / Agent Server 1.73.1 capabilities (the pinned contract in
`openapi/`), driven from n8n. No other agent runtime is introduced: n8n is the orchestrator,
OpenHands is the agent, and every item below maps to a real endpoint or SDK feature.

Legend: **P0** = autonomy is unsafe or impossible without it, **P1** = makes autonomy practical,
**P2** = depth and operations. Effort: **S** days, **M** weeks, **L** multi-week.
"Raw op exists" means v0.1.0 can already call the endpoint; the roadmap item is the composed
node/UX on top.

## Implementation status (0.2.0)

All 20 items have a first implementation in this package:

- **1, 4, 7, 8** - operations `Run Task (Autonomous)`, `Fan Out Tasks`, `Orchestrate Sub-Agents`,
  `Drive Goal` on the OpenHands node.
- **2, 3** - `Pending Interactions Inbox` and `Resolve Interactions (Batch)`.
- **5** - `Health & Route Check`: health, version, load, latency and a routing recommendation for
  the selected server. n8n binds one credential per node, so a real pool spans nodes/workflows.
- **6** - Trigger v2: several conversation ids, batching, resume-from-cursor backfill and
  per-conversation dedupe.
- **9, 10, 12, 14, 15, 16** - `MCP OAuth Flow`, `Secrets Key Ring`, `Skills Library`,
  `Trajectory Analyzer`, `Git Review Packet`, `Model Router Admin`.
- **11** - ~~`OpenHands Tool` node~~ (removed: it required a second `@langchain/core`; n8n's own LangChain install is left untouched).
- **13** - `Workspace Snapshot / Restore`.
- **17-20** - [production-baseline.md](production-baseline.md), `scripts/configure-server.mjs` and
  the compose files.

Known limits of this first pass: fan-out runs many conversations on one server (n8n gives a node
one credential); the tool node needs `unzip` in the runtime only for workspace restore; MCP OAuth
polling depends on the server's job status vocabulary; config items are documented procedures,
not enforced server policy.

## What v0.1.0 already provides

133 operations across server, conversation, interaction, events, workspace and capabilities,
plus Run Task, the event trigger, guarded confirmation/ask-user, fingerprints, version pinning
and multi-server credentials. Everything below extends that surface.

## The 20

| # | Item | Type | Wave | Priority | Effort |
|---|---|---|---|---|---|
| 1 | OpenHands Runner (autonomous loop) | Node | 1 | P0 | M |
| 2 | Pending Interactions Inbox | Node | 1 | P0 | S |
| 3 | Resolve Interaction (guarded batch) | Node | 1 | P0 | S |
| 4 | Fan-out Dispatcher | Node | 1 | P0 | M |
| 5 | Server Pool Router | Node | 2 | P1 | S |
| 6 | Trigger v2 (resume cursor, multi-conversation) | Node | 2 | P1 | M |
| 7 | Sub-agent Orchestrator | Node | 2 | P1 | M |
| 8 | Goal Driver | Node | 2 | P1 | S |
| 9 | MCP Server Manager + OAuth | Node | 2 | P1 | M |
| 10 | Secrets & Key Ring | Node | 2 | P1 | S |
| 11 | OpenHands as n8n AI Agent Tool | Node | 2 | P1 | M |
| 12 | Skills Library | Node | 3 | P2 | S |
| 13 | Workspace Snapshot / Restore | Node | 3 | P2 | S |
| 14 | Trajectory & Cost Analyzer | Node | 3 | P2 | M |
| 15 | Git Review Reporter | Node | 3 | P2 | S |
| 16 | Model Router Admin | Node | 3 | P2 | S |
| 17 | Production runtime baseline | Config | 1 | P0 | S |
| 18 | Budget & guardrail defaults | Config | 1 | P0 | S |
| 19 | LLM profiles & provider connections | Config | 2 | P1 | M |
| 20 | Observability, audit & retention | Config | 2 | P1 | M |

---

## Wave 1 - autonomy core

### 1. OpenHands Runner (autonomous loop) - Node, P0, M
**SDK basis:** `POST /api/conversations`, `POST /api/conversations/{id}/events`, `POST /{id}/run`,
`GET /{id}`, `GET /{id}/agent_final_response`, conversation `stats`.
One node that runs a task to a terminal or human-needing state: bounded wait, backoff, cost cap
(`max_budget_per_run`), max duration, and stop conditions (`waiting_for_confirmation`,
`waiting_for_user`, failed, cancelled). Returns the fingerprint, state, final response, stats and
pending interaction. Today this is Run Task + a Wait/IF loop in the workflow.
**Acceptance:** a single node completes a multi-minute task, never reports `complete` for
waiting/unknown states, and resumes only on the same connection.

### 2. Pending Interactions Inbox - Node, P0, S
**SDK basis:** `GET /api/conversations/search` (status), `GET /api/conversations/{id}/events/search`,
confirmation policy.
Lists every conversation that needs a human (confirmation or ask_user) across one or more
servers, each card carrying conversation id, fingerprint, interaction/ask id, payload hash,
question/options and age. **Acceptance:** one call returns a reviewable queue; nothing is
auto-approved.

### 3. Resolve Interaction (guarded batch) - Node, P0, S
**SDK basis:** `POST /{id}/events/respond_to_confirmation`, `POST /{id}/ask_user/answer`.
Extends today's single guarded decision to a batch: each decision is re-read, hash-bound and
fingerprint-bound before writing, results are per item (accepted / stale / mismatch / error), and
a replay is refused client-side. **Acceptance:** a stale or cross-server decision can never be
applied, even in a batch.

### 4. Fan-out Dispatcher - Node, P0, M
**SDK basis:** `POST /api/conversations` per selected connection, tags, search.
Runs one task (or a list) across many conversations/servers with a concurrency limit, tags each
run, and returns a table of `{conversationId, fingerprint, server}` for later collection.
**Acceptance:** N parallel runs across 2+ servers, no shared state, deterministic mapping back
to each credential.

### 17. Production runtime baseline - Config, P0, S
**SDK basis:** server settings (`OH_SECRET_KEY`, `OH_SESSION_API_KEYS_*`, CORS), `/server_info`.
Stable secret key, rotated session keys, TLS/WSS reverse proxy for `/api/*` and `/sockets/*`,
version pinning, `ask_user` enabled only with a human path, persistence volumes. **Acceptance:**
the deployment guide is applied to `n8n.gccssofia.com`'s Agent Server and the preflight script
passes.

### 18. Budget & guardrail defaults - Config, P0, S
**SDK basis:** `max_budget_per_run`, `max_iterations`, `stuck_detection`, `confirmation_policy`,
`security_analyzer`, `tool_concurrency_limit`.
Per-template defaults enforced by the runner nodes: always-confirm for destructive tools, budget
and iteration caps, stuck detection on, LLM security analyzer for risky tools. **Acceptance:**
no unattended run can exceed its cap or silently bypass confirmation.

## Wave 2 - orchestration

### 5. Server Pool Router - Node, P1, S
**SDK basis:** `GET /health`, `GET /server_info`, `GET /api/conversations/count`.
Selects a healthy server credential for a task (round robin / least busy / healthy-only) and
returns the chosen credential name and fingerprint. **Acceptance:** a dead server is skipped
without affecting the others.

### 6. Trigger v2 (resume cursor, multi-conversation) - Node, P1, M
**SDK basis:** `/sockets/events/{conversationId}`, event ids, `events/search` backfill.
Watches several conversations per node, filters by kind and tool, batches events, and resumes
from a stored cursor with REST backfill after reconnects. **Acceptance:** no gaps after a
deliberate disconnect; dedupe survives restarts.

### 7. Sub-agent Orchestrator - Node, P1, M
**SDK basis:** `POST /{id}/children`, `parent_conversation_id`, `sub_conversation_ids`, `GET /{id}`.
Starts child conversations with worktree/shared isolation, tracks the tree, collects final
responses per child and a merged summary. **Acceptance:** a parent task fans out to 3 children
and aggregates their results.

### 8. Goal Driver - Node, P1, S
**SDK basis:** `POST /{id}/goal`, `POST /{id}/goal/resume`, `POST /{id}/goal/stop`.
Runs an open-ended goal with checkpoints, resumes after a human decision, stops on budget or
deadline. Raw ops exist; this is the composed driver with state output.

### 9. MCP Server Manager + OAuth - Node, P1, M
**SDK basis:** `POST/PATCH/DELETE /api/settings/mcp/{key}`, `POST /api/mcp/test`,
`/api/mcp/oauth/start`, `/status/{job}`, `/callback/{job}`.
Manages MCP servers with typed JSON (secrets stay in the typed field), tests them, and completes
the OAuth flow with a polling loop. **Acceptance:** a real OAuth MCP server can be added, tested
and used by a conversation.

### 10. Secrets & Key Ring - Node, P1, S
**SDK basis:** `PUT/GET/DELETE /api/settings/secrets`, conversation `secrets`.
Creates, lists (names only), rotates and deletes server secrets, and injects conversation
secrets without ever returning values to the workflow.

### 11. OpenHands as n8n AI Agent Tool - Node, P1, M
**SDK basis:** conversations API + final response.
An n8n tool node (`supplyData`) so n8n's AI Agent can call an OpenHands conversation as a tool:
delegate a subtask, wait, return the final answer. This makes OpenHands the execution arm of an
n8n agent without adding another agent runtime.

## Wave 3 - depth and operations

### 12. Skills Library - Node, P2, S
**SDK basis:** `POST /api/skills`, `/catalog`, `/installed`, `PATCH/DELETE /installed/{name}`,
`/install`, `/refresh`, `/sync`.
Browse, install, enable and sync skills so agents get capabilities without prompt bloat.

### 13. Workspace Snapshot / Restore - Node, P2, S
**SDK basis:** `GET /api/file/archive`, `/download`, `POST /upload`, `/create_directory`,
runtime archive/download.
Snapshots a workspace to n8n binary data and restores it into another conversation (or server).

### 14. Trajectory & Cost Analyzer - Node, P2, M
**SDK basis:** `GET /api/file/download-trajectory/{id}`, conversation `stats`/`metrics`.
Downloads a trajectory, extracts events, tool calls, token usage and cost per run, and returns a
structured report for dashboards.

### 15. Git Review Reporter - Node, P2, S
**SDK basis:** `git/changes`, `git/diff`, `git/commits`, `git/commits/{sha}/changes`,
`git/repositories/search`, pull-request status.
Collects a review packet (diff, commits, PR state) from a conversation workspace for a human or
another agent.

### 16. Model Router Admin - Node, P2, S
**SDK basis:** `GET/PATCH /{id}/model_router`, `POST /{id}/model_router/routes`, `switch_llm`,
`switch_profile`, `switch_reasoning_effort`.
Configures routing rules per conversation so cheap models handle easy steps and strong models
handle hard ones.

### 19. LLM profiles & provider connections - Config, P1, M
**SDK basis:** `agent-profiles`, `profiles`, `llm/provider-connections`, `llm/models`,
`llm/providers`.
Keeps model keys on the server (profiles/provider connections) and exposes only profile names to
workflows. Provider-connection CRUD stays out of generic JSON so secrets never reach n8n.

### 20. Observability, audit & retention - Config, P1, M
**SDK basics:** conversation `stats`, `metrics_file`, trajectory download, server logs,
n8n execution history.
Dashboards for runs, cost, failures and pending approvals; approval audit trail; retention and
backup for the conversations/workspace volumes; redaction of logs.

---

## Suggested sequencing

1. **Make autonomy safe:** 17, 18, 2, 3 (baseline, guardrails, inbox, guarded resolution).
2. **Make autonomy run:** 1, 4 (runner loop, fan-out).
3. **Scale and react:** 5, 6, 7, 8, 9, 10, 11.
4. **Depth and operations:** 12, 13, 14, 15, 16, 19, 20.

## Explicitly out of scope

OpenHands Cloud, ACP agents, Canvas, VSCode APIs, experimental Projects, marketplace/plugin
management as a primary surface, and any non-OpenHands agent runtime.
