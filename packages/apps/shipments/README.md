# `@xanos/shipments` — Shipments App

Courier dispatches, parcel tracking, COD collection, delivery status sync with Orders, and shipment reports.

## Exports (`package.json`)

| Subpath | Source | Purpose |
| --- | --- | --- |
| `@xanos/shipments` / `./config` | `./config.ts` | `AppConfig` (permissions, widgets, drawers) |
| `@xanos/shipments/db` | `./db.ts` | `ShipmentModel` and `ShipmentStatus` type |
| `@xanos/shipments/permission` | `./permission.ts` | `shipmentsPermission` checker |

## Dependencies

- `@xanos/orders`
- `@xanos/customers`
- `@xanos/inventory`

## Routes (`pages/`)

| Route | File | Description |
| --- | --- | --- |
| `/:org/:branch/shipments` | `pages/page.tsx` | Shipments overview & active dispatch summary |
| `/:org/:branch/shipments/list` | `pages/list/page.tsx` | Full shipments list (`DataTable`, branch isolation) |
| `/:org/:branch/shipments/reports` | `pages/reports/page.tsx` | Delivery summary, by courier & pending COD reports |

## Database Models & Schemas

- `ShipmentModel` (`schemas/ShipmentSchema.ts`)

### Shipment Statuses & Order Sync
`pending`, `packed`, `dispatched`, `in_transit`, `delivered`, `returned`

- Updating a shipment status automatically calls `@xanos/orders/data`'s `updateOrderStatus()` to keep the linked order, stock, and customer ledger in sync.
- Status guard locks `returned` and allows `delivered` → `returned` only.

## Permissions

- `view` — View shipments and reports
- `create` — Create new shipment dispatches
- `manage` — Edit shipment details and update statuses
- `delete` — Delete shipments

## Global Drawers (`Drawer.open(...)`)

All drawers are registered as pure content inside `xanos` core's `<DrawerHost />` (`drawers.tsx`):

| Action ID | Permission | Description |
| --- | --- | --- |
| `shipments:create` | `create` | Create a new shipment (supports `orderId` pre-selection) |
| `shipments:view` | — | Read-only shipment preview with `Edit Details` toggle |

```ts
import { Drawer } from "xanos";

Drawer.open("shipments:create", { orderId: order.id, branchId: order.branchId }, {
  onSuccess: () => reloadOrders(),
});
```

## Dashboard Widgets (`widgets.tsx`)

- `in_transit_kpi` — In-transit shipments & pending COD KPI (`1/4`)
