# Agent Server runtime

Two setups: a disposable server for development/tests and a production setup with persistent
conversations, stable secrets and HTTPS.

## Disposable Agent Server

`docker/docker-compose.disposable.yml` runs the pinned `ghcr.io/openhands/agent-server:1.73.1-python`
image with a session key and a throwaway workspace. It is for contract tests and evaluating the
nodes, not for real work.

```sh
cd docker
OH_SESSION_KEY="$(openssl rand -hex 32)" docker compose -f docker-compose.disposable.yml up -d
# server: http://127.0.0.1:8000
curl http://127.0.0.1:8000/health

# In n8n create an OpenHands Server API credential:
#   Server URL: http://host.docker.internal:8000   (n8n in Docker) or http://127.0.0.1:8000
#   API Key:    the OH_SESSION_KEY value
```

Stop it with `docker compose -f docker-compose.disposable.yml down` (add `-v` to drop the workspace).

## Production Agent Server

`docker/docker-compose.production.yml` keeps conversations and workspaces on named volumes,
requires a stable `OH_SECRET_KEY` (it encrypts stored LLM keys and secrets), and binds to
loopback so a reverse proxy can terminate TLS. Put it on the same private network as n8n.

```sh
cd docker
cp .env.example .env   # fill in placeholders, never commit it
docker compose -f docker-compose.production.yml up -d
```

Required settings:

| Variable | Meaning |
| --- | --- |
| `OH_SECRET_KEY` | Stable encryption key for stored secrets. Never change it after conversations exist. |
| `OH_SESSION_API_KEYS_0` | Session API key used by n8n credentials. Rotate by adding `OH_SESSION_API_KEYS_1`, then removing 0. |
| `OH_ALLOW_CORS_ORIGINS_0` | Your n8n origin when the browser talks to the server directly. |
| `OPENHANDS_WORKSPACE` | Host directory for workspaces. |
| `OPENHANDS_TAG` | Image tag; pin the tested version. |

Reverse proxy: terminate HTTPS, forward `/api/*`, `/sockets/*` (WebSocket upgrade) and
`/server_info`, and keep the server itself reachable only from the proxy and n8n.

## Version pinning

The nodes check `/server_info` against 1.73.1 per selected credential. Use a matching server
image; *Warn Only* exists for migrations and is explicitly unsupported.

## Security notes

- The session key is a full-access credential: treat it like a password, store it only in n8n
  credentials (never in workflow JSON).
- Conversations can execute arbitrary code in their workspace by design. Run the server on an
  isolated host/volume, not on the n8n host filesystem.
- The event WebSocket authenticates with a first frame; do not expose it without TLS.
- Keep `ask_user` ("Decision cards") off unless you have a human approval path.
