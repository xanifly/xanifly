# `@xanos/orders` — Orders App

Unified sales orders (online, phone, Facebook, Instagram, manual, and POS counter sales), status workflows, quick views, cross-app shipment creation, and sales/profit reports.

## Exports (`package.json`)

| Subpath | Source | Purpose |
| --- | --- | --- |
| `@xanos/orders` / `./config` | `./config.ts` | `AppConfig` (permissions, widgets, drawers) |
| `@xanos/orders/db` | `./db.ts` | `OrderModel`, `OrderItemModel`, and order types |
| `@xanos/orders/data` | `./lib/orderData.ts` | Shared order mutations (`updateOrderStatus`, fetchers, range reports) |
| `@xanos/orders/utils` | `./lib/orderUtils.ts` | Status metadata, formatters, and row types |
| `@xanos/orders/permission` | `./permission.ts` | `ordersPermission` checker |

## Dependencies

- `@xanos/customers`
- `@xanos/finance`
- `@xanos/inventory`
- `@xanos/products`
- `@xanos/reviews`
- `@xanos/warranty`

*(Optional runtime integration with `@xanos/shipments` for auto-creating shipments on order confirmation.)*

## Routes (`pages/`)

| Route | File | Description |
| --- | --- | --- |
| `/:org/:branch/orders` | `pages/page.tsx` | Orders overview, KPIs, performance chart & top products/customers |
| `/:org/:branch/orders/list` | `pages/list/page.tsx` | All orders (`DataTable`, tabs, source/branch filters, export) |
| `/:org/:branch/orders/pending` | `pages/pending/page.tsx` | Quick view: pending orders |
| `/:org/:branch/orders/follow-up` | `pages/follow-up/page.tsx` | Quick view: `no_response` / `on_hold` orders |
| `/:org/:branch/orders/confirmed` | `pages/confirmed/page.tsx` | Quick view: confirmed orders ready for shipment |
| `/:org/:branch/orders/returns` | `pages/returns/page.tsx` | Quick view: returned/cancelled orders |
| `/:org/:branch/orders/reports` | `pages/reports/page.tsx` | Sales summary (Tax, Cost, Profit, Margin %), by source, product & branch |
| `/:org/:branch/orders/reviews` | `pages/reviews/page.tsx` | Order delivery, packaging & accuracy reviews (shown when `reviews` is installed) |
| `/:org/:branch/orders/settings` | `pages/settings/page.tsx` | Duplicate detection, rate limiting & order rules (`manage` permission) |

## Database Models & Schemas

- `OrderModel` (`schemas/OrderSchema.ts`) — `source` stored as string (`pos`, `online`, `phone`, `facebook`, `instagram`, `manual`); shipping fields live in `@xanos/shipments`
- `OrderItemModel` (`schemas/OrderItemSchema.ts`)
- `OrderItemSerialModel` (`schemas/OrderItemSerialSchema.ts`) — serial/IMEI tracking per order item

## Cross-App & AI Integrations

- **Finance (`@xanos/finance/ledger`)**: `createOrder`, `updateOrderStatus`, and `deleteOrder` call `await Finance.syncPaid({ sourceApp: "orders", ... })`.
- **Customers (`@xanos/customers/db`)**: Syncs `dueBalance`, `totalSpent`, `ordersCount`, and `CustomerLedgerModel` (`sale_due` / `payment_received`).
- **Warranty (`@xanos/warranty/db`)**: Automatically creates `order_item` warranties when ordered products carry warranty definitions.
- **Reviews (`apps.reviews`)**: Exposes `entityType: "order"` target/rater loaders in `config.ts`.
- **AI Tools (`config.ts`)**: `orders.sales_summary` (workspace), `orders.check_status`, `orders.my_orders`, and `orders.create_order` (customer).

### Order Statuses
`pending`, `no_response`, `on_hold`, `confirmed`, `processing`, `shipped`, `partial_delivered`, `delivered`, `cancelled`, `returned`

> `cancelled` and `returned` are terminal locked states enforced in both UI and `orderData.ts`.

## Permissions

- `view` — View orders and reports
- `create` — Create new orders
- `manage` — Update order statuses, payments, and notes
- `cancel` — Cancel orders
- `delete` — Delete orders

## Global Drawers (`Drawer.open(...)`)

All drawers are registered as pure content inside `xanos` core's `<DrawerHost />` (`drawers.tsx`):

| Action ID | Permission | Description |
| --- | --- | --- |
| `orders:create` | `create` | 2-step order creation drawer |
| `orders:view` | — | Order preview, status control, payment, notes, invoice/receipt & cross-app `Create Shipment` |

```ts
import { Drawer } from "xanos";

Drawer.open("orders:create", { branchId }, {
  onSuccess: (order) => reload(),
});
```

## Dashboard Widgets (`widgets.tsx`)

- `revenue_kpi` — Gross revenue KPI (`1/4`)
- `pending_kpi` — Pending / follow-up orders KPI (`1/4`)
- `performance_chart` — Daily order value vs collected payments chart (`full`)
