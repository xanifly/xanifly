# `@xanos/inventory` — Inventory App

Multi-branch stock tracking, movements, adjustments, bulk receiving, inter-branch transfers, physical stock audits, and inventory reports.

## Exports (`package.json`)

| Subpath | Source | Purpose |
| --- | --- | --- |
| `@xanos/inventory` / `./config` | `./config.ts` | `AppConfig` (permissions, widgets, drawers) |
| `@xanos/inventory/db` | `./db.ts` | Stock, movement, transfer & audit models and types |
| `@xanos/inventory/date-range` | `./partials/DateRangeFilter.tsx` | Reusable `DateRangeFilter` component and helpers |
| `@xanos/inventory/permission` | `./permission.ts` | `inventoryPermission` checker |

## Dependencies

- `@xanos/products`

## Routes (`pages/`)

| Route | File | Description |
| --- | --- | --- |
| `/:org/:branch/inventory` | `pages/page.tsx` | Inventory overview, KPIs & quick actions |
| `/:org/:branch/inventory/stock` | `pages/stock/page.tsx` | Per-branch stock levels (`DataTable`) |
| `/:org/:branch/inventory/movements` | `pages/movements/page.tsx` | Stock movement audit log |
| `/:org/:branch/inventory/transfers` | `pages/transfers/page.tsx` | Inter-branch stock transfers |
| `/:org/:branch/inventory/audits` | `pages/audits/page.tsx` | Physical stock count & variance reconciliation |
| `/:org/:branch/inventory/labels` | `pages/labels/page.tsx` | Scannable Code 128B barcode label generator & print sheet (`print_labels` permission) |
| `/:org/:branch/inventory/reports` | `pages/reports/page.tsx` | Inventory valuation & movement reports |
| `/:org/:branch/inventory/settings` | `pages/settings/page.tsx` | Reorder point, negative stock & barcode label defaults (`manage_settings` permission) |

## Database Models & Schemas

- `InventoryStockModel` (`schemas/InventoryStockSchema.ts`)
- `InventoryMovementModel` (`schemas/InventoryMovementSchema.ts`)
- `StockTransferModel` (`schemas/StockTransferSchema.ts`)
- `StockTransferItemModel` (`schemas/StockTransferItemSchema.ts`)
- `StockAuditModel` (`schemas/StockAuditSchema.ts`)
- `StockAuditItemModel` (`schemas/StockAuditItemSchema.ts`)

## Permissions

- `view` — View stock, movements, transfers, and audits
- `adjust` — Perform stock adjustments and bulk receive
- `transfer` — Create and manage inter-branch stock transfers
- `audit` — Start physical stock audits and reconcile variances
- `print_labels` — Generate and print barcode sticker sheets
- `manage_settings` — Configure inventory settings and label defaults

## Global Drawers (`Drawer.open(...)`)

All drawers are registered as pure content inside `xanos` core's `<DrawerHost />` (`drawers.tsx`):

| Action ID | Permission | Description |
| --- | --- | --- |
| `inventory:adjust` | `adjust` | Single or batch stock adjustment |
| `inventory:transfer` | `transfer` | Create or manage inter-branch transfer |
| `inventory:receive` | `adjust` | Bulk stock receive |
| `inventory:audit` | `audit` | Start or reconcile a physical stock audit |

```ts
import { Drawer } from "xanos";

Drawer.open("inventory:adjust", { defaultBranchId: branchId }, {
  onSuccess: () => reloadStocks(),
});
```

## Key Utilities (`lib/`)

- `code128.ts` — Zero-dependency Code 128B barcode SVG pattern encoder
- `inventorySettings.ts` — Org inventory defaults (`defaultReorderPoint`, `allowNegativeStock`, `defaultLabelSize`, `labelShowStore`, `labelShowPrice`, `labelShowSku`)

## Dashboard Widgets (`widgets.tsx`)

- `stock_alerts_kpi` — Low stock & out-of-stock alerts KPI (`1/4`)
- `stock_value_kpi` — On-hand retail stock value KPI (`1/4`)
