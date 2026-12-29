# Launch Timeline

**Created:** Dec 29, 2026, 10:47 PM  
**Pace:** Part-time / Evenings after office (~1–2 hours per day)  
**Target MVP Go-Live (V1.0):** Feb 20 – Feb 26, 2027 (~8 weeks)

## Already Ready (Core Apps)
- `chat`, `customers`, `products`, `inventory`, `pos`, `purchases`, `suppliers`, `finance`, `employees`, `attendance`, `promotions`, `tasks`, `ratings`

---

## Phase 1: MVP Go-Live (Dec 30, 2026 → Feb 26, 2027)

| Dates | Duration | Phase | Deliverables |
|---|---|---|---|
| **Dec 30, 2026 – Jan 12, 2027** | 2 weeks | Remaining Core Apps | `orders` (courier booking + payment webhook), `shipments` (courier webhook sync), `invoices` (payment link + resend email), `warranty` (final audit) |
| **Jan 13 – Jan 26, 2027** | 2 weeks | Auth & Security | Google/Facebook login, permission audit across all apps, password confirmation on app uninstall, `onUninstall` cleanup callbacks |
| **Jan 27 – Feb 6, 2027** | ~1.5 weeks | Dashboard & Realtime | Rebuild dashboard widgets from all apps, convert notification polling (`NotificationMenu` 10s check) to realtime, push notifications |
| **Feb 7 – Feb 14, 2027** | ~1 week | Polish & Infra | Collapsible sidebar across all apps, load app view details from config, mobile responsiveness & production DB/server config check |
| **Feb 15 – Feb 19, 2027** | 5 days | Beta Testing | End-to-end testing (POS → Order → Shipment → Finance → Payroll → Attendance), security & backup verification |
| **Feb 20 – Feb 26, 2027** | 1 week buffer | **Live Launch (V1.0)** | Production deploy, bug fixes & live monitoring |

---

## Phase 2: Post-Launch V1.1 (March 2027+)

- **March 2027:** `storefront` (online shop / landing page builder), `campaigns` (SMS / email / WhatsApp broadcast)
- **April 2027:** `call` (call logs, dialer, follow-ups via `@xanos/tasks`), Event Manager (comment/message token discounts & actions)
- **May 2027:** `lms` (courses, modules/lessons, batches, enrollments reusing `@xanos/products`), `members` (reusing `@xanos/customers`, `attendance`, `finance`)
- **Ongoing Polish:** Avatar editor, dock app grouping in edit mode, scheduled chat messages, 6–12 month Facebook message/customer sync, Offer app, `Http` server request helper
