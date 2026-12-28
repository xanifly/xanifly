# `Notification`

In-app notification service backed by `NotificationModel` (`notifications` table).

**Import:** `import { Notification, type NotificationSendInput, type NotificationSendResult, type NotificationType } from "xanos";`

## Methods

| Method | Signature | Description |
| --- | --- | --- |
| `Notification.send` | `(input: NotificationSendInput) => Promise<NotificationSendResult>` | Sends to org team members filtered by `permission` or explicit `userIds`, including the org owner by default (`includeOwner !== false`). |
| `Notification.toUser` | `(userId: number, input) => Promise<NotificationSendResult>` | Sends directly to a single user (excludes owner unless that user is the owner). |
| `Notification.toOrgAdmin` | `(input) => Promise<NotificationSendResult>` | Sends directly to the organization's main owner/admin. |
| `Notification.toAdmin` | `(input) => Promise<NotificationSendResult>` | Sends to all active platform super-admins (`users.type = "admin"`). |
| `Notification.markRead` | `(id: number) => Promise<{ ok: boolean }>` | Marks a single notification as read (`readAt = new Date()`). |
| `Notification.markAllRead` | `(userId: number, orgId?: number) => Promise<{ ok: boolean }>` | Marks all unread notifications as read for a user (optionally scoped to an org). |
| `Notification.unreadCount` | `(userId: number, orgId?: number) => Promise<number>` | Counts unread notifications for a user (optionally scoped to an org). |

## `NotificationSendInput`

- `orgId: number` — Target organization ID
- `branchId?: number | null` — Optional branch ID
- `title: string` — Notification title (max 180 chars)
- `message: string` — Body message (max 1000 chars)
- `href?: string | null` — Optional deep-link URL (`actionUrl`)
- `type?: "info" | "success" | "warning" | "error" | string`
- `permission?: string` — Filter recipients by permission key (supports `*` and `<app>:*`)
- `userIds?: number[]` — Explicit recipient user IDs
- `includeOwner?: boolean` — Defaults to `true`
- `excludeUserId?: number | null` — Skip actor user ID
- `metadata?: Record<string, unknown>` — Extra JSON metadata

## Example

```ts
await Notification.send({
  orgId,
  branchId,
  type: "success",
  title: "New order received",
  message: `Order #${order.number} was placed.`,
  href: `/${orgOid}/${branchBid}/orders`,
  permission: "orders:view",
  excludeUserId: actorId,
});
```
