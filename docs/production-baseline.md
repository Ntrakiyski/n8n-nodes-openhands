# Production baseline, guardrails, LLM profiles and observability

Items 17-20 of the roadmap. Everything here is a setting of the OpenHands Agent Server or a
default enforced by the nodes; nothing introduces another agent runtime.

## 17. Production runtime baseline

`docker/docker-compose.production.yml` plus these rules:

| Setting | Value | Why |
| --- | --- | --- |
| `OH_SECRET_KEY` | `openssl rand -hex 32`, stable forever | Encrypts stored LLM keys and secrets. Changing it loses them. |
| `OH_SESSION_API_KEYS_0` | `openssl rand -hex 32` | The n8n credential key. Rotate by adding `OH_SESSION_API_KEYS_1`, updating n8n, then removing 0. |
| TLS | reverse proxy in front of `:8000`, `wss` for `/sockets/*` | The WebSocket sends its key in the first frame; never plaintext on a shared network. |
| CORS | `OH_ALLOW_CORS_ORIGINS_0=https://n8n.example.com` | Only needed for browser-direct calls. |
| Version | image pinned to `1.73.1-python` | The nodes check `/server_info` per credential. |
| Volumes | conversations + workspace on named volumes, backed up | Ids and state survive restarts. |
| ask_user | enabled only when a human approval path exists | Decision cards are off by default. |

Check (read only):

```sh
OPENHANDS_URL=https://agent.example.com OPENHANDS_API_KEY=... node scripts/configure-server.mjs
```

Apply the `ask_user` switch after confirming the setting:

```sh
OPENHANDS_URL=https://agent.example.com OPENHANDS_API_KEY=... node scripts/configure-server.mjs --apply --enable=ask_user
```

The output is written to `docs/runtime-evidence/server-baseline.json`.

## 18. Budget and guardrail defaults

These are conversation start fields; the nodes expose them as typed fields.

| Guardrail | Default | Where |
| --- | --- | --- |
| Confirmation policy | `AlwaysConfirm` | Agent collection, Run Task |
| Never Confirm | explicit author choice only | Agent collection |
| `max_budget_per_run` | set per workflow (for example `2`) | Agent collection |
| `max_iterations` | 100 for unattended runs | Agent collection |
| Stuck detection | on (server default) | Start request |
| Security analyzer | LLM analyzer for risky tools | Start request (`security_analyzer`) |
| Tool concurrency | server default, raise deliberately | Advanced Start JSON |

Rules of thumb:

- Unattended runners use `AlwaysConfirm` + a human inbox, or `NeverConfirm` only in disposable workspaces.
- Always set a budget and iteration cap for autonomous loops.
- The Runner and Trigger never auto-approve or auto-answer.

## 19. LLM profiles and provider connections

Keep model keys on the server, not in n8n:

1. Create profiles on the Agent Server (`/api/agent-profiles`, `/api/profiles`) or provider
   connections (`/api/llm/provider-connections`) in the OpenHands UI/API.
2. In n8n select **Agent Source: Server Agent Profile** and pick the profile from the dropdown.
3. Inline mode instead uses the **OpenHands LLM API** credential: the key lives in n8n's
   credential store, never in the workflow JSON.

Provider-connection CRUD is intentionally not exposed as generic JSON fields because its
payloads contain API keys; use the server UI or the typed profile selector.

## 20. Observability, audit and retention

| Concern | How |
| --- | --- |
| Run outcome | Run Task / Runner return `rawStatus`, normalized `state`, `stats`, `finalResponse`. |
| Trajectory | `Trajectory Analyzer` summarizes events, tool calls, tokens and cost; optional trajectory zip as binary. |
| Cost | `stats` per conversation; aggregate in n8n with a Code node or a data table. |
| Approval audit | n8n execution history records which workflow approved or rejected what; the guarded nodes return the interaction id and payload hash. |
| Pending work | `Pending Interactions Inbox` lists cards across conversations; alert when the list is non-empty. |
| Server logs | Agent Server logs; n8n logs. Both can contain prompts: restrict access, and never log credentials. |
| Retention | Conversation/workspace volumes grow forever: back up, then prune old conversations with the Delete Conversation operation. |

Recommended monthly routine: export `operation-status`, back up volumes, delete conversations older
than the retention window, rotate the session key.
