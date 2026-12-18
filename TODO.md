# Xanifly Roadmap & TODO

## Completed

### 1. Products (`packages/apps/products`)
- [x] Schemas & models: `products`, `product_variants`, `product_categories`, `product_brands`, `product_attributes`, `product_units`
- [x] Pages: All Products, Categories, Brands, Attributes, Units, Reports (`recharts` analytics)
- [x] Product & variant drawer: single/multi-variant editor, attribute presets, per-variant images, bulk fill, SKU & barcode generators, `Cost` / `Selling` / `Regular` pricing
- [x] Productivity UX: Duplicate product, inline Quick Add (Category / Brand / Unit), barcode scanner `Enter` handling & scan-next across variants
- [x] Server-side pagination, search/filters, column visibility toggle, bulk status/delete actions, and multi-format export (`CSV`, `TSV`, `JSON`, `NDJSON`, `SQL`)

### 2. Inventory (`packages/apps/inventory`)
- [x] Schemas & models: `inventory_stocks`, `inventory_movements`, `inventory_transfers`, `inventory_transfer_items`
- [x] Branch-wise stock levels per product variant (`quantity`, `reserved`, `reorderPoint`, `binLocation`)
- [x] Stock In / Stock Adjustment drawer with barcode scan lookup & live preview (`opening`, `stock_in`, `adjustment`, `damage`, `return`)
- [x] Inter-branch stock transfers (Draft, Dispatch, Receive, Cancel with automatic stock adjustments)
- [x] Server-paginated Stock Movements audit log with multi-format export (`CSV`, `TSV`, `JSON`, `NDJSON`, `SQL`)
- [x] Inventory Valuation & Low-Stock Alerts report (`recharts` + 1-click Restock)
- [x] Live branch `Stock` column linked into `Products` table

---

## Upcoming Apps (Recommended Build Order)

### 3. Customers & Suppliers (`packages/apps/customers`, `packages/apps/suppliers`) — Next
- [ ] **Customers**: Customer profiles, phone/address lookup, due/credit & loyalty balances, purchase history
- [ ] **Suppliers**: Vendor directory, payment terms, payable balances, purchase history

### 4. Point of Sale (`packages/apps/pos`)
- [ ] Shared barcode scanner hook (`useBarcodeScanner`) + camera scan (`BarcodeDetector` / fallback)
- [ ] Fast counter checkout & cart (variant selection, quantity, discounts, tax/VAT)
- [ ] Walk-in or customer checkout, split/multi-payment methods, receipt printing
- [ ] Cash register shifts (open/close register, cash drawer summary)
- [ ] Automatic branch stock deduction via `Inventory`

### 5. Orders (`packages/apps/orders`)
- [ ] Online & phone sales order management (create, confirm, pack, ship, deliver, cancel, return)
- [ ] Courier dispatch integration (Steadfast, Pathao, RedX, eCourier) & tracking sync
- [ ] Stock reservation on order confirmation & deduction on dispatch

### 6. Invoices (`packages/apps/invoices`)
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
