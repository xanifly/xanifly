# UI Components (`xanos/ui`)

Shared design-system primitives, layout shells, and brand icons built on **shadcn + Base UI**.

**Import:** `import { Button, Calendar, SectionPageHeader, ... } from "xanos/ui";`

> Global controllers (`Drawer`, `Confirm`, `Socket`, `Notification`, `Print`, `TeamMemberFormSheet`, `SecureConfirmDialog`) are exported from **`xanos`**, not `xanos/ui`.

## Layout & Brand

- `SectionSidebarLayout` & `SectionPageHeader` (types: `SectionSidebarGroup`, `SectionSidebarItem`, `SectionSidebarLayoutProps`)
  - **Important:** `SectionPageHeader` renders `actions` twice (desktop header + mobile portal via `createPortal`). Any stateful popup (e.g. `Popover` / `Calendar`) inside `actions` must keep its `open` state inside its own self-contained child component.
- `IntegrationLogo`
- Platform logos: `FacebookLogo`, `InstagramLogo`, `LiveChatLogo`, `MessengerLogo`, `PbxLogo`, `SmsGatewayLogo`, `TelegramLogo`, `WhatsAppLogo`

## `Calendar` Highlights

Supports both **day** and **month** selection modes with year/month drill-down:

```tsx
// Day picker (default)
<Calendar selected={date} onSelect={setDate} />

// Month picker (e.g. Payroll YYYY-MM)
<Calendar mode="month" selected={monthDate} onSelect={setMonthDate} />
```

## Exported UI Primitives

`alert`, `attachment`, `avatar`, `badge`, `bubble`, `button`, `calendar`, `card`, `card-sparkline`, `carousel`, `chart`, `checkbox`, `collapsible`, `data-table`, `dialog`, `dropdown-menu`, `empty`, `input`, `input-group`, `label`, `marker`, `message`, `message-scroller`, `popover`, `scroll-area`, `select`, `separator`, `sheet`, `skeleton`, `switch`, `table`, `tabs`, `textarea`, `toast`, `tooltip`, `trace`.

## Notable Component Conventions

- **`SelectTrigger`**: supports `onClear` and `clearLabel` props so optional selects never need `__none__` sentinel values.
- **`DialogContent`**: defaults to `sm:max-w-md`; pass explicit `sm:max-w-*` when wider/narrower dialogs are needed.
- **Tables**: wrap in `<div className="min-w-0 overflow-hidden rounded-xl border bg-card">`.
