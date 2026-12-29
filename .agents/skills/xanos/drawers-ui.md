# Drawers, Confirm, Layouts, DataTables & Theme

## 1. Global Drawers (`Drawer`, `DrawerHost`, `core:team-member`)
**Import from `xanos`:** `import { Drawer, DrawerHost, TeamMemberFormSheet, type DrawerOpenOptions } from "xanos";`
- Methods: `Drawer.open(id, props?, options?)`, `Drawer.close(instanceId?)`, `Drawer.closeAll()`, `Drawer.isOpen(id?)`.
- Size presets: `"sm"` (`max-w-sm`), `"md"` (`max-w-md`), `"lg"` (`max-w-xl`), `"xl"` (`max-w-3xl`), `"full"` (`max-w-[92vw]`), default `max-w-lg`.
- **Built-in core drawer:** `core:team-member` (`TeamMemberDrawer` — 3 tabs: `General`, `Personal & ID`, `Address & Emergency`, plus 2-step `AppPermissionCards` when login access is enabled).
- **Pure-content rule:** App drawers must NOT wrap content in `<Sheet>` / `<SheetContent>` — `<DrawerHost />` owns the sheet.
- **Header/Footer primitives:** `DrawerHeader`, `DrawerBody`, `DrawerFooter`, `DrawerTitle` are NOT exported from `xanos/ui`; build them with `div` + `border-b` / `border-t` + `ScrollArea`.
- Set `hideHeader: true` and `showCloseButton: false` on `AppDrawerConfig` for custom colored headers (e.g., `tasks:task`).
- Prefer a single unified right-side drawer over separate modal dialogs.

## 2. Confirmations (`Confirm` & `SecureConfirmDialog`)
**Import from `xanos`:** `import { Confirm, ConfirmHost, SecureConfirmDialog } from "xanos";`
- `Confirm.open(options)` → `Promise<boolean>`
- `Confirm.danger(options)` → destructive shorthand (`variant: "destructive"`)
- `Confirm.password(options)` → server-verified password check via `POST /api/auth/verify-password`
- `Confirm.typeWord({ confirmWord, ... })` → GitHub/Vercel-style word match
- `Confirm.close()`, `Confirm.isOpen()`

## 3. UI Primitives & Layout (`xanos/ui`)
- **Layouts:** `SectionSidebarLayout` & `SectionPageHeader`.
  - **Portal caveat:** `SectionPageHeader` renders `actions` twice (desktop header + mobile portal via `createPortal`). Any stateful popup (`Popover` / `Calendar`) inside `actions` must keep its `open` state inside its own self-contained child component.
- **Calendar:** Supports day (default) and month (`mode="month"`) pickers with year/month drill-down.
- **SelectTrigger:** Supports `onClear` and `clearLabel` props (avoid `__none__` sentinel values).
- **DialogContent:** Defaults to `sm:max-w-md`; pass explicit `sm:max-w-*` when needed.
- **Tables wrapper:** `<div className="min-w-0 overflow-hidden rounded-xl border bg-card">`.
- **Logos:** `IntegrationLogo`, `FacebookLogo`, `InstagramLogo`, `LiveChatLogo`, `MessengerLogo`, `PbxLogo`, `SmsGatewayLogo`, `TelegramLogo`, `WhatsAppLogo`.
- **Exported primitives:** `alert`, `attachment`, `avatar`, `badge`, `bubble`, `button`, `calendar`, `card`, `card-sparkline`, `carousel`, `chart`, `checkbox`, `collapsible`, `data-table`, `dialog`, `dropdown-menu`, `empty`, `input`, `input-group`, `label`, `marker`, `message`, `message-scroller`, `popover`, `scroll-area`, `select`, `separator`, `sheet`, `skeleton`, `switch`, `table`, `tabs`, `textarea`, `toast`, `tooltip`, `trace`.

## 4. Server-Side `DataTable`
- Use `DataTable` + `DataTableColumnHeader` with `manualSorting`, `pagination={{ page, pageSize, totalItems, onPageChange, onPageSizeChange }}`, and `useDebouncedValue(search, 250)`.
- Render full skeletons only on initial load (`isLoading && !data`); keep existing rows visible during reloads/mutations.
- Right-align action menus (`DropdownMenu`) with `w-44`–`w-48` and `whitespace-nowrap`.

## 5. Theme (`packages/xanos/src/styles/globals.css`)
- Light (`:root`): soft gray `--background` (`oklch(0.961 0.005 264)`) + white `--card` (`oklch(1 0 0)`).
- Dark (`.dark`): soft dark slate `--background` (`oklch(0.21 0.006 260)`) + elevated `--card` (`oklch(0.265 0.006 260)`), `--popover` (`oklch(0.275 0.006 260)`).
- Always use semantic tokens (`bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`).
- Toggle dark mode using `setDarkClassInstant` (`packages/xanos/src/lib/theme.ts`) to prevent background transition flicker.
