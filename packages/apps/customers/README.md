# `@xanos/customers` — Customers App

Customer profiles, due/store-credit/loyalty balances, purchase history ledger, and customer reports.

## Exports (`package.json`)

| Subpath | Source | Purpose |
| --- | --- | --- |
| `@xanos/customers` / `./config` | `./config.ts` | `AppConfig` (permissions, widgets, drawers) |
| `@xanos/customers/db` | `./db.ts` | `CustomerModel`, `CustomerLedgerModel`, and related types |
| `@xanos/customers/permission` | `./permission.ts` | `customersPermission` checker |

## Routes (`pages/`)

| Route | File | Description |
| --- | --- | --- |
| `/:org/:branch/customers` | `pages/page.tsx` | Customers overview & summary |
| `/:org/:branch/customers/list` | `pages/list/page.tsx` | Full customer directory (`DataTable`) |
| `/:org/:branch/customers/ledger` | `pages/ledger/page.tsx` | Due, store credit & loyalty transaction ledger |
| `/:org/:branch/customers/reports` | `pages/reports/page.tsx` | Customer reports & exports |

## Database Models & Schemas

- `CustomerModel` (`schemas/CustomerSchema.ts`)
- `CustomerLedgerModel` (`schemas/CustomerLedgerSchema.ts`)

## Permissions

- `view` — View customers and ledger
- `create` — Create new customers
- `edit` — Edit customer profiles
- `adjust_balance` — Record due payments, credits, and loyalty adjustments
- `delete` — Delete customers

## Global Drawers (`Drawer.open(...)`)

All drawers are registered as pure content inside `xanos` core's `<DrawerHost />` (`drawers.tsx`):

| Action ID | Permission | Description |
| --- | --- | --- |
| `customers:create` | `create` | Create a new customer |
| `customers:edit` | `edit` | Edit an existing customer |
| `customers:view` | — | Read-only customer profile preview |
| `customers:balance` | — | Due, store credit & loyalty ledger adjustment |

```ts
import { Drawer } from "xanos";

Drawer.open("customers:create", { defaultBranchId: branchId }, {
  onSuccess: (customer) => reload(),
});
```

## Dashboard Widgets (`widgets.tsx`)

- `customer_due_kpi` — Outstanding customer dues KPI card (`1/4`)
