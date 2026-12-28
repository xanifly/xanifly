# Permissions (`Permission` & `permission`)

App-scoped and global role/permission checking for server middleware, pages, drawers, and UI components.

**Import:**
- `import { Permission, permission, createPermissionChecker, setActiveWorkspacePermissions, ADMIN_PERMISSIONS, WORKSPACE_PERM_STATE_KEY } from "xanos";`
- Same exports available from `xanos/permissions`.

## Constants

- `ADMIN_PERMISSIONS` — Built-in platform admin definitions:
  - `admin.users:view`
  - `admin.users:manage`
  - `admin.rates:manage`
  - `admin.settings:manage`
- `WORKSPACE_PERM_STATE_KEY` — `"_active_workspace_perm"`

## Defining App Permissions (`Permission` class)

```ts
import { Permission } from "xanos/permissions";

export const ordersPermission = new Permission({
  app: "orders",
  audience: "organization", // default; or "admin"
  permissions: [
    { key: "view", label: "View orders", description: "Browse orders list." },
    { key: "create", label: "Create orders", description: "Create new orders." },
    { key: "delete", label: "Delete orders", description: "Delete orders." },
  ] as const,
});
```

Keys without `:` are automatically prefixed with `<app>:` (e.g. `"view"` → `"orders:view"`).

### `Permission` Methods

| Method | Signature | Description |
| --- | --- | --- |
| `definitions()` | `() => readonly PermissionDefinition[]` | Normalized definitions for `AppConfig.permissions` and Settings → Team UI. |
| `key(name)` | `(name) => string` | Returns full normalized key (e.g. `"orders:create"`). |
| `has(name)` | `(name) => boolean` | Checks if current user has the permission (supports `*` and `<app>:*`). |
| `hasAny(names)` | `(names) => boolean` | True if user has at least one permission. |
| `hasAll(names)` | `(names) => boolean` | True if user has all permissions. |
| `canAccess()` | `() => boolean` | Checks installed app + `<app>:view` (or admin access). |
| `map()` | `() => Record<key, boolean>` | Map of all defined keys to boolean access. |
| `guard(name?, opts?)` | `(name?, { redirectTo? }) => Promise<Response \| void>` | Route/middleware guard redirecting unauthenticated users or returning 403. |

## Global `permission` Helper

- `permission.has(key)` / `hasAny(keys)` / `hasAll(keys)`
- `permission.canApp(appId)`
- `permission.isAdmin()` / `permission.isOwner()`
- `permission.all()`
- `permission.from(grantedPermissions, { isOwner?, isAdmin?, installedApps? })` → `PermissionChecker`
- `permission.guard({ app?, permission?, audience?, adminOnly?, redirectTo? })`

## Low-Level Helpers

- `createPermissionChecker(granted, options)` — Pure checker factory returning `PermissionChecker`.
- `setActiveWorkspacePermissions(snapshot)` — Syncs active org permissions into request state & client snapshot.

Wildcard matching: `"*"` grants everything; `"<scope>:*"` grants all permissions under `<scope>`. Organization owners automatically pass `has(...)` checks.
