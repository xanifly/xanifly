# Finance Ledger, Notifications & Realtime

## 1. Finance Ledger (`@xanos/finance/ledger`)
Every app receiving or spending company money (POS, Orders, Invoices, Payroll, Expense Claims) **must** record entries via `Finance`:
```ts
import { Finance } from "@xanos/finance/ledger";

export type FinanceLedgerEntryInput = {
  orgId: number;
  branchId: number;
  amount: number;
  accountId?: number | null;
  sourceApp?: string | null;
  sourceId?: number | null;
  sourceRef?: string | null;
  paymentMethod?: string | null;
  categoryId?: number | null;
  note?: string | null;
  occurredAt?: Date;
  userId?: number | null;
};

const res = await Finance.recordOut(input); // or Finance.recordIn(input)
if (!res.ok) throw new Error(res.error || "Failed to record transaction.");
```
- `FinanceLedgerResult`: `{ ok: boolean; transactionId?: number; accountId?: number; duplicate?: boolean; error?: string }`.
- Always check `res.ok` before marking the source record as paid.
- Reuse `packages/apps/employees/lib/PayFromAccountDialog.tsx` pattern for account selection before disbursement.

## 2. Notifications (`Notification` from `xanos`)
Backed by `NotificationModel` (`notifications` table).
| Method | Description |
| --- | --- |
| `Notification.send(input)` | Sends to org team members filtered by `permission` or `userIds` (`includeOwner !== false` by default) |
| `Notification.toUser(userId, input)` | Sends to a single user (guard `userId > 0`; non-login staff have `userId: null`) |
| `Notification.toOrgAdmin(input)` | Sends to org owner/admin |
| `Notification.toAdmin(input)` | Sends to all platform super-admins (`users.type = "admin"`) |
| `Notification.markRead(id)` | Marks one notification read |
| `Notification.markAllRead(userId, orgId?)` | Marks all unread notifications read |
| `Notification.unreadCount(userId, orgId?)` | Returns unread count |

Input fields: `orgId`, `branchId?`, `title` (max 180), `message` (max 1000), `href?`, `type?` (`"info" | "success" | "warning" | "error"`), `permission?`, `userIds?`, `includeOwner?`, `excludeUserId?`, `metadata?`.
> Note: `NotificationMenu` currently polls `xansql/rpc`; converting it to realtime is tracked in `task/todo.md`.

## 3. Realtime (`Socket`, `SocketHost` & `SocketServer`)
Generic WebSocket relay hub mounted on `/ws` by `serve()`. Rooms are automatically namespaced as `org:<orgId>:<room>` or `admin:<room>`.
- **Client (`Socket` from `xanos`):**
  - `Socket.join(room, options?)` / `Socket.leave(room, options?)` (auto re-joins on reconnect)
  - `Socket.emit(room, event, data?, options?)` (`includeSelf` defaults to `false`)
  - `Socket.on<T>(event, (data, meta) => void)` → returns unsubscribe function (supports `"*"`)
  - `Socket.off(event, handler)`, `Socket.status()` (`"connected" | "connecting" | "offline"`), `Socket.onStatusChange(cb)`
- **Server (`SocketServer` from `xanos/server`):**
  - `SocketServer.emitToOrg(orgId, room, event, data?)`
  - `SocketServer.emitToAdmin(room, event, data?)`
  - `SocketServer.emitToScopedRoom(scopedRoom, event, data?)`
  - `SocketServer.getRoomSize(scopedRoom)`
