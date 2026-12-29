---
name: xanos
description: >-
  Complete, detailed architecture, API reference, and conventions for building
  and extending Xanifly (`xanos` core, `packages/apps/*`, and
  `packages/integrations/*`). Use when creating apps or integrations, editing
  `AppConfig` / `apps.*`, writing XQL schemas, wiring permissions, EventBus,
  webhooks, AI tools, Finance ledger, Socket realtime, Mail, Print, drawers, or
  DataTables.
---

# Xanifly (`xanos`) System Skill

Always read the relevant reference file(s) below before editing or building features in that area:

| Topic | File | Covers |
| --- | --- | --- |
| **Xanos Core APIs** | [xanos-core.md](./xanos-core.md) | All `xanos/*` exports, `Auth`, `Hooks`, `Mail`, `Print`, `Utils`, `R2` uploads, `serve`, `defineXanos`, `discoverXanosPackages` |
| **Integrations & EventBus** | [integrations.md](./integrations.md) | All 33 integrations, `IntegrationConfig`, `OrganizationIntegrationModel`, `createEventBus`, webhooks, `server.ts`, creating new integrations |
| **AI System** | [ai-system.md](./ai-system.md) | `workspace-ai`, `customer-ai`, `rich-ui-tools`, `xanos-ai` SDK, `AppAiConfig`, `OrgAiSettings`, Dhaka date helpers |
| **Creating a New App** | [new-app.md](./new-app.md) | Full package boilerplate, `package.json`, symlink, `user/layout.tsx` sidebar registration, `README.md` |
| **AppConfig & `apps.*`** | [app-config.md](./app-config.md) | `AppConfig` fields, `widgets`, `drawers`, `contextMenu`, declarative `AppConfig.apps.<targetAppId>` |
| **Database & XQL** | [database-xql.md](./database-xql.md) | Core DB tables (`auth`/`billing`/`organization`/`system`), `XQL` conventions, `.comment()`, `paginate()`, `organization_teams` |
| **Permissions & Access** | [permissions.md](./permissions.md) | `Permission` class, `ADMIN_PERMISSIONS`, wildcards, `view` vs `view_all`, Dock-hidden vs internal drawers |
| **Drawers, Confirm & UI** | [drawers-ui.md](./drawers-ui.md) | `Drawer` / `core:team-member`, `Confirm` / `SecureConfirmDialog`, `SectionSidebarLayout`, `Calendar`, `DataTable`, theme |
| **Finance, Notify & Realtime** | [finance-notifications-realtime.md](./finance-notifications-realtime.md) | `Finance.recordIn`/`Out`, `Notification` full API, `Socket` & `SocketServer` room scoping |
| **Apps & Roadmap Map** | [apps-map.md](./apps-map.md) | All active apps, shared engines (`tasks`, `ratings`, `finance`), app-to-integration links, planned apps (`lms`, etc.) |

## Core Non-Negotiables
1. **One-Way Integration Dependency:** Integrations (`packages/integrations/*`) **never** import apps. Integrations emit typed events via `createEventBus`; apps subscribe in `packages/apps/<id>/server.ts` and root `server.ts` imports them once on startup.
2. **Dynamic `AppConfig.apps`:** Shared apps (`tasks`, `ratings`, and all future shared apps) stay 100% app-agnostic and read `getRegisteredApps()` dynamically; consuming apps declare `apps: { <appId>: { ... } }` in their own `config.ts`.
3. **Staff Single Source of Truth:** All employee/member references across apps point to `organization_teams.id` (`OrganizationTeamModel`), supporting both login-enabled and non-login staff.
4. **R2-Only Uploads:** All uploaded files live in Cloudflare R2 (no local disk uploads); always transform file/photo fields with `toPublicUploadUrl`.
5. **Type Check & Docs:** Always run `./node_modules/.bin/tsc --noEmit` after edits (must exit `0`), and keep `packages/xanos/docs/*.md` + app `README.md` files aligned.
