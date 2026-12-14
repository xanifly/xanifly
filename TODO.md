# Xanifly — Task Roadmap

## User Workspace (`root/user/`)
- [ ] **Branch Management (`/[org]/[branch]/settings`)**
  - [ ] Branch list, edit branch info, set default/main branch, activate/deactivate branches
  - [ ] Update branch-level contact info, timezone, and address
- [ ] **Team & Invitations (`OrganizationInvitationSchema` + `Mail.sendOrganizationInvitation`)**
  - [ ] Invite team member by email/phone with branch assignment and granular app permissions
  - [ ] Send invitation emails using `OrganizationInvitationEmail` (`src/lib/Mail`)
  - [ ] Manage active team members: edit permissions, switch branch assignment, suspend/remove member
  - [ ] Public/token invitation accept route for emailed invite links
- [ ] **Wallet & Usage Billing (`WalletSchema`, `WalletTransactionSchema`, `UserUsageSchema`)**
  - [ ] Wallet balance & transaction history view for users
  - [ ] Usage breakdown (DB operations, AI usage, 15-minute billing cycles)
- [ ] **Form Validation & Cleanup**
  - [ ] Migrate remaining auth & settings forms (`src/auth/actions.ts`, `root/public/page.tsx`, `root/public/signup/page.tsx`) to `xanv` (`xv`)

## Business Apps (`apps/`)
- [ ] **Products App (`apps/products/`)**
  - [ ] Product schema/models and CRUD UI (list, search, create, edit, delete gated by `perm.has(...)`)
- [ ] **Core Business Modules**
  - [ ] Inventory / Stock per branch
  - [ ] POS / Sales & Invoices
  - [ ] Customers & Suppliers / CRM
  - [ ] Orders, Purchases, Expenses, Accounting, HRM, Reports (based on `BUSINESS_TYPES` apps)

## Admin Console (`root/admin/`)
- [ ] **Users & Permissions (`admin.users:view`, `admin.users:manage`)**
  - [ ] Platform user directory, verification status, user type (`admin`/`user`), status control (`active`/`suspended`)
  - [ ] Assign granular `ADMIN_PERMISSIONS` to admin accounts
- [ ] **Usage Rates & Wallet Supervision (`admin.rates:manage`)**
  - [ ] Global & per-user rate overrides (`UserRateSchema`)
  - [ ] Manual wallet credit/top-up & transaction ledger view
- [ ] **Organizations & Audit Logs**
  - [ ] Platform-wide organization & branch overview
  - [ ] Audit log viewer (`AuditLogSchema`)
  - [ ] Functional Admin System Settings (`AdminSettings.tsx`)

## Auth & Framework Polish
- [ ] Connect Google & Facebook OAuth callbacks to `Auth.login({ mode: "social", ... })`
- [ ] Update `xanix` client router (`navigate.js` / `utils.js`) for dynamic `:param` routes (`/:org/:branch/settings`, `/:org/:branch/products`) so navigation works without full page reload
- [ ] Update `UserSchema` password hashing once `xansql` `XQL.password()` update lands
