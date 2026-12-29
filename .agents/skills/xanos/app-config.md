# `AppConfig` & Declarative `apps.*` Integrations

Full field reference: `packages/xanos/docs/config.md`  
Source types: `packages/xanos/src/types/app.ts`  
Registry: `packages/xanos/src/lib/appRegistry.ts`

## Standard `config.ts` Fields
- `type?: "app"`
- `id`, `name`, `description`, `icon`, `color`, `category`, `audience` (`"organization" | "admin" | "both"`)
- `businessTypes?: readonly string[]`, `order?: number`, `required?: boolean`, `badge?: string`
- `onUninstall?: { message, callback }`, `appdocs?: ComponentType`
- `permissions: Permission | readonly AppPermission[]`
- `widgets?: readonly AppWidgetConfig[]` (`id`, `title`, `category`, `size`, `defaultEnabled`, `order`, `permission`, `component`)
- `drawers?: Record<string, AppDrawerConfig>` (`title`, `description`, `size`, `className`, `hideHeader`, `showCloseButton`, `permission?`, `component`)
- `contextMenu?: readonly AppContextMenuItem[]` (`label`, `icon`, `href`, `drawer`, `permission`, `separatorBefore`)
- `apps?: AppIntegrationsConfig`
- `ai?: AppAiConfig` (see [ai-system.md](./ai-system.md))

## Declarative `AppConfig.apps.<targetAppId>` Pattern
Shared/universal apps stay app-agnostic and read `getRegisteredApps()` (`xanos/apps`) dynamically at runtime:
```ts
const consumers = getRegisteredApps().filter((app) => Boolean(app.apps?.<targetAppId>));
```
Consuming apps declare lightweight metadata & optional server-side search loaders inside their own `config.ts`:
```ts
apps: {
  ratings: {
    entityType: "employee",
    label: "Employee",
    defaultCriteria: ["Quality", "Communication", "Punctuality"],
    loadTargets: ({ orgId, search }) => loadActiveEmployeeTargets(orgId, search),
    loadRaters: ({ orgId, search }) => loadRaterOptions(orgId, search),
  },
  tasks: {
    entityType: "employee",
    label: "Employee",
    defaultType: "checklist",
    groups: [
      { key: "onboarding", label: "Onboarding", color: "emerald" },
      { key: "offboarding", label: "Offboarding", color: "rose" },
    ],
  },
}
```
- **Keep `config.ts` light:** Only metadata + lightweight async loaders (never heavy UI components).
- **Document per shared app:** Keep `packages/xanos/docs/config.md` generic; document each shared app's exact `apps.<id>` options inside `packages/apps/<id>/README.md`.
