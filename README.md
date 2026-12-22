# n8n-nodes-openhands

Native n8n nodes for an OpenHands Agent Server: run and manage agent conversations,
workspaces, events and server capabilities from a workflow. The OpenHands Agent Server
stays the execution engine; this package only talks to its REST API and event socket.

- **OpenHands** node: 133 operations across `server`, `conversation`, `interaction`, `events`,
  `workspace` and `capabilities`, plus the high-level **Run Task** and 14 autonomy operations
  (autonomous runner, fan-out, sub-agent orchestration, goal driver, interaction inbox/batch
  resolver, MCP OAuth, secrets, skills, model router, trajectory analyzer, workspace snapshot,
  git review, health routing).
- **OpenHands Trigger** node: one authenticated, reconnecting WebSocket per conversation, with
  several conversations per node, event filters, batching, bounded deduplication and
  resume-from-cursor backfill.
- **OpenHands Tool** node: lets an n8n AI Agent delegate subtasks to OpenHands.
- **Per-node connections**: every node/trigger uses only the `OpenHands Server API` credential
  selected on it. There is no global default server, URL override or fallback.

See [docs/compatibility.md](docs/compatibility.md) for the pinned contract, [docs/install.md](docs/install.md)
for installation, [docs/runtime.md](docs/runtime.md) for Agent Server setups and
[docs/support-matrix.md](docs/support-matrix.md) for every operation with its runtime status.
The [roadmap of the next 20 nodes and configs](docs/roadmap-next-20.md) covers the path to a fully
autonomous agentic solution.

## Capabilities in n8n (v0.2.0)

Three node types are installed at once:

| Node | What it gives a workflow |
| --- | --- |
| **OpenHands** | 133 REST operations (server, conversation, interaction, events, workspace, capabilities) plus 19 high-level operations: Run Task, Run Task (Autonomous), Fan Out Tasks, Orchestrate Sub-Agents, Drive Goal, Pending Interactions Inbox, Resolve Interactions (Batch), MCP OAuth Flow, Secrets Key Ring, Skills Library, Model Router Admin, Trajectory Analyzer, Workspace Snapshot/Restore, Git Review Packet, Health & Route Check, Start Conversation, Respond to Confirmation, Answer Ask User, Switch LLM |
| **OpenHands Trigger** | Streams events from one or many conversations over authenticated WebSockets with batching, dedupe and resume-from-cursor backfill |
| **OpenHands Tool** | Makes OpenHands available as a tool to an n8n AI Agent, so the agent can delegate real coding work |

The [next-20 roadmap](docs/roadmap-next-20.md) is implemented in this version: autonomous runner,
fan-out, sub-agent orchestration, goal driver, human inbox, guarded batch resolution, MCP OAuth,
secrets, skills, model router, trajectory analysis, workspace snapshot/restore, git review and
health routing.

## Credentials

| Credential | Required | Used for |
| --- | --- | --- |
| **OpenHands Server API** | Yes (nodes) | Server URL, session API key, version check, timeout |
| **OpenHands LLM API** | Optional | Inline-agent model key/base URL, kept out of the workflow JSON |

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
docker cp n8n-nodes-openhands-0.1.0.tgz <n8n-container>:/tmp/
docker exec <n8n-container> sh -c \
  'cd /home/node/.n8n/nodes && npm install --omit=dev --legacy-peer-deps --no-audit --no-fund /tmp/n8n-nodes-openhands-0.1.0.tgz'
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

## Development

```sh
npm run generate         # rebuild src/generated/route-manifest.ts + docs/support-matrix.md
npm run check:generated  # fail on unreviewed drift from the vendored OpenAPI
npm run preflight        # read-only checks against OPENHANDS_URL / OPENHANDS_API_KEY
npm run contract         # gated tests against OPENHANDS_CONTRACT_URL / OPENHANDS_CONTRACT_KEY
npm test                 # build + mocked unit tests (no network, no LLM key)
```

The vendored contract is `openapi/openapi-1.73.1.json` with its sha256 next to it. Unit tests
cover routing/auth/redaction, pagination, binary round trips, agent JSON validation, every
normalized run state, stale/replayed approvals, trigger reconnect/filter/dedupe/close and
two-server isolation.

## License

MIT
