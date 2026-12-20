# `@xanos/suppliers` — Suppliers App

Vendor directory, payment terms, payable balance ledger, and supplier reports.

## Exports (`package.json`)

| Subpath | Source | Purpose |
| --- | --- | --- |
| `@xanos/suppliers` / `./config` | `./config.ts` | `AppConfig` (permissions, widgets, drawers) |
| `@xanos/suppliers/db` | `./db.ts` | `SupplierModel`, `SupplierLedgerModel`, and related types |
| `@xanos/suppliers/permission` | `./permission.ts` | `suppliersPermission` checker |

## Routes (`pages/`)

| Route | File | Description |
| --- | --- | --- |
| `/:org/:branch/suppliers` | `pages/page.tsx` | Suppliers overview & payables summary |
| `/:org/:branch/suppliers/list` | `pages/list/page.tsx` | Full vendor directory (`DataTable`) |
| `/:org/:branch/suppliers/ledger` | `pages/ledger/page.tsx` | Purchase bills & payable settlement ledger |
| `/:org/:branch/suppliers/reports` | `pages/reports/page.tsx` | Supplier reports & exports |

## Database Models & Schemas

- `SupplierModel` (`schemas/SupplierSchema.ts`)
- `SupplierLedgerModel` (`schemas/SupplierLedgerSchema.ts`)

## Permissions

- `view` — View suppliers and ledger
- `create` — Create new suppliers
- `edit` — Edit supplier profiles
- `adjust_balance` — Record bills, payments, and payable adjustments
- `delete` — Delete suppliers

## Global Drawers (`Drawer.open(...)`)

All drawers are registered as pure content inside `xanos` core's `<DrawerHost />` (`drawers.tsx`):

| Action ID | Permission | Description |
| --- | --- | --- |
| `suppliers:create` | `create` | Add a new supplier |
| `suppliers:edit` | `edit` | Edit an existing supplier |
| `suppliers:view` | — | Read-only supplier details |
| `suppliers:payable` | — | Purchase bills & payable settlement ledger |

```ts
import { Drawer } from "xanos";

Drawer.open("suppliers:create", {}, {
  onSuccess: () => reload(),
});
```

## Dashboard Widgets (`widgets.tsx`)

- `supplier_payable_kpi` — Total supplier payable balance KPI card (`1/4`)
