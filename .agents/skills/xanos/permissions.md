# Permissions & Uninstalled App Access

## 1. Constants & Imports (`xanos/permissions` or `xanos`)
- `ADMIN_PERMISSIONS`: `admin.users:view`, `admin.users:manage`, `admin.rates:manage`, `admin.settings:manage`
- `WORKSPACE_PERM_STATE_KEY`: `"_active_workspace_perm"`
- Wildcards: `"*"` grants everything; `"<scope>:*"` grants all permissions under `<scope>`. Organization owners automatically pass `has(...)`.

## 2. Defining App Permissions (`permission.ts`)
```ts
import { Permission } from "xanos/permissions";

export const myPermission = new Permission({
  app: "my_app",
  audience: "organization", // default; or "admin"
  permissions: [
    { key: "view", label: "View", description: "..." },
    { key: "view_all", label: "View All", description: "..." }, // optional org-wide scope
    { key: "manage", label: "Manage", description: "..." },
    { key: "delete", label: "Delete", description: "..." },
  ] as const,
});
```
Keys without `:` are automatically prefixed with `<app>:` (e.g., `"view"` → `"my_app:view"`).

### `Permission` Instance Methods
| Method | Description |
| --- | --- |
| `definitions()` | Normalized definitions for `AppConfig.permissions` and Settings → Team UI |
| `key(name)` | Returns normalized key (`"<app>:<name>"`) |
| `has(name)` / `hasAny(names)` / `hasAll(names)` | Checks current user access |
| `canAccess()` | Checks installed app + `<app>:view` (or admin access) |
| `map()` | Returns `Record<key, boolean>` |
| `guard(name?, { redirectTo? })` | Route/middleware guard redirecting unauthenticated users or returning `403` |

### Global `permission` Helper & Hook
- `permission.has(key)`, `hasAny`, `hasAll`, `canApp(appId)`, `isAdmin()`, `isOwner()`, `all()`
- `permission.from(granted, { isOwner?, isAdmin?, installedApps? })` → `PermissionChecker`
- `permission.guard({ app?, permission?, audience?, adminOnly?, redirectTo? })`
- Client React hook: `const perms = usePermissions();` (`xanos/hooks`)

## 3. Scoped Views (`view` vs `view_all`)
- When an app exposes both user-scoped and org-wide views (e.g., `tasks`, `ratings`), grant `view` for own items and `view_all` (or `manage`) for all org items.
- Hide org-wide nav items (e.g., `All Tasks`) when neither `view_all` nor `manage` is granted, and scope queries server-side (`myTeamMemberId` or `ratedBy: currentUserId`).

## 4. Dock Visibility vs Internal Cross-App Reuse
- Uninstalling an app removes it from `organization_apps` (`installedApps`), which **hides it from the Dock** (`BranchDock.tsx`, `settings/dock/page.tsx`) and blocks its standalone route (`Permission.guard`).
- **`DrawerHost.tsx` does NOT block uninstalled apps:** Any registered global drawer (`tasks:task`, `ratings:rate`, `customers:create`, `orders:view`, etc.) remains callable internally from other apps.
- **Host-App Permission Overrides:** For drawers reused across apps (`tasks:task`, `ratings:rate`), omit `permission` on the `AppDrawerConfig` entry and accept optional `allowManage` / `allowEdit` props so authorized host-app staff can act even when the shared app is uninstalled from the Dock.
