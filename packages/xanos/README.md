# `xanos` — Core Platform Package

Core runtime, database models, authentication, permissions, global UI controllers (`Drawer`, `Confirm`), hooks, app/integration registries, and UI primitives for Xanifly apps.

---

## Package Exports

Defined in `packages/xanos/package.json`:

| Subpath | Source | Purpose |
| --- | --- | --- |
| `xanos` | `./src/index.ts` | Main entry: `db`, models, `Auth`, `Drawer`, `Confirm`, `Permission`, hooks, utils, apps, integrations, types |
| `xanos/db` | `./src/db/index.ts` | Xansql instance, schemas, and core models |
| `xanos/db/utils` | `./src/db/utils.ts` | ID generators & upload URL transformer |
| `xanos/auth` | `./src/auth/index.ts` | `Auth` session API and auth types |
| `xanos/auth/actions` | `./src/auth/actions.ts` | Auth server actions |
| `xanos/permissions` | `./src/permissions.ts` | Permission builder & checker utilities |
| `xanos/hooks` | `./src/hooks/index.ts` | Workspace, auth, and permission React hooks |
| `xanos/ui` | `./src/ui.ts` | shadcn/Base UI components, `SectionSidebarLayout`, `IntegrationLogo` |
| `xanos/utils` | `./src/utils.ts` | `cn`, `orgBranchHref`, relation & category helpers |
| `xanos/apps` | `./src/apps.ts` | App registry helpers |
| `xanos/integrations` | `./src/integrations.ts` | Integration registry & org integration helpers |
| `xanos/config` | `./src/config/index.ts` | Platform configuration |
| `xanos/types` | `./src/types/index.ts` | Shared TypeScript types |
| `xanos/server` | `./src/server/index.ts` | Server utilities |
| `xanos/node` | `./src/node.ts` | Node-only utilities |
| `xanos/mail` | `./src/mail/index.ts` | Email utilities |

---

## Global Action APIs (from `xanos`)

Both `Drawer` and `Confirm` are exported exclusively from **`xanos`** (not `xanos/ui`). Their host components (`<DrawerHost />` and `<ConfirmHost />`) are mounted once at the root in `packages/xanos/app/user/layout.tsx`.

### `Drawer`

Opens registered app drawers inside the single root `<Sheet>` managed by `<DrawerHost />`. Supports **smooth slide-in/out animations**, **multiple stacked drawers**, and automatic **installed-app & permission guards**.

```ts
import { Drawer } from "xanos";

// Open a registered app drawer by "appId:drawerKey"
const instanceId = Drawer.open("products:category", { categories }, {
  title: "New Category",
  description: "Group products under clear categories.",
  size: "md", // "sm" | "md" | "lg" | "xl" | "full"
  onSuccess: (saved) => reloadCategories(),
  onClose: () => console.log("closed"),
});

// Close top-most drawer (or a specific instanceId)
Drawer.close();
Drawer.close(instanceId ?? undefined);

// Close all open stacked drawers
Drawer.closeAll();

// Check if a drawer (or any drawer) is open
Drawer.isOpen("orders:view");
Drawer.isOpen();
```

#### Methods

| Method | Signature | Description |
| --- | --- | --- |
| `Drawer.open` | `(id: string, props?: TProps, options?: DrawerOpenOptions<TResult>) => string \| null` | Pushes a registered `"appId:key"` drawer onto the root stack. Returns `null` if unregistered, app not installed, or missing permission. |
| `Drawer.close` | `(instanceId?: string) => void` | Animates out and removes the top-most drawer (or the specified `instanceId`). |
| `Drawer.closeAll` | `() => void` | Animates out and removes all open drawers. |
| `Drawer.isOpen` | `(id?: string) => boolean` | Checks if a specific drawer ID (or any drawer) is open. |

#### `DrawerOpenOptions<TResult>`

- `title?: string` — Override config title
- `description?: string` — Override config description
- `size?: "sm" | "md" | "lg" | "xl" | "full"` — Drawer width preset
- `hideHeader?: boolean` — Hide the default `<SheetHeader>` when rendering custom header content
- `onSuccess?: (result?: TResult) => void` — Called when the drawer invokes `success(result)`
- `onClose?: () => void` — Called after close animation finishes

#### Registering Drawers in an App (`config.ts`)

App drawers **must return pure content only** (never wrap in `<Sheet>` / `<SheetContent>` — `<DrawerHost />` owns the `<Sheet>`).

```ts
// packages/apps/example/drawers.tsx
import type { AppDrawerComponentProps, AppDrawerConfig } from "xanos";

function CreateExampleContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<{ initialName?: string }, { id: number }>) {
  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      {/* Scrollable body + footer buttons calling close() or success(saved) */}
    </div>
  );
}

export const exampleDrawers: Record<string, AppDrawerConfig<any, any>> = {
  create: {
    title: "Create Example",
    description: "Add a new record.",
    size: "md", // optional: sm | md | lg | xl | full
    permission: "create", // checked as "example.create"
    component: CreateExampleContent,
  },
};
```

```ts
// packages/apps/example/config.ts
import { exampleDrawers } from "./drawers";

export default {
  id: "example",
  // ...
  drawers: exampleDrawers,
};
```

#### Registered App Drawers Across Platform

| App | Actions |
| --- | --- |
| `orders` | `orders:create`, `orders:view` |
| `shipments` | `shipments:create`, `shipments:view` |
| `customers` | `customers:create`, `customers:edit`, `customers:view`, `customers:balance` |
| `suppliers` | `suppliers:create`, `suppliers:edit`, `suppliers:view`, `suppliers:payable` |
| `products` | `products:create`, `products:edit`, `products:view`, `products:category`, `products:brand`, `products:attribute`, `products:unit` |
| `inventory` | `inventory:adjust`, `inventory:transfer`, `inventory:receive`, `inventory:audit` |

---

### `Confirm`

Global promise-based confirmation dialog controller rendered once by `<ConfirmHost />`. Supports smooth open/close animation and built-in async loading state.

```ts
import { Confirm } from "xanos";

// 1. Standard confirmation
const ok = await Confirm.open({
  title: "Save changes?",
  description: "Your changes will be applied immediately.",
  confirmText: "Save",
  cancelText: "Cancel",
});
if (!ok) return;

// 2. Destructive shortcut (red button, default confirmText: "Delete")
const confirmed = await Confirm.danger({
  title: "Delete order?",
  description: "This action cannot be undone.",
});

// 3. Async action with built-in loading spinner
await Confirm.danger({
  title: "Delete product?",
  description: "All variants will be permanently removed.",
  onConfirm: async () => {
    await ProductModel.delete({ where: { id } });
  },
});

// Dismiss programmatically
Confirm.close();
Confirm.isOpen();
```

#### Methods

| Method | Signature | Description |
| --- | --- | --- |
| `Confirm.open` | `(options: ConfirmOptions) => Promise<boolean>` | Opens the confirm dialog and resolves to `true` (confirmed) or `false` (cancelled). |
| `Confirm.danger` | `(options: Omit<ConfirmOptions, "variant">) => Promise<boolean>` | Shorthand with `variant: "destructive"` and default `confirmText: "Delete"`. |
| `Confirm.close` | `() => void` | Programmatically dismisses the active dialog as cancelled. |
| `Confirm.isOpen` | `() => boolean` | Returns whether a confirm dialog is currently open. |

#### `ConfirmOptions`

- `title: string` — Dialog heading
- `description?: string` — Optional supporting message
- `confirmText?: string` — Defaults to `"Delete"` (destructive) or `"Confirm"` (default)
- `cancelText?: string` — Defaults to `"Cancel"`
- `variant?: "default" | "destructive"`
- `onConfirm?: () => void | Promise<void>` — Keeps dialog open with spinner until resolved
- `onCancel?: () => void`

---

### `Socket` (Generic WebSocket Relay)

Global WebSocket client exported from **`xanos`** (backed by `<SocketHost />` mounted once in user/admin layouts and `mountSocketServer` attached to the HTTP server on `/ws`).

Apps do **not** need to pass `orgId` manually — `<SocketHost />` keeps the active `userId`, `orgId`, and `isAdmin` context synced automatically, and the server namespaces and verifies every room (`org:<orgId>:<room>` or `admin:<room>`).

```tsx
import { Socket } from "xanos";

// Join a room (auto-scoped to active orgId, or admin scope in admin layout)
Socket.join("chat:conv:42");

// Emit a generic event into a room
Socket.emit("chat:conv:42", "chat:message_new", { text: "Hello!" });

// Listen for events (returns an unsubscribe callback)
const unsub = Socket.on("chat:message_new", (data, meta) => {
  console.log(meta.rawRoom, data);
});

// Leave room & clean up
unsub();
Socket.leave("chat:conv:42");
```

#### Admin Usage

Admins default to `admin:<room>` inside the admin layout, and can optionally target any org room:

```tsx
Socket.join("system:alerts"); // internally -> admin:system:alerts
Socket.join("chat:conv:42", { orgId: 5 }); // internally -> org:5:chat:conv:42
Socket.emit("chat:conv:42", "chat:message_new", payload, { orgId: 5 });
```

#### Client Methods

| Method | Signature | Description |
| --- | --- | --- |
| `Socket.join` | `(room: string, options?: SocketTargetOptions) => void` | Joins a room (remembered and auto re-joined after reconnect). |
| `Socket.leave` | `(room: string, options?: SocketTargetOptions) => void` | Leaves a previously joined room. |
| `Socket.emit` | `(room: string, event: string, data?: unknown, options?: SocketEmitOptions) => void` | Relays an event to all sockets in that room (`includeSelf` defaults to `false`). |
| `Socket.on` | `<T>(event: string, handler: (data: T, meta: SocketEventMeta) => void) => () => void` | Subscribes to an event (or `"*"` for all events). Returns unsubscribe fn. |
| `Socket.off` | `<T>(event: string, handler: SocketHandler<T>) => void` | Unsubscribes a handler. |
| `Socket.status` | `() => "connected" \| "connecting" \| "offline"` | Returns the current connection state. |
| `Socket.onStatusChange` | `(cb: (status: SocketStatus) => void) => () => void` | Subscribes to connection state changes. |

#### Server API (`xanos/server`)

`serve()` automatically mounts the WebSocket relay hub on `/ws` (configurable via `serve({ socket: { path: "/ws" } })` or disabled with `socket: false`). From webhooks, cron jobs, or API handlers:

```ts
import { SocketServer } from "xanos/server";

SocketServer.emitToOrg(orgId, "chat:inbox", "chat:conversation_updated", { conversationId: 42 });
SocketServer.emitToAdmin("system:alerts", "alerts:new", payload);
SocketServer.emitToScopedRoom("org:1:orders", "orders:created", order);
SocketServer.getRoomSize("org:1:chat:inbox");
```

#### Wire Protocol (Client → Server)

- `{ action: "auth", userId, orgId, isAdmin }` — verified server-side against `UserModel`, `OrganizationModel`, and `UserOrganizationModel` (60s cache)
- `{ action: "join" | "leave", room, orgId?, scope? }`
- `{ action: "emit", room, event, data?, orgId?, scope?, includeSelf? }`
- `{ action: "ping" }` → `{ event: "pong" }`

---

### `createEventBus` (One-Way Integration → App Events)

Server-side typed event bus exported from **`xanos/server`**. Enforces strict one-way dependency: **Integrations never import Apps**.

1. An **integration** creates and exports its own typed bus (e.g. `@xanos/facebook/events`) and calls `emit(...)` after verifying webhooks and resolving `orgId` via `organization_integrations.identifier`:

```ts
import { createEventBus } from "xanos/server";

export interface FacebookEvents {
  message: { orgId: number; branchId: number | null; senderId: string; text: string; /* ... */ };
}

export const Facebook = createEventBus<FacebookEvents>("facebook");
// In webhook handler:
await Facebook.emit("message", payload);
```

2. An **app** imports the integration bus in its server entry (e.g. `@xanos/chat/server`), subscribes to only the events it needs, saves data, and broadcasts live updates via `SocketServer`:

```ts
import { Facebook } from "@xanos/facebook/events";
import { SocketServer } from "xanos/server";

Facebook.on("message", async (msg) => {
  const saved = await saveIncomingMessage(msg);
  SocketServer.emitToOrg(msg.orgId, "chat:inbox", "chat:conversation_updated", {
    conversationId: saved.conversationId,
  });
});
```

3. Import the app's server module once in root `server.ts` (`import "@xanos/chat/server";`) so listeners register on startup.

---

## Auth (`xanos` / `xanos/auth`)

- **`Auth`** — session controller (`Auth.data()`, etc.)
- Types: `AuthUser`, `LoginCredentials`

---

## Permissions (`xanos` / `xanos/permissions`)

- **`ADMIN_PERMISSIONS`**
- **`Permission`** (class) & **`permission`** helper
- **`WORKSPACE_PERM_STATE_KEY`**
- **`createPermissionChecker`**
- **`setActiveWorkspacePermissions`**
- Types: `ActiveWorkspacePermissionState`, `AppPermissionInput`, `PermissionChecker`, `PermissionDefinition`, `PermissionKey`, `PermissionOptions`

---

## Database (`xanos` / `xanos/db`)

Default export and named export: **`db`** (`Xansql` singleton instance).

### Exported Schemas
- `UserSchema`
- `OrganizationSchema`
- `BranchSchema`

### Exported Models
- **Auth:** `UserModel`, `UserProfileModel`, `SocialAccountModel`, `AuthTokenModel`, `UserSessionModel`
- **Organization:** `OrganizationModel`, `OrganizationAppModel`, `BranchModel`, `OrganizationIntegrationModel`, `UserOrganizationModel`, `OrganizationInvitationModel`
- **Billing:** `WalletModel`, `WalletTransactionModel`, `UserUsageModel`, `UserRateModel`
- **System:** `AuditLogModel`, `NotificationModel`

### Database Utilities (`xanos/db/utils`)
- `generateOrgId(): string` — 8-char random ID
- `generateBranchId(): string` — 6-char random ID
- `toPublicUploadUrl(value: unknown): string | null` — Converts stored upload filenames to public `/uploads/...` URLs

---

## Hooks (`xanos` / `xanos/hooks`)

Re-exported from `./src/hooks`:
- `./useAuth`
- `./useWorkspace` (`useWorkspace`, `useUserBranchWorkspace`, etc.)
- `./usePermissions`

---

## App Registry (`xanos` / `xanos/apps`)

- `APP_CATEGORY_LABELS`
- `getAppCategoryLabel`
- `getAppCategoryTabs`
- `getRegisteredApps`
- `resolveAppIcon`
- `sortOrgApps`
- Type: `RegisteredAppEntry`

### `AppConfig` Highlights (`xanos/types`)

- `widgets?: readonly AppWidgetConfig[]` — Dashboard widgets (`id`, `title`, `description`, `category`, `size`, `defaultEnabled`, `order`, `permission`, `component`)
- `drawers?: Record<string, AppDrawerConfig<any, any>>` — Global pure-content drawers invoked via `Drawer.open("appId:key", ...)`

---

## Integrations (`xanos` / `xanos/integrations`)

- `INTEGRATION_CATEGORY_LABELS`
- `disconnectOrgIntegration`
- `fetchOrgIntegrations`
- `findIntegration`
- `getIntegrationCategoryLabel`
- `getIntegrationCategoryTabs`
- `getRegisteredIntegrations`
- `integrationHref`
- `integrationsCatalogHref`
- `resolveBranchNumericId`
- `saveOrgIntegration`
- Type: `ConnectedIntegrationConfig`

---

## Utilities (`xanos` / `xanos/utils`)

- `ACTIVE_CARD_RING_CLASS`
- `cn(...inputs)` — `clsx` + `tailwind-merge`
- `orgBranchHref(orgOid, branchBid)` — Returns `/${orgOid}/${branchBid}`
- `extractRelationId(rawValue)` — Safely extracts numeric ID from relation object or scalar
- `extractOwnerId(rawOwner)` — Alias of `extractRelationId`
- `normalizeCategoryKey(raw)`
- `formatCategoryLabel(raw, labels)`
- `collectCategoryTabs(items, labels, preferredOrder)`

---

## UI Exports (`xanos/ui`)

Layout & Brand:
- `IntegrationLogo`
- `SectionSidebarLayout` (and `SectionPageHeader`, types `SectionSidebarGroup`, `SectionSidebarItem`, `SectionSidebarLayoutProps`)

UI Primitives:
- `alert`, `avatar`, `badge`, `button`, `calendar`, `card`, `card-sparkline`, `chart`, `checkbox`, `data-table`, `dialog`, `dropdown-menu`, `empty`, `input`, `label`, `popover`, `scroll-area`, `select`, `separator`, `sheet`, `skeleton`, `switch`, `table`, `tabs`, `textarea`, `toast`, `tooltip`

> Note: `Drawer`, `DrawerHost`, `Confirm`, `ConfirmHost`, `Socket`, and `SocketHost` are intentionally exported from **`xanos`** (not `xanos/ui`).
