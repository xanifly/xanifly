# Apps

## Existing (Core CRUD Ready)
- [x] `chat`
- [x] `customers`
- [x] `products`
- [x] `inventory`
- [x] `pos`
- [x] `purchases`
- [x] `suppliers`
- [x] `finance`
- [x] `employees` *(directory, departments, designations, org chart, documents, onboarding/offboarding via `@xanos/tasks`, **leaves, payroll, salary structures, expenses via `@xanos/finance`, performance via `@xanos/reviews`, training & hiring**, widgets — all controlled via granular `employees:*` permissions)*
- [x] `attendance` *(overview with filters & sparkline KPIs, daily check-in/out & staff self-service, confirmation dialogs, shifts, auto late/absent/checkout, conditional leaves fallback, monthly CSV reports, dashboard widgets, payroll & employee drawer integration)*
- [x] `promotions` *(2 pages, 1 schema)*
- [x] `orders` *(core, Finance sync, customer ledger, AI tools, settings guard & README done — courier booking + payment webhook optional future)*
- [x] `shipments` *(core, Finance COD/fee sync, contextMenu, settings guard, AI tool & README done — courier webhook sync optional future)*
- [x] `invoices` *(core, Finance sync + delete reversal, contextMenu, AI tools & README done — payment link + resend email optional future)*
- [x] `warranty` *(overview with sparkline KPIs & status chart, customer claims & supplier warranty returns, 10/15/30d return dates, overdue alerts, printable claim slip, optional `@xanos/tasks` follow-up, dashboard widget & README)*
- [x] `tasks` *(universal task engine: general, follow-ups, inquiries, checklists, today, kanban board & overdue — reusable across all apps)*
- [x] `reviews` *(universal reviews & feedback engine with declarative `AppConfig.apps.reviews` integration)*

## Next Apps
- [ ] `storefront` (online shop / landing page builder)
- [ ] `lms` *(courses, curriculum/modules & lessons, batches, enrollments & progress — reuses `@xanos/products` with `productType: "course"` & `apps.products` config, `@xanos/customers`, `@xanos/orders`, `@xanos/reviews` & `@xanos/tasks`)*
- [ ] `campaigns` (SMS / email / WhatsApp broadcast)
- [ ] `call` *(call logs, dialer, call outcomes/notes, follow-ups via `@xanos/tasks`, linked to `@xanos/customers` & team members — reusable via `AppConfig.apps.call`)*
- [ ] `members` *(members & students management — reuses `@xanos/customers` with `customerType: member | student`, plus `attendance` & `finance`)*
- [ ] `offers` *(special offers, deals & discount bundles)*

## Architecture Conventions
- Every reusable/shared app (`tasks`, `reviews`, `products`, and all upcoming apps) must expose a declarative `AppConfig.apps.<appId>` integration config so host apps can customize behavior, entity types, groups, defaults, and server-side target/rater loaders directly from their own `config.ts` without hardcoding cross-app logic.
