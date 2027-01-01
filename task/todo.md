# Todo

## Core & Next
- [ ] Rebuild dashboard widgets from all apps
- [ ] Make context menu customizable
- [ ] Audit permissions across all apps

## Auth & Profile
- [ ] Add avatar editor
- [ ] Setup Google login
- [ ] Setup Facebook login

## Apps & Dock
- [ ] Load app view details from config on Apps page
- [ ] Redesign and enrich App & Integration doc/detail pages with fuller information (features, setup guide, permissions, AI capabilities, screenshots/previews)
- [ ] Implement `onUninstall` data cleanup callbacks
- [ ] Require password confirmation on app uninstall
- [ ] Add collapsible sidebar across all apps
- [ ] Group dock apps in edit mode

## Features & Apps
- [ ] Build `@xanos/lms` app (courses, modules/lessons, batches, enrollments) reusing `@xanos/products` (`productType: "course"` + `sourceApp`, declarative `apps.products` config), `@xanos/customers`, `@xanos/orders`, `@xanos/ratings`, and `@xanos/tasks`
- [ ] Push notifications
- [ ] Convert notification polling (`NotificationMenu` 10s `xansql/rpc` check) to realtime
- [ ] Scheduled chat messages with automatic notifications
- [ ] Mark shipping paid/unpaid via courier invoice
- [ ] Sync 6–12 months of Facebook messages & customers on connect
- [ ] Build Event Manager app for comment/message token discounts & actions

## Helpers & Config
- [ ] Create `Http` class for server request handling
- [x] Switch `products` (`supplierFilter` / `warrantyFilter`) and other polymorphic filters (`supplier_links`, `warranties`, `ratings`, `tasks`) to `xansql` `in` / `notIn` subqueries once implemented in `xansql`
- [x] Create `useUrlFilters` & `useDataTable` hooks in `xanos/hooks`, wire into `<DataTable>`, and migrate Group 1 (`TasksListView`, `RatingsListView`, `WarrantyListView`)
- [x] Migrate `useDataTable` Group 2: `orders/pages/list`, `pos/pages/sales`, `pos/pages/shifts`, `shipments/pages/list`
- [x] Migrate `useDataTable` Group 3: `products/pages/list`, `categories`, `brands`, `attributes`, `units`
- [x] Migrate `useDataTable` Group 4: `inventory/pages/stock`, `movements`, `transfers`, `audits`
- [x] Migrate `useDataTable` Group 5: `customers/pages/list`, `ledger`, `suppliers/pages/list`, `ledger`
