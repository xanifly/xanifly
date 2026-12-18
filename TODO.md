# Xanifly Roadmap & TODO

## Completed

### 1. Products (`packages/apps/products`)
- [x] Schemas & models: `products`, `product_variants`, `product_categories`, `product_brands`, `product_attributes`, `product_units`
- [x] Pages: Overview (`/products` analytics dashboard with KPI sparklines & charts), All Products (`/products/list`), Categories, Brands, Attributes, Units
- [x] Product & variant drawer: single/multi-variant editor, attribute presets, per-variant images, bulk fill, SKU & barcode generators, `Cost` / `Selling` / `Regular` pricing
- [x] Productivity UX: Duplicate product, inline Quick Add (Category / Brand / Unit), barcode scanner `Enter` handling & scan-next across variants
- [x] Server-side pagination, search/filters, column visibility toggle, bulk status/delete actions, and multi-format export (`CSV`, `TSV`, `JSON`, `NDJSON`, `SQL`)

### 2. Inventory (`packages/apps/inventory`)
- [x] Schemas & models: `inventory_stocks`, `inventory_movements`, `inventory_transfers`, `inventory_transfer_items`, `inventory_audits`, `inventory_audit_items`
- [x] Inventory Overview (`/inventory`): Date-range presets & custom range picker, 10 KPI cards with live sparklines, Stock Flow / Category Valuation / Health / Damage charts, and tabbed alerts/activity tables
- [x] Branch-wise stock levels per product variant (`quantity`, `reserved`, `reorderPoint`, `binLocation`) + Printable Restock Sheet + CSV Export
- [x] Stock In / Stock Adjustment drawer with multi-variant batch entry, multi-word product/SKU/barcode search, and loss reasons (`opening`, `stock_in`, `adjustment`, `damage`, `lost`, `expired`, `return`)
- [x] Multi-product Bulk Receive drawer (`BulkReceiveDrawer`) with barcode-scan-to-increment, 1-click "Load Low-Stock Items", per-line qty & cost, and supplier/invoice reference
- [x] Physical Stock Audits (`/inventory/audits`) with category/low-stock/all scope, barcode scan counting, blind count toggle, discrepancy variance calculation, and 1-click reconciliation
- [x] Inter-branch stock transfers (Draft, Dispatch, Receive, Cancel with automatic stock adjustments)
- [x] Server-paginated Stock Movements audit log with direction tabs (`All`, `Stock In`, `Stock Out`), reason column, and multi-format export (`CSV`, `TSV`, `JSON`, `NDJSON`, `SQL`)
- [x] Automatic low-stock & out-of-stock notifications (`NotificationModel`) and live branch `Stock` column linked into `Products` table

---

## Upcoming Apps (Recommended Build Order)

### 3. Customers & Suppliers (`packages/apps/customers`, `packages/apps/suppliers`)
- [x] **Customers**: Schemas (`customers`, `customer_ledger`), directory with segments (`retail`, `wholesale`, `vip`), due/credit & loyalty ledger, bulk actions, and multi-format export
- [x] **Suppliers**: Schemas (`suppliers`, `supplier_ledger`), vendor directory, payment terms & lead times, purchase bill & payable settlement ledger, and multi-format export

### 4. Point of Sale (`packages/apps/pos`)
- [x] Schemas & models: `pos_shifts`, `pos_sales`, `pos_sale_items`
- [x] Fast counter checkout terminal (`/pos`): barcode/SKU `Enter` scan-to-add, category filter, live branch stock badges, mobile cart sheet
- [x] Customer selector (`Walk-in` or registered), flat/`%` discount, automatic Tax/VAT, quick payment buttons (`Cash`, `Card`, `Mobile Banking`, `Due`, `Split`), change calculator & 80mm thermal printable receipt
- [x] Sales History (`/pos/sales`) with receipt reprint & stock/customer refund reversal
- [x] Cash Register Shifts (`/pos/shifts`) with open/close drawer reconciliation and variance tracking
- [x] Automatic branch stock deduction (`InventoryMovementModel` `sale` / `return`) & customer due ledger integration

### 5. Orders (`packages/apps/orders`)
- [x] Schemas & models: `orders`, `order_items` (`source`, `status`, `paymentStatus`, `paymentMethod`, `courierName`, `trackingCode`, `stockReserved`, `stockDeducted`, `posSaleId`)
- [x] Orders Overview (`/orders`): 5 KPI sparkline cards, Revenue by Channel bar chart, Status Mix bars & actionable Fulfillment Queue
- [x] All Orders (`/orders/list`): status tabs, channel filter, search by order # / customer / phone / tracking, pagination, `OrderDrawer` & `OrderDetailDrawer`
- [x] Automatic stock reservation on confirmation, stock deduction on dispatch, stock restoration on cancel/return, printable invoice & WhatsApp updates
- [x] Automatic POS → Orders sync (completed POS sales appear as `delivered` `pos` orders; refunds mark linked order `returned`/`refunded`)

### 6. Invoices (`packages/apps/invoices`) — Next
- [ ] Tax/VAT invoice & quotation generation linked to Orders / POS / Customers
- [ ] Payment tracking (paid, partial, due) & printable/shareable invoice view

### 7. Expenses (`packages/apps/expenses`)
- [ ] Expense categories & branch operating expense entries
- [ ] Attachment receipts & approval/status workflow

### 8. Reports (`packages/apps/reports`)
- [ ] Cross-branch revenue, COGS & gross margin analytics
- [ ] Sales vs Expenses net profit summary, top products, and cashier/branch comparisons

---

## Optional Enhancements (Products Phase 2)
- [ ] CSV / Excel bulk product import with template download
- [ ] Printable barcode labels / price tags (A4 & thermal sticker sizes)
- [ ] Cleanup logic in `products/config.ts` `onUninstall.callback()`
