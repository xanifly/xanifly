# `@xanos/invoices` — Invoices & Quotations App

> **Status: Incomplete (Planned for Future)**  
> This app is not yet complete and needs to be finished in a future update. For regular retail/e-commerce orders, the **Orders** app already handles order invoices, payments, and due tracking. This app is intended to be completed later for B2B invoicing, quotations/estimates, non-product service billing, and formal due-date payment workflows.

B2B invoicing, quotations, `Quotation → Invoice` conversion, payment tracking, and printable documents.

## Exports
- `@xanos/invoices` / `./config` — `AppConfig`
- `@xanos/invoices/db` — `InvoiceModel`
- `@xanos/invoices/permission` — `invoicesPermission` (`view`, `create`, `manage`, `delete`)

## Global Drawers (`Drawer.open`)
- `invoices:create` — Create an invoice or quotation
- `invoices:view` — View document, record payment, print, convert quotation to invoice, delete

## Routes
- `/:org/:branch/invoices` — Overview KPIs & document list
- `/:org/:branch/invoices/list` — All invoices & quotations
