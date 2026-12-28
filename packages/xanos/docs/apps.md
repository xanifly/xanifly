# App Registry (`xanos/apps`)

Discovery, categorization, sorting, and icon resolution for registered Xanifly apps.

**Import:**
- `import { APP_CATEGORY_LABELS, getAppCategoryLabel, getAppCategoryTabs, getRegisteredApps, resolveAppIcon, sortOrgApps, type RegisteredAppEntry } from "xanos";`
- Same exports available from `xanos/apps`.

## Functions & Constants

| Export | Description |
| --- | --- |
| `APP_CATEGORY_LABELS` | Map of category keys (`sales`, `inventory`, `finance`, `crm`, `hr`, `operations`, `analytics`, `other`) to display labels. |
| `getAppCategoryLabel(category?)` | Formats a category key into its display label. |
| `getAppCategoryTabs(apps)` | Builds ordered category filter tabs from registered apps. |
| `getRegisteredApps(audience?)` | Returns normalized `RegisteredAppEntry[]` filtered by `"organization" \| "admin" \| "both"`. |
| `resolveAppIcon(icon?)` | Returns the app icon component with a fallback icon. |
| `sortOrgApps(apps, businessType?)` | Sorts org apps by relevance for the given business type and configured `order`. |

## `AppConfig` Highlights (`xanos/types`)

Key fields defined in each app's `config.ts`:
- `id`, `name`, `description`, `icon`, `color`, `category`, `audience`, `businessTypes`, `order`, `required`, `badge`
- `permissions: readonly AppPermission[] | Permission`
- `widgets?: readonly AppWidgetConfig[]` — Dashboard widgets (`id`, `title`, `category`, `size`, `defaultEnabled`, `order`, `permission`, `component`)
- `drawers?: Record<string, AppDrawerConfig<any, any>>` — Global pure-content drawers invoked via `Drawer.open("appId:key", ...)`
- `contextMenu?: readonly AppContextMenuItem[]` — Right-click context menu shortcuts (`label`, `icon`, `href`, `drawer`, `permission`, `separatorBefore`)
- `onUninstall?: { message, callback }`
- `appdocs?: ComponentType`
- `ai?: AppAiConfig` — Declarative AI integration (models, navigate, actions, tools)
