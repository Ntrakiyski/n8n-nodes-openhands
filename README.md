# n8n-nodes-openhands

Native n8n nodes for an OpenHands Agent Server: run and manage agent conversations,
workspaces, events and server capabilities from a workflow. The OpenHands Agent Server
stays the execution engine; this package only talks to its REST API and event socket.

- **OpenHands** node: 133 REST operations across `server`, `conversation`, `interaction`,
  `events`, `workspace` and `capabilities`, plus 15 high-level operations (Run Task and 14
  autonomy operations) for 148 choices in total.
- **OpenHands Trigger** node: one authenticated, reconnecting WebSocket per conversation,
  with several conversations per node, event filters, batching, bounded deduplication and
  resume-from-cursor backfill.
- **Per-node connections**: every node and trigger uses only the `OpenHands Server API`
  credential selected on it. There is no global default server, URL override or fallback.

The main node is also marked `usableAsTool`, so an n8n AI Agent can call it as a tool. There
is no separate tool-only node type.

See [docs/compatibility.md](docs/compatibility.md) for the pinned contract,
[docs/install.md](docs/install.md) for installation, [docs/runtime.md](docs/runtime.md) for
Agent Server setups and [docs/support-matrix.md](docs/support-matrix.md) for every operation
with its runtime status.

## Node types

| Node | What it gives a workflow |
| --- | --- |
| **OpenHands** (`n8n-nodes-openhands.openHands`) | 133 REST operations plus Run Task, Run Task (Autonomous), Fan Out Tasks, Orchestrate Sub-Agents, Drive Goal, Pending Interactions Inbox, Resolve Interactions (Batch), MCP OAuth Flow, Secrets Key Ring, Skills Library, Model Router Admin, Trajectory Analyzer, Workspace Snapshot/Restore, Git Review Packet and Health & Route Check |
| **OpenHands Trigger** (`n8n-nodes-openhands.openHandsTrigger`) | Streams events from one or many conversations over authenticated WebSockets with batching, dedupe and resume-from-cursor backfill |

## How the nodes are built

This package is generated from the API contract rather than hand-maintained operation by
operation:

1. **Contract-first manifest.** `openapi/openapi-1.73.1.json` is the pinned OpenHands Agent
   Server contract, checked against its sha256. `scripts/operations.config.mjs` curates which
   133 operations are exposed and how (binary, multipart, paginated, typed JSON, secret
   fields). `npm run generate` turns that into `src/generated/route-manifest.ts` and
   `docs/support-matrix.md`; `npm run check:generated` fails on unreviewed drift.
2. **One shared request pipeline.** `nodes/OpenHands/transport.ts` owns authentication,
   path/query/body building, safe retries, binary and multipart traffic, error redaction and
   the per-connection server-version cache. `core.ts` holds the run/wait/pending-interaction
   helpers, `autonomy.ts` the high-level orchestration operations and `special.ts` the
   operations with dedicated logic (start conversation, confirmation/ask-user replies,
   secrets, switch LLM). Everything dispatches through a single programmatic `execute()`.
3. **UI from the same manifest.** `nodes/OpenHands/properties.ts` renders Resource and
   Operation selectors and each operation's typed fields from the manifest, then adds the
   curated autonomous and agent-builder fields. One Operation selector uses per-option
   `displayOptions` so n8n's MCP type generator emits one compact definition (~52 KB)
   instead of expanding the node once per operation (~700 KB). Hidden per-resource operation
   metadata keeps n8n's Actions catalog populated without being part of that definition.
4. **Two node types, one credential each.** No runtime dependencies; `n8n-workflow` is the
   only peer dependency. Credentials live in `credentials/` and every node declares exactly
   the server credential it uses.
5. **Official toolchain.** `@n8n/node-cli` provides lint, build, dev and release; the ESLint
   config is the untampered two-line default, `n8n.strict` is on, and
   `.github/workflows/ci.yml` + `publish.yml` run the same gates.

## Credentials

| Credential | Required | Used for |
| --- | --- | --- |
| **OpenHands Server API** | Yes | Server URL, API key (session API key or bearer), version check, timeout, optional inline LLM settings |
| **OpenHands LLM API** | Optional | Standalone inline-agent model key/base URL, kept out of the workflow JSON |

Create as many Server credentials as you have Agent Servers, name them after the server,
and select one independently on every node and trigger. Ids (conversation, event, profile,
workspace) are only valid on the server that created them: Run Task returns a
`connectionFingerprint` and continuation nodes can check it.

## Install (self-hosted n8n)

```sh
npm install
npm run build
npm test
npm pack
```

Then, with the name of your n8n container:

```sh
docker cp n8n-nodes-openhands-0.3.3.tgz <n8n-container>:/tmp/
docker exec <n8n-container> sh -c \
  'cd /home/node/.n8n/nodes && npm install --omit=dev --legacy-peer-deps --no-audit --no-fund /tmp/n8n-nodes-openhands-0.3.3.tgz'
docker restart <n8n-container>
```

Do **not** use `N8N_CUSTOM_EXTENSIONS`: it loads the folder under the synthetic package name
`custom-nodes`, so workflows referring to `n8n-nodes-openhands.openHands` fail with
"Unrecognized node type". Full notes: [docs/install.md](docs/install.md).

### Reuse on another n8n instance

The release tarball is attached to the GitHub release of this repository: download
`n8n-nodes-openhands-<version>.tgz` and run the same three commands above (no build needed).
Install it into every n8n container that executes workflows (main and worker share
`/home/node/.n8n/nodes` on the usual Coolify/Docker setup). Publishing to npm would additionally
enable the n8n Community Nodes UI.

## Run Task

Run Task creates (or reuses) a conversation on the selected server, sends the task, runs it
and waits up to 60 seconds by default (configurable, hard cap 300). It returns
`connectionFingerprint`, `conversationId`, the raw server status, normalized `state`,
`complete`, `waitExhausted`, `finalResponse`, `stats` and `pendingInteraction`.

- Waiting expiry returns the real state with `waitExhausted: true`; it is never reported as
  completion, failure or a server timeout.
- Waiting states (`waiting_for_confirmation`, `waiting_for_user`) end the wait early because
  they need a human. Unknown states are never complete.
- Return Immediately skips the wait. Long continuations use Wait + Get Conversation on the
  same connection.

## Human control

- Confirmation responses and ask-user answers re-read the pending interaction before writing.
  They bind the decision to connection fingerprint, conversation id, interaction/ask id,
  pending status and (for confirmations) the canonical payload hash, and refuse cross-server,
  stale, mismatched or replayed decisions.
- The Agent Server itself has no conditional endpoint: the read/check/write race is narrowed,
  not eliminated. Keep one approver per interaction.
- The trigger only emits events. It never approves, answers or resumes work.
- Never Confirm is an explicit workflow-author choice; Always Confirm is the default.

## Examples

Seven importable, secret-free workflows in [examples/](examples/) (credentials are selected
after import, never stored):

`run-task-with-continuation.json`, `human-confirmation.json`, `ask-user.json`,
`event-trigger.json`, `workspace-artifact-git.json`, `profiled-agent.json`, `two-servers.json`.

Regenerate them with `npm run examples`.

## Development and verification

```sh
npm run generate         # rebuild src/generated/route-manifest.ts + docs/support-matrix.md
npm run check:generated  # fail on unreviewed drift from the vendored OpenAPI
npm run lint             # @n8n/node-cli lint (n8n strict rules)
npm run build            # strict TypeScript build + asset copy
npm test                 # build + 75 mocked node:test cases (no network, no LLM key)
npm run pack:check       # inspect the packed tarball for layout and forbidden artifacts
npm run preflight        # read-only checks against OPENHANDS_URL / OPENHANDS_API_KEY
npm run contract         # gated tests against OPENHANDS_CONTRACT_URL / OPENHANDS_CONTRACT_KEY
```

Unit tests cover routing/auth/redaction, pagination, binary round trips, agent JSON
validation, every normalized run state, stale/replayed approvals, trigger
reconnect/filter/dedupe/close, output modes, MCP schema shape and two-server isolation.

## License

MIT
