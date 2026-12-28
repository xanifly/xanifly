# Server, Config & Node APIs

Bootstrapping, Xanix module discovery, and Node-only package loading.

## `serve` (`xanos/server`)

Configures and starts the Express + Xanix + Xansql + WebSocket server.

**Import:** `import serve, { SocketServer, mountSocketServer, createEventBus, type XanosServeOptions, type XanosServeResult } from "xanos/server";`

```ts
import serve from "xanos/server";
import db from "xanos/db";

await serve({
  port: 3000,
  xansql: { enabled: true, db },
  socket: { path: "/ws" }, // or false to disable
  routes: {
    before(app) { /* custom middleware / routes before Xanix router */ },
    after(app) { /* custom routes after Xanix router */ },
  },
});
```

Automatically mounts:
- Uploads handler (`mountUploadsHandler`)
- Xansql bridge (`/api/xansql`)
- Xanix router (`mountXanixRouter`)
- WebSocket relay hub (`mountSocketServer` on `/ws`)
- 404 fallback

Also re-exports `SocketServer`, `mountSocketServer` ([socket.md](./socket.md)), and `createEventBus` ([event-bus.md](./event-bus.md)).

## `defineXanos` (`xanos/config`)

Builds a `XanixConfig` that auto-discovers all `@xanos/*` apps & integrations declared in root `package.json`, mounts their `pages`, `public`, and `api` directories, and injects virtual modules (`virtual:xanos-configs`, `virtual:xanos-models`).

**Import:** `import defineXanos, { type DefineXanosOptions } from "xanos/config";`

```ts
// xanix.config.ts
import { defineXanos } from "xanos/config";

export default defineXanos();
```

## Node Package Discovery (`xanos/node`)

**Import:** `import { discoverXanosPackages, loadXanosPackageModelsNode, type DiscoveredXanosPackage, type XanosPackageKind, type XanosPackageMeta } from "xanos/node";`

| Function | Description |
| --- | --- |
| `discoverXanosPackages(cwd?)` | Scans `package.json` for `@xanos/*` packages and resolves their `config`, `db`, `pages`, `public`, and `api` paths. |
| `loadXanosPackageModelsNode(cwd?)` | Loads all discovered `@xanos/*` `db.ts` files via `jiti` (useful for CLI migration/seed scripts). |
