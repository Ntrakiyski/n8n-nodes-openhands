# Install into n8n 3.0.0

## Build the package

```sh
npm ci
npm run check:generated
npm test
npm pack        # n8n-nodes-openhands-0.3.3.tgz
```

Inspect the tarball before installing:

```sh
tar -tzf n8n-nodes-openhands-0.3.3.tgz
```

It contains `package.json`, the compiled `dist/` nodes/credentials, `examples/` and `docs/`.
It contains no tests, scripts, tooling or secrets.

## Install into a self-hosted n8n container

```sh
docker cp n8n-nodes-openhands-0.3.3.tgz <n8n-container>:/tmp/
docker exec <n8n-container> sh -c \
  'mkdir -p /home/node/.n8n/nodes && cd /home/node/.n8n/nodes && \
   npm install --omit=dev --legacy-peer-deps --no-audit --no-fund /tmp/n8n-nodes-openhands-0.3.3.tgz'
docker restart <n8n-container>
```

`--legacy-peer-deps` avoids npm trying to compile native peer dependencies inside the n8n image.

Verify the nodes loaded:

```sh
docker exec <n8n-container> n8n export:nodes --output /tmp/nodes.json
docker cp <n8n-container>:/tmp/nodes.json .
python3 -c "import json; print([n['name'] for n in json.load(open('nodes.json')) if 'openhands' in n['name'].lower()])"
```

Expected: `n8n-nodes-openhands.openHands` and `n8n-nodes-openhands.openHandsTrigger`.

## Do not use N8N_CUSTOM_EXTENSIONS

It mounts the folder under the synthetic package name `custom-nodes`, so node types become
`custom-nodes.openHands` and every workflow referring to `n8n-nodes-openhands.openHands` fails
with *Unrecognized node type*. Use the `.n8n/nodes` directory shown above.

## Upgrade / rollback

The previous version stays in `/home/node/.n8n/nodes/node_modules` until npm replaces it.
To roll back, install the previous tarball again and restart. Workflows refer to node types and
parameter names, so keep the major parameter names stable across upgrades.

## Credentials

After import, create **OpenHands Server API** (and optionally **OpenHands LLM API**) credentials
and select them on every node. Examples never contain credential ids or secrets.
