# `AppConfig` Reference (`config.ts`)

Every app package (`packages/apps/<id>/config.ts`) exports an `AppConfig` object as its default export. `xanos` automatically discovers these configs via `virtual:xanos-configs` and exposes them through `getRegisteredApps()` (`xanos/apps`).

Source type definition: `packages/xanos/src/types/app.ts`  
Registry loader: `packages/xanos/src/lib/appRegistry.ts`

---

## Top-Level Fields

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `type` | `"app"` | No | App kind identifier (defaults to `"app"`). |
| `id` | `string` | **Yes** | Unique app slug & route prefix (e.g. `"employees"`, `"tasks"`, `"ratings"`). |
| `name` | `string` | **Yes** | Display name shown in the Dock, Settings, and App Catalog. |
| `description` | `string` | **Yes** | Short summary shown in the App Catalog and app info views. |
| `icon` | `AppIconComponent` | **Yes** | Lucide or React icon component (`({ className }) => ReactNode`). Falls back to `Layers`. |
| `color` | `string` | No | Hex accent color for app icon badges (e.g. `"#0ea5e9"`). |
| `category` | `AppCategory` | No | `"sales" \| "inventory" \| "finance" \| "crm" \| "hr" \| "operations" \| "analytics" \| "other"` (defaults to `"other"`). |
| `audience` | `AppAudience` | **Yes** | `"organization" \| "admin" \| "both"`. |
| `businessTypes` | `readonly string[]` | No | Business types this app is tailored for (e.g. `"retail_ecommerce"`, `"professional_services"`, `"other"`). |
| `order` | `number` | No | Default sort order in Dock and App Catalog (defaults to `100`). |
| `required` | `boolean` | No | Marks app as core/non-uninstallable when `true`. |
| `badge` | `string` | No | Optional badge text shown in catalog cards (e.g. `"Beta"`, `"New"`). |
| `onUninstall` | `AppUninstallConfig` | No | `{ message: string; callback: () => void \| Promise<void> }` confirmation & cleanup hook on uninstall. |
| `appdocs` | `ComponentType` | No | Optional React component rendering in-app documentation. |
| `permissions` | `Permission \| readonly AppPermission[]` | **Yes** | App permission definitions (`new Permission({ app, audience, permissions })`). |
| `widgets` | `readonly AppWidgetConfig[]` | No | Dashboard widgets registered by the app. |
| `drawers` | `Record<string, AppDrawerConfig>` | No | Global drawers opened via `Drawer.open("<appId>:<key>", props, options)`. |
| `contextMenu` | `readonly AppContextMenuItem[]` | No | Right-click / command quick-navigation and drawer shortcuts. |
| `apps` | `AppIntegrationsConfig` | No | Declarative cross-app integrations (`apps: { <appId>: { ... } }`). |
| `ai` | `AppAiConfig` | No | Declarative AI integration (`models`, `navigate`, `actions`, `tools`). |
| `aiTools` | `readonly AiToolDefinition[]` | No | *Deprecated* — prefer `ai.tools`. |

---

## `permissions`
Usually created with `new Permission(...)` from `"xanos/permissions"`:
```ts
export const myAppPermission = new Permission({
  app: "my_app",
  audience: "organization",
  permissions: [
    { key: "view", label: "View", description: "..." },
    { key: "manage", label: "Manage", description: "..." },
    { key: "delete", label: "Delete", description: "..." },
  ] as const,
});
```

---

## `widgets` (`AppWidgetConfig[]`)
Dashboard cards rendered on the branch overview:
- `id`: Unique widget ID (`"<appId>:<widgetKey>"`, e.g. `"tasks:my_tasks"`).
- `title` / `description`: Widget header metadata.
- `category`: `"kpi" | "chart" | "list" | "alert"`.
- `size`: `"1/4" | "1/3" | "1/2" | "2/3" | "full"`.
- `defaultEnabled`: Whether enabled by default on new workspaces.
- `order`: Display order on the dashboard.
- `permission`: Required permission key (e.g. `"tasks:view"`).
- `component`: `({ context }: { context: AppWidgetContext }) => ReactNode` (receives `orgId`, `branchId`, `allowedBranchIds`, `currency`, `dateRange`).

---

## `drawers` (`Record<string, AppDrawerConfig>`)
Registered globally and opened from anywhere via `Drawer.open("<appId>:<drawerKey>", props, options)`.
Note: Uninstalling an app hides it from the Dock, while cross-app drawers remain callable internally.

- `title` / `description`: Default header text.
- `size`: `"sm" | "md" | "lg" | "xl" | "full"`.
- `className`: Custom sheet class override.
- `hideHeader` / `showCloseButton`: Control built-in drawer header chrome (set `hideHeader: true` for custom colored headers).
- `permission`: Optional permission key (`"<key>"` checked as `"<appId>:<key>"`). Omit if the drawer handles host-app overrides (like `allowEdit` / `allowManage`) internally.
- `component`: `({ open, props, close, success }) => ReactNode`.

---

## `contextMenu` (`AppContextMenuItem[]`)
Items shown in the app's context menu:
- `label`: Menu item text.
- `icon`: Lucide icon component.
- `href`: Relative route inside the app (e.g. `"/board"`).
- `drawer`: Global drawer ID (e.g. `"orders:create"`).
- `permission`: Permission key within this app (e.g. `"view"`, `"manage"`).
- `separatorBefore`: Renders a divider above the item.

---

## `apps` (`AppIntegrationsConfig`)
Declarative mechanism allowing any app to plug into and customize shared/universal apps directly from its own `config.ts`, without hardcoding cross-app logic inside the shared app:

```ts
apps: {
  <targetAppId>: {
    // App-specific integration options documented in that shared app's README.md
  },
}
```

- `xanos` collects `cfg.apps` in `getRegisteredApps()` (`xanos/apps`).
- Shared apps read `getRegisteredApps().filter((app) => Boolean(app.apps?.<targetAppId>))` dynamically at runtime.
- See each shared app's own `README.md` for its supported `apps.<targetAppId>` options.

---

## `ai` (`AppAiConfig`)
Connects the app to the workspace AI assistant:
- `models`: Map of XQL models (`{ MyModel }`) exposed for AI queries.
- `navigate`: List of `{ name, url, description }` routes the AI can navigate to.
- `actions`: List of `{ name, description, drawer, parameters? }` actions the AI can trigger.
- `tools`: Optional custom AI tool definitions.

---

## Minimal `config.ts` Example

```ts
import { Star } from "lucide-react";
import type { AppConfig } from "xanos";
import { myPermission } from "./permission";
import { myDrawers } from "./drawers";
import { myWidgets } from "./widgets";
import { MyModel } from "./db";

const config: AppConfig = {
  type: "app",
  id: "my_app",
  name: "My App",
  description: "Short description of what this app does.",
  icon: Star,
  color: "#0ea5e9",
  category: "operations",
  audience: "organization",
  order: 60,
  permissions: myPermission,
  drawers: myDrawers,
  widgets: myWidgets,
  contextMenu: [
    { label: "Overview", icon: Star, href: "/", permission: "view" },
  ],
  apps: {
    // Optional shared-app integrations
  },
  ai: {
    models: { MyModel },
    navigate: [{ name: "my_app_home", url: "/my_app", description: "Overview" }],
    actions: [{ name: "create_item", description: "Open drawer", drawer: "my_app:create" }],
  },
};

export default config;
```
