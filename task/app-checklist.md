# App Completion Checklist

Every app should pass this checklist before being marked `[x]` in `task/apps.md`.

## 1. Core Config (`config.ts`)
- [ ] `id`, `name`, `description`, `icon`, `color`, `category`, `audience`, `businessTypes`, `order` properly set
- [ ] `onUninstall` message and cleanup callback defined
- [ ] Registered in `hasSidebarAppActive` in `packages/xanos/app/user/layout.tsx` (if using `SectionSidebarLayout`)
- [ ] No hardcoded legacy names (e.g. old module prefixes)

## 2. Database & Schemas (`schemas/`, `db.ts`)
- [ ] Proper foreign keys, `.onDelete(...)`, `.index()`, and `.comment("...")` on key columns
- [ ] Branch scoping (`organization` + `branch`) applied where data is branch-specific
- [ ] Queries filter by `organization` and `branch` directly in DB `where` (not just JS post-filtering)
- [ ] Exports models, schemas, and types from `db.ts` and `package.json` (`./db`)
- [ ] No duplicate tables for concepts owned by another app (reuse core `organization_teams`, `EmployeeLeaveModel`, etc.)

## 3. Permissions & Middleware (`permission.ts`, `middleware.ts`)
- [ ] Granular permissions defined (`view`, `manage`, `delete`, plus app-specific keys like `reports`, `payroll`, etc.)
- [ ] Every route folder has `middleware.ts` guarding access (including sub-pages like `/overview`, `/reports`, `/settings`)
- [ ] Sidebar nav items, action buttons, and row menus check permissions properly
- [ ] Regular staff (`!manage`) only see their own data where applicable (never leaking other staff's private records)

## 4. Reusability & Cross-App Integration (`AppConfig.apps.<appId>`)
- [ ] If reusable by other apps, expose declarative `AppConfig.apps.<appId>` config so host apps can customize behavior, entity types, defaults, and loaders without hardcoding logic
- [ ] Any cross-app UI/data integration checks `workspace.org.installedApps.includes("<appId>")` when the dependency app is optional/install-required
- [ ] Uninstalling a reusable app only hides it from the Dock when internal drawers/panels are meant to keep working (or guards cleanly otherwise)

## 5. Drawers (`drawers.tsx`)
- [ ] All create/edit drawers registered in `drawers` config with proper `title`, `description`, `size`, and `permission`
- [ ] Proper form validation, loading state (`saving`), toast feedback, and `success()` callback
- [ ] Uses shared `xanos/ui` pickers/inputs (`TimePicker`, `Calendar`, `Dialog`, `Sheet`, etc.) — no native browser time pickers or hand-rolled modal overlays

## 6. Context Menu & Navigation (`contextMenu`, `pages/layout.tsx`)
- [ ] Sidebar items match real user roles and installed-app conditions
- [ ] Right-click `contextMenu` items have accurate `href`, `icon`, and `permission`
- [ ] No dead links or duplicate entries across sidebar/context menu

## 7. Dashboard Widgets (`widgets.tsx`)
- [ ] Useful KPI/action widgets exported and registered in `config.ts` (`widgets`)
- [ ] Proper `permission`, `size`, `category`, `defaultEnabled`, and `order`
- [ ] Cards handle loading (`Skeleton`), empty state, dark mode, and overflow cleanly without breaking layout
- [ ] Uses branch-scoped `context.branchId` where applicable

## 8. AI Integration (`config.ts` → `ai`)
- [ ] **For Agents / Staff (internal):** `ai.models`, `ai.navigate` (all key routes), and `ai.actions` (common drawers/tasks) configured
- [ ] **For Customers (external):** customer-facing AI tools/capabilities documented or wired if applicable (e.g. order lookup, booking, inquiry, FAQ)

## 9. UI, UX & Responsive Quality
- [ ] Overview page (if any) uses `SectionPageHeader`, filters (`DateRangeFilter`, etc.), `CardSparkline` KPI cards, charts, and activity table
- [ ] List tables follow standard design (`Tabs variant="line"`, clean toolbar, avatar where relevant, right-aligned `...` action menu)
- [ ] Clear, human-readable labels (avoid cryptic short codes like `P/L/A/LV` without tooltips or full words)
- [ ] 12-hour time formatting consistently used across tables, cards, and popups
- [ ] Destructive or critical actions use `Confirm.open` / `Confirm.danger`
- [ ] Proper `Skeleton` loaders, `Empty` states, hover tooltips, and mobile responsiveness

## 10. Documentation & Final Verification
- [ ] `README.md` inside the app folder documents exports, permissions, schemas, routes, widgets, and cross-app rules
- [ ] `./node_modules/.bin/tsc --noEmit` passes with exit code `0`
- [ ] App marked `[x]` in `task/apps.md`
