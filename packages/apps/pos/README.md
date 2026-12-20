# `@xanos/pos` — Point of Sale App

Counter checkout register with barcode search, category sidebar & images, grid/list view toggle (saved in user profile), inline quantity steppers, Hold Cart (Park Sale), keyboard shortcuts, shift tracking, receipts, and POS reports.

> All completed POS sales are written directly to `@xanos/orders` (`OrderModel` with `source: "pos"`).

## Exports (`package.json`)

| Subpath | Source | Purpose |
| --- | --- | --- |
| `@xanos/pos` / `./config` | `./config.ts` | `AppConfig` (permissions) |
| `@xanos/pos/db` | `./db.ts` | `PosShiftModel` and POS payment/discount types |
| `@xanos/pos/permission` | `./permission.ts` | `posPermission` checker |

## Dependencies

- `@xanos/customers`
- `@xanos/inventory`
- `@xanos/orders`
- `@xanos/products`

## Routes (`pages/`)

| Route | File | Description |
| --- | --- | --- |
| `/:org/:branch/pos` | `pages/page.tsx` | POS Register (fixed layout, sidebar categories, Grid/List view, Hold Cart, checkout) |
| `/:org/:branch/pos/sales` | `pages/sales/page.tsx` | POS counter sales (reads `orders` where `source = "pos"`) |
| `/:org/:branch/pos/shifts` | `pages/shifts/page.tsx` | Open/close cash drawer shifts & reconciliation |
| `/:org/:branch/pos/reports` | `pages/reports/page.tsx` | Counter sales, payment method, cashier & shift reports |

## Keyboard Shortcuts (Register)

- `/` — Focus barcode/search input
- `F2` — Open checkout (`Cash`)
- `F4` — Hold (park) current cart
- `F8` — Open Held Carts dialog
- `Esc` — Return from payment step to cart / clear search

## User Preferences

- `user_profiles.preferences.pos.viewMode` (`"grid" | "list"`) — Persisted per user in database (no `localStorage`).
- Held carts are stored per branch in `sessionStorage` (`xanos_pos_held_${orgId}_${branchId}`).

## Database Models & Schemas

- `PosShiftModel` (`schemas/PosShiftSchema.ts`)
- Sales & line items reuse `OrderModel` / `OrderItemModel` from `@xanos/orders/db`.

## Permissions

- `view` — View POS register and sales
- `create` — Process POS sales
- `discount` — Apply flat or percentage discounts
- `shifts` — Open and close cash register shifts
- `refund` — Refund POS sales
