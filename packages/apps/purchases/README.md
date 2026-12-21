# `@xanos/purchases` — Purchases App

> **Status: Incomplete (Planned for Future)**  
> This app is not yet complete and needs to be finished in a future update.

Supplier Purchase Orders (POs), stock receiving (auto-updates branch inventory & logs `InventoryMovement`), Supplier Payable ledger sync, and purchase reports.

## Exports
- `@xanos/purchases` / `./config` — `AppConfig`
- `@xanos/purchases/db` — `PurchaseModel`, `PurchaseItemModel`
- `@xanos/purchases/permission` — `purchasesPermission` (`view`, `create`, `receive`, `delete`)

## Global Drawers (`Drawer.open`)
- `purchases:create` — Create a PO (can receive immediately)
- `purchases:view` — View items, mark received (stock-in + supplier payable sync), delete

## Routes
- `/:org/:branch/purchases` — Overview KPIs & recent POs
- `/:org/:branch/purchases/list` — PO list with status tabs & search
- `/:org/:branch/purchases/reports` — By Supplier & By Status reports
