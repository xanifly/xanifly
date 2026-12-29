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
- [ ] `employees` *(directory, departments, designations, org chart, documents, onboarding, **leaves, payroll, salary structures, expenses, performance, training & hiring** — all controlled via granular `employees:*` permissions)*
- [ ] `attendance` *(standalone daily log & work shifts)*
- [x] `promotions` *(2 pages, 1 schema)*
- [ ] `orders` *(core done — courier booking + payment webhook বাকি)*
- [ ] `shipments` *(core done — courier webhook sync বাকি)*
- [ ] `invoices` *(core done — payment link + resend email বাকি)*
- [ ] `warranty` *(customer claims & supplier warranty returns, 10/15/30d return dates & overdue alerts)*
- [ ] `tasks` *(universal task engine: general, follow-ups, inquiries, checklists, today, kanban board & overdue — reusable across all apps)*
- [x] `ratings` *(universal ratings & feedback engine with declarative `AppConfig.apps.ratings` integration)*

## Next Apps
- [ ] `storefront` (online shop / landing page builder)
- [ ] `lms` *(courses, curriculum/modules & lessons, batches, enrollments & progress — reuses `@xanos/products` with `productType: "course"` & `apps.products` config, `@xanos/customers`, `@xanos/orders`, `@xanos/ratings` & `@xanos/tasks`)*
- [ ] `campaigns` (SMS / email / WhatsApp broadcast)
- [ ] `members` *(members & students management — reuses `@xanos/customers` with `customerType: member | student`, plus `attendance` & `finance`)*

## Architecture Conventions
- Every reusable/shared app (`tasks`, `ratings`, `products`, and all upcoming apps) must expose a declarative `AppConfig.apps.<appId>` integration config so host apps can customize behavior, entity types, groups, defaults, and server-side target/rater loaders directly from their own `config.ts` without hardcoding cross-app logic.
