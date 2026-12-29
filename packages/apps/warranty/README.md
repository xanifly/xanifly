# `@xanos/warranty` — Warranty Claims & Return Tracking App

Tracks products received from customers or sent to suppliers/service centers under warranty, with expected return deadlines, overdue alerts, printable claim slips, overview analytics, and optional `@xanos/tasks` follow-up integration.

## Exports
- `@xanos/warranty` / `./config` — `AppConfig`, context menu, widgets, AI models/navigation/actions
- `@xanos/warranty/db` — `WarrantyClaimModel`, `WarrantyClaimSchema`, `WarrantyDirection`, `WarrantyStatus`
- `@xanos/warranty/permission` — `warrantyPermission`
- `@xanos/warranty/drawers` — `warrantyDrawers` (`warranty:claim`)

## Permissions (`warrantyPermission`, audience: `organization`)
- `warranty:view` — View overview, warranty claims, supplier returns, and overdue items
- `warranty:manage` — Create, update status, and resolve warranty claims
- `warranty:delete` — Delete warranty claim records

## Database Schema (`packages/apps/warranty/schemas/`)
- `WarrantyClaimSchema` (`warranty_claims`) — Branch-scoped claim record with `claimNo`, `direction` (`customer_claim` | `supplier_send`), `customer`, `supplier`, `order`, `product`, `productName`, `serialNumber`, `quantity`, `issueNote`, `givenDate`, `durationDays`, `expectedReturnDate`, `returnedDate`, `status`, `resolutionNote`, `serviceCost`

## Routes
- `/:org/:branch/warranty/overview` — Overview dashboard with `DateRangeFilter`, 5 sparkline KPI cards (`Total Claims`, `Active Claims`, `Overdue`, `Resolved`, `Service Cost`), status distribution bar chart, and recent claims table
- `/:org/:branch/warranty` — All Claims table with search, direction/status filters, one-click `Returned`, **Print Claim Slip**, and optional **Create Follow-up Task** (when `tasks` app is installed)
- `/:org/:branch/warranty/suppliers` — Active items currently sent to suppliers / service centers
- `/:org/:branch/warranty/overdue` — Open claims past their `expectedReturnDate`

## Widgets
- `warranty:summary` — Dashboard KPI card showing active, overdue, supplier-held, and closed warranty claims (`warranty:view`)
