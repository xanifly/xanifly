# `@xanos/invoices` — Invoices & Quotations App

B2B invoicing, quotations, `Quotation → Invoice` conversion, payment tracking synced with Finance, and printable documents.

*(Optional future enhancements: public payment links & email resend.)*

## Exports
- `@xanos/invoices` / `./config` — `AppConfig`
- `@xanos/invoices/db` — `InvoiceModel`
- `@xanos/invoices/permission` — `invoicesPermission` (`view`, `create`, `manage`, `delete`)

## Dependencies
- `@xanos/customers`
- `@xanos/finance`
- `@xanos/inventory`

## Global Drawers (`Drawer.open`)
- `invoices:create` — Create an invoice or quotation
- `invoices:view` — View document, record payment, print, convert quotation to invoice, delete (reverses Finance)

## Cross-App & AI Integrations
- **Finance (`@xanos/finance/ledger`)**: `createInvoice`, `recordInvoicePayment`, `convertQuotationToInvoice`, and `deleteInvoice` sync via `await Finance.syncPaid({ sourceApp: "invoices", ... })`.
- **AI Tools (`config.ts`)**: `invoices.get_my_invoice` (customer lookup) and `invoices.summary` (workspace status & receivable totals).

## Routes
- `/:org/:branch/invoices` — Overview KPIs & document list
- `/:org/:branch/invoices/list` — All invoices & quotations
