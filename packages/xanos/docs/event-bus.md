# `createEventBus`

Server-side typed, one-way event bus for decoupling integrations from apps. Backed by `globalThis.__XANOS_EVENT_BUSES__` so emitters and listeners stay connected across SSR chunks and dev HMR reloads.

**Import:** `import { createEventBus, type EventBus, type EventHandler } from "xanos/server";`

## Architecture Rule

**Integrations never import Apps.**
- An integration creates and exports its own typed bus and calls `emit(...)`.
- An app imports the integration bus in its server entry and subscribes with `on(...)`.
- Root `server.ts` imports the app's server module once so listeners register on startup.

## `EventBus<TEvents>` Methods

| Method | Signature | Description |
| --- | --- | --- |
| `on` | `(event: K, handler: EventHandler<TEvents[K]>) => () => void` | Subscribes to a typed event. Returns an unsubscribe callback. |
| `off` | `(event: K, handler: EventHandler<TEvents[K]>) => void` | Unsubscribes a listener. |
| `emit` | `(event: K, payload: TEvents[K]) => Promise<void>` | Runs listeners sequentially with error isolation (one failing listener never breaks webhooks or other apps). |

## Example

```ts
// 1. Integration: packages/integrations/facebook/events.ts
import { createEventBus } from "xanos/server";

export interface FacebookEvents {
  message: { orgId: number; senderId: string; text: string };
}

export const Facebook = createEventBus<FacebookEvents>("facebook");

// In webhook handler:
await Facebook.emit("message", payload);
```

```ts
// 2. App: packages/apps/chat/server.ts
import { Facebook } from "@xanos/facebook/events";
import { SocketServer } from "xanos/server";

Facebook.on("message", async (msg) => {
  const saved = await saveIncomingMessage(msg);
  SocketServer.emitToOrg(msg.orgId, "chat:inbox", "chat:conversation_updated", saved);
});
```
