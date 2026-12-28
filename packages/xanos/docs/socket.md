# `Socket`, `SocketHost` & `SocketServer`

Generic real-time WebSocket relay hub with automatic room namespacing (`org:<orgId>:<room>` or `admin:<room>`) and server-side membership verification.

**Import:**
- Client: `import { Socket, SocketHost, type SocketEmitOptions, type SocketEventMeta, type SocketHandler, type SocketScope, type SocketStatus, type SocketTargetOptions } from "xanos";`
- Server: `import { SocketServer, mountSocketServer } from "xanos/server";`

## Client API (`Socket`)

`<SocketHost />` is mounted once at layout level and keeps `userId`, `orgId`, and `isAdmin` synced automatically.

| Method | Signature | Description |
| --- | --- | --- |
| `Socket.join` | `(room: string, options?: SocketTargetOptions) => void` | Joins a room (auto re-joins on reconnect). |
| `Socket.leave` | `(room: string, options?: SocketTargetOptions) => void` | Leaves a joined room. |
| `Socket.emit` | `(room: string, event: string, data?: unknown, options?: SocketEmitOptions) => void` | Relays an event to all sockets in that room (`includeSelf` defaults to `false`). |
| `Socket.on` | `<T>(event: string, handler: (data: T, meta: SocketEventMeta) => void) => () => void` | Subscribes to an event (or `"*"` for all events). Returns unsubscribe callback. |
| `Socket.off` | `<T>(event: string, handler: SocketHandler<T>) => void` | Unsubscribes a listener. |
| `Socket.status` | `() => "connected" \| "connecting" \| "offline"` | Current connection status. |
| `Socket.onStatusChange` | `(cb: (status: SocketStatus) => void) => () => void` | Subscribes to status transitions. |

### Client Example

```ts
Socket.join("chat:conv:42");
Socket.emit("chat:conv:42", "chat:message_new", { text: "Hello!" });

const unsub = Socket.on("chat:message_new", (data, meta) => {
  console.log(meta.rawRoom, data);
});

// Cleanup
unsub();
Socket.leave("chat:conv:42");
```

### Admin Cross-Org Targeting

```ts
Socket.join("system:alerts"); // -> admin:system:alerts
Socket.join("chat:conv:42", { orgId: 5 }); // -> org:5:chat:conv:42
```

## Server API (`SocketServer` from `xanos/server`)

Mounted automatically by `serve()` on `/ws`.

| Method | Signature | Description |
| --- | --- | --- |
| `SocketServer.emitToOrg` | `(orgId: number, room: string, event: string, data?: unknown) => void` | Broadcasts to `org:<orgId>:<room>`. |
| `SocketServer.emitToAdmin` | `(room: string, event: string, data?: unknown) => void` | Broadcasts to `admin:<room>`. |
| `SocketServer.emitToScopedRoom` | `(scopedRoom: string, event: string, data?: unknown) => void` | Broadcasts to an already-scoped room key. |
| `SocketServer.getRoomSize` | `(scopedRoom: string) => number` | Returns connected socket count in a room. |
