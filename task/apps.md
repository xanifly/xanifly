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

## Next Apps
- [ ] `storefront` (online shop / landing page builder)
- [ ] `reviews` (customer ratings & feedback)
- [ ] `campaigns` (SMS / email / WhatsApp broadcast)
- [ ] `members` *(members & students management — reuses `@xanos/customers` with `customerType: member | student`, plus `attendance` & `finance`)*
