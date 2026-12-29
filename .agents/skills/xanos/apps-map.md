# Xanifly Apps & Integration Map

## 1. Universal / Shared Engines
- **`@xanos/tasks`** — Task engine (`tasks`, `task_assignees` → `organization_teams`, `task_subtasks`, `task_comments`), Kanban board (`xandrip`), server-side `DataTable`, `EntityTasksPanel`, `AppConfig.apps.tasks`.
- **`@xanos/ratings`** — Ratings & feedback engine (`ratings`), criteria breakdown, `EntityRatingsPanel`, `AppConfig.apps.ratings` (server-side searchable `loadTargets` & `loadRaters`).
- **`@xanos/finance`** — Accounts, categories, and ledger (`Finance.recordIn` / `Finance.recordOut`).

## 2. Active Business Apps (`packages/apps/`)
- **`employees`** — Built on `organization_teams`; integrates `@xanos/finance` (Payroll & Expense Claims), `@xanos/tasks` (Onboarding & Offboarding), `@xanos/ratings` (Performance & HR Profile Ratings).
- **`attendance`** — Daily staff attendance logs & work shifts.
- **`customers`**, **`suppliers`**, **`products`**, **`inventory`**, **`promotions`**, **`warranty`**
- **`orders`**, **`pos`**, **`purchases`**, **`invoices`**, **`shipments`**
- **`chat`** — Omnichannel inbox (`chat/server.ts` listens to `Facebook`, `Instagram`, `WhatsApp`, `Telegram`, `LiveChat`), call logs, Customer AI handoff, quick actions (`customers:create`, `orders:create`).
- **`social`** — Social media posts & comments (`social/server.ts` listens to `Facebook.on("change")`).

## 3. Integrations (`packages/integrations/` — 33 packages)
- **Messaging (9):** `facebook`, `instagram`, `whatsapp`, `telegram`, `live-chat`, `tiktok`, `sms-gateway`, `email`, `resend`
- **Voice (1):** `pbx`
- **Payments (10):** `bkash`, `nagad`, `sslcommerz`, `aamarpay`, `cod`, `stripe`, `paypal`, `razorpay`, `square`, `paddle`
- **Shipping (12):** `pathao`, `steadfast`, `redx`, `ecourier`, `paperfly`, `dhl`, `fedex`, `ups`, `aramex`, `easypost`, `shippo`, `manual-courier`
- **Webhooks (1):** `custom-webhook`

## 4. Planned Apps (`task/apps.md` & `task/todo.md`)
- **`lms`** — Courses, curriculum (`modules`/`lessons`), `batches`, `enrollments`; reuses `@xanos/products` (`productType: "course"` + `sourceApp` via `apps.products`), `@xanos/customers`, `@xanos/orders`, `@xanos/ratings`, `@xanos/tasks`.
- **`storefront`**, **`campaigns`**, **`members`**.
