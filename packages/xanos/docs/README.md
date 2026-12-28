# Xanos API Documentation

Complete reference for every public API exported by the `xanos` core package (`packages/xanos`).

## API Index

| File | API / Module | Import Path |
| --- | --- | --- |
| [auth.md](./auth.md) | `Auth` & Auth Server Actions | `xanos`, `xanos/auth`, `xanos/auth/actions` |
| [db.md](./db.md) | `db`, Schemas, Models & DB Utils | `xanos`, `xanos/db`, `xanos/db/utils` |
| [permissions.md](./permissions.md) | `Permission` & `permission` | `xanos`, `xanos/permissions` |
| [drawer.md](./drawer.md) | `Drawer` & `DrawerHost` | `xanos` |
| [confirm.md](./confirm.md) | `Confirm`, `ConfirmHost` & `SecureConfirmDialog` | `xanos` |
| [team-member.md](./team-member.md) | `TeamMemberFormSheet` & `core:team-member` | `xanos` |
| [notification.md](./notification.md) | `Notification` | `xanos` |
| [print.md](./print.md) | `Print` (WebUSB / Bluetooth / Browser Thermal) | `xanos` |
| [socket.md](./socket.md) | `Socket`, `SocketHost` & `SocketServer` | `xanos`, `xanos/server` |
| [event-bus.md](./event-bus.md) | `createEventBus` | `xanos/server` |
| [mail.md](./mail.md) | `Mail` | `xanos/mail` |
| [hooks.md](./hooks.md) | React Hooks (`useAuth`, `useWorkspace`, `usePermissions`) | `xanos`, `xanos/hooks` |
| [apps.md](./apps.md) | App Registry & `AppConfig` | `xanos`, `xanos/apps`, `xanos/types` |
| [integrations.md](./integrations.md) | Integration Registry & Org Connections | `xanos`, `xanos/integrations` |
| [utils.md](./utils.md) | Shared Utilities | `xanos`, `xanos/utils` |
| [ui.md](./ui.md) | UI Primitives, `Calendar` & Layout Components | `xanos/ui` |
| [ai.md](./ai.md) | Workspace AI, Customer AI & `XanosAI` | `xanos/workspace-ai`, `xanos/customer-ai`, `xanos/xanos-ai`, `xanos/rich-ui-tools` |
| [server.md](./server.md) | `serve`, `defineXanos` & Node Discovery | `xanos/server`, `xanos/config`, `xanos/node` |

## Conventions

- Global action controllers (`Drawer`, `Confirm`, `Socket`, `Notification`, `Print`) and root hosts (`DrawerHost`, `ConfirmHost`, `SocketHost`) are exported from **`xanos`** (not `xanos/ui`).
- Root hosts are mounted once in `packages/xanos/app/user/layout.tsx` (and admin layout where applicable).
- Pure UI components, `Calendar`, `SectionSidebarLayout`, `SectionPageHeader`, and `IntegrationLogo` are exported from **`xanos/ui`**.
- Integrations never import apps; communication flows one-way through `createEventBus`.
