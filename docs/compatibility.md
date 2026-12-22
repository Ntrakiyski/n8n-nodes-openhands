# Compatibility

Pinned target: **OpenHands Agent Server 1.73.1** against **n8n 3.0.0**.

## Contract

| Item | Value |
| --- | --- |
| OpenHands SDK / Agent Server / TypeScript contract | 1.73.1 |
| OpenAPI document | `openapi/openapi-1.73.1.json` from the v1.73.1 release artifact |
| OpenAPI sha256 | `08c8720906c9ed6c9669e64a0d0d04012dcf01c6707d044cd42acddeb182f482` |
| Operations in the document | 191 (plus health/LLM-proxy routes not described in OpenAPI) |
| Operations exposed here | 133 curated operations + Run Task |
| n8n nodes API version | 1 |

Version checking is per selected server: `GET /server_info` must report 1.73.1. The credential's
**Version Check** can be set to *Warn Only* as an explicit unsupported mode; strict is the default
and fails fast. Results are cached per connection fingerprint, never globally.

## n8n target

Verified on the official `n8nio/n8n:3.0.0` Docker image (Node.js 26.12.1 in the image, queue
topology: main + worker + task runners). The community node loads through the standard
`/home/node/.n8n/nodes` custom-node directory; both `n8n-nodes-openhands.openHands` and
`n8n-nodes-openhands.openHandsTrigger` appear in `n8n export:nodes`.

## Auth method

Session API key in `X-Session-API-Key` (the Agent Server's documented method for `/api/*`).
The transport also supports `Authorization: Bearer` for JWT deployments, but the credential UI
exposes only the session-key method.

## Runtime evidence

| Check | Result |
| --- | --- |
| Vendored OpenAPI vs live `/openapi.json` | all 191 pinned operations present; 10 extra live routes (health, `/`, `/alive`, `/ready`, `/server_info`, `/v1/models`, `/v1/chat/completions`, `/v1/responses`, app-backend sessions) |
| Read-only endpoints | 14/14 answered (see `docs/runtime-evidence/preflight.json`) |
| `/api/init` | `not-present`: server runs with `deferred_init=False`, endpoint returns 404 by design |
| Contract tests (fake LLM, gated) | 44 operations `verified`, 1 `not-present` (see `docs/runtime-evidence/operation-status.json`) |
| Conversation run | created, ran and finished against a deterministic fake OpenAI-compatible LLM |
| Confirmation reject / approve | 200; the server does **not** reject a replay (returns `{"success": true}`), which is why the node guards decisions client-side |
| Ask user | answer accepted with the ActionEvent id; the server refuses a replay with 400 |
| WebSocket event stream | authenticated first frame accepted; events received |
| File upload/download | multipart upload with `path` query, downloaded bytes matched |
| n8n staging | tarball installed, both nodes exported, a workflow executed successfully through n8n CLI against the live server |

Not verified at runtime: paid-model runs, MCP OAuth against a real provider, canvas/marketplace
APIs (intentionally not exposed), VSCode APIs (not exposed), ACP (not exposed).

## Known server behaviors

- `search bash events` and `batch get events` accept a body on GET requests.
- `ask_user` must be enabled in Settings -> Experimental ("Decision cards") and is only available
  to conversations started after it is enabled.
- `AskUserAnswerRequest.ask_id` is the ask_user **ActionEvent id**, not the tool call id.
- `Agent.tools` entries are tool specs `{ name, params }`; names are the server's registered tool
  names (for example `terminal`, `ask_user`, `file_editor`).
- `respond_to_confirmation` returns success even when nothing is pending; always re-check.
- `events/search` caps `limit` at 100.
