# Xanos Core APIs & Package Exports

Deep reference for `packages/xanos/` (`"xanos"` package). Core docs live in `packages/xanos/docs/*.md`.

## 1. Package Entry Points (`packages/xanos/package.json`)
| Import Path | Purpose |
| --- | --- |
| `xanos` | Main barrel: `db`, `Auth`, `Confirm`, `SecureConfirmDialog`, `Drawer`, `TeamMemberFormSheet` (`core:team-member`), `Notification`, `Print`, `Socket`, `SocketHost`, `Permission`, `permission`, `hooks`, `utils`, `apps`, `integrations`, `types` |
| `xanos/db` | Singleton `db` (`globalThis.__XANOS_DB__`), core schemas & models |
| `xanos/db/utils` | `generateOrgId()`, `generateBranchId()`, `toPublicUploadUrl(value)` |
| `xanos/node` | Node-only: `discoverXanosPackages(cwd?)`, `loadXanosPackageModelsNode(cwd?)` |
| `xanos/server` | `serve()`, `SocketServer`, `mountSocketServer`, `createEventBus` |
| `xanos/config` | `defineXanos()` for `xanix.config.ts` (auto-discovers `@xanos/*`, injects `virtual:xanos-configs` & `virtual:xanos-models`) |
| `xanos/auth` | `Auth`, `AuthUser`, `LoginCredentials` |
| `xanos/auth/actions` | Server actions: `sendOtpAction`, `sendSignupOtpAction`, `verifySignupOtpAction` |
| `xanos/permissions` | `Permission`, `permission`, `createPermissionChecker`, `setActiveWorkspacePermissions`, `ADMIN_PERMISSIONS` |
| `xanos/hooks` | `useAuth`, `useAuthUser`, `useWorkspace`, `useUserBranchWorkspace`, `usePermissions` |
| `xanos/ui` | Design-system primitives (shadcn + Base UI), `SectionSidebarLayout`, `SectionPageHeader`, `IntegrationLogo`, platform logos |
| `xanos/utils` | `cn`, `orgBranchHref`, `extractRelationId`, `extractOwnerId`, `ACTIVE_CARD_RING_CLASS`, category tab helpers |
| `xanos/mail` | `Mail` (Resend + React Email templates) |
| `xanos/integrations` | Integration registry & `organization_integrations` DB persistence helpers |
| `xanos/apps` | `getRegisteredApps`, `sortOrgApps`, `resolveAppIcon`, category helpers |
| `xanos/ai` / `xanos/workspace-ai` | Workspace AI catalog, tools, prompts, Dhaka date helpers |
| `xanos/customer-ai` | `customerAI`, `runCustomerAI` |
| `xanos/rich-ui-tools` | `quickRepliesTool`, `cardsTool`, `buttonsTool`, `receiptTool` |
| `xanos/xanos-ai` / `xanos/xanos-ai/serve` | `XanosAI` SDK & runtime |
| `xanos/types` | Shared TypeScript types (`AppConfig`, `IntegrationConfig`, etc.) |

> **Important:** Global controllers (`Drawer`, `Confirm`, `Socket`, `Notification`, `Print`, `TeamMemberFormSheet`, `SecureConfirmDialog`) are imported from **`xanos`**, NOT `xanos/ui`.

---

## 2. Authentication (`Auth` & `xanos/auth/actions`)
- Backed by `session<AuthUser>("xanix_auth", ...)` with 30-day TTL (`60 * 60 * 24 * 30`s).
- `Auth.data()` returns `AuthUser | null`: `{ id, name, email, phone, avatar, type: "admin" | "user", permissions: string[], status }`.
- **Login modes (`LoginCredentials`):**
  1. `password`: `{ mode: "password", identifier, password }` (email if contains `@`, else phone)
  2. `otp`: `{ mode: "otp", identifier, code }` (SHA-256 hashed in `auth_tokens`)
  3. `social`: `{ mode: "social", provider, providerAccountId, email?, name?, avatar? }` (creates starter `WalletModel` balance `2` for new users)
- **Lifecycle:** `onLogin` creates a `user_sessions` row (32-byte hex token, 30-day expiry); `onLogout` revokes active rows (`revokedAt = new Date()`).
- **Password Verification Endpoint:** `POST /api/auth/verify-password` (`packages/xanos/app/user/api/auth/verify-password/route.ts`) verifies current user password strictly server-side (used by `Confirm.password` & `SecureConfirmDialog`).
- **Server actions (`xanos/auth/actions`):** Return `({ ok: true } & T) | { ok: false; error: string }`:
  - `sendOtpAction({ identifier })`
  - `sendSignupOtpAction({ email })`
  - `verifySignupOtpAction({ ... })` (creates `UserModel`, `UserProfileModel`, `WalletModel`, sends welcome mail)

---

## 3. React Hooks (`xanos/hooks`)
- `useAuthUser()` → `AuthUser | null`
- `useAuth()` → `{ user, isAuthenticated, isAdmin }`
- `useWorkspace()` → `{ data, isLoading, error, setWorkspace, reloadWorkspace }` (backed by `react-rock` `workspaceStore`)
- `useUserBranchWorkspace()` → `null` until loaded, or `{ org, branch, branches, wallet, profileId, preferences, isLoading, setWorkspace, reloadWorkspace }`
  - `org` includes `id`, `oid`, `name`, `owner`, `isOwner`, `currency`, `installedApps`, `permissions`, `businessType`
  - `branch` includes `id`, `bid`, `name`, `isMain`
- `usePermissions()` → memoized `PermissionChecker` scoped to active user/org/`installedApps`

---

## 4. Transactional Email (`xanos/mail`)
Powered by **Resend** + **React Email**. In dev without `RESEND_API_KEY`, logs to console and returns `{ delivered: false, id: null }`.
- Env: `RESEND_API_KEY`, `MAIL_FROM` (default `"Xanifly <noreply@xanifly.com>"`).
- Methods:
  - `Mail.send({ to, subject, react?, html?, text?, from?, replyTo? })`
  - `Mail.sendOtp({ to, code, purpose: "login" | "signup" })`
  - `Mail.sendWelcome({ to, name, dashboardUrl?, starterCredit? })`
  - `Mail.sendOrganizationInvitation({ to, organizationName, branchName?, inviterName?, acceptUrl })`
  - `Mail.sendNotification({ to, title, message, actionUrl?, actionLabel? })`

---

## 5. Thermal Printing (`Print` from `xanos`)
Supports **WebUSB**, **Web Bluetooth**, raw **ESC/POS** (`58mm` / `80mm`), and browser print preview fallback. Settings persist in `localStorage` (`xanos_print_settings_v1`).
- Methods:
  - `Print.getSettings()` / `Print.saveSettings(patch)` (`mode: "auto" | "usb" | "bluetooth" | "browser"`, `paperWidth: "58mm" | "80mm"`, `autoCut`, `autoPrint`, `footerNote`)
  - `Print.status()` → `{ connected, transport, deviceName, usbSupported, bluetoothSupported }`
  - `Print.connectUSB()` / `Print.connectBluetooth()` / `Print.disconnect()`
  - `Print.raw(bytes: Uint8Array)`
  - `Print.receipt(payload: PrintReceiptPayload)` (supports `disableBrowserFallback: true`)
  - `Print.test(orgName?)`

---

## 6. Server Bootstrap & R2 Uploads (`xanos/server`, `xanos/config`, `xanos/node`)
- **`serve(options)` (`xanos/server`)** mounts in order:
  1. `mountUploadsHandler` (`packages/xanos/src/server/uploads.ts`) — **R2-only**: redirects legacy `/uploads/:filename` to `process.env.R2_PUBLIC_URL` (local disk uploads are completely removed).
  2. `mountXansqlBridge` (`/api/xansql`)
  3. `mountXanixRouter` (SSR + API routes from core + all discovered `@xanos/*` packages)
  4. `mountSocketServer` (`/ws`)
  5. 404 fallback
- **`defineXanos()` (`xanos/config`)** used in `xanix.config.ts`: auto-discovers all `@xanos/*` packages listed in root `package.json`, mounts their `pages`, `public`, and `api` dirs, and generates `virtual:xanos-configs` & `virtual:xanos-models`.
- **`discoverXanosPackages(cwd?)` & `loadXanosPackageModelsNode(cwd?)` (`xanos/node`)** for CLI migration/seed scripts.

---

## 7. Pure Utilities (`xanos/utils` & `xanos/db/utils`)
- `cn(...inputs)` — `clsx` + `tailwind-merge`
- `orgBranchHref(orgOid, branchBid)` → `/${orgOid}/${branchBid}` (URL-encoded)
- `extractRelationId(raw)` / `extractOwnerId(raw)` — safely reads numeric ID from populated object `{ id }` or scalar ID
- `ACTIVE_CARD_RING_CLASS` — `"border-ring shadow-xs ring-[3px] ring-ring/50"`
- `normalizeCategoryKey`, `formatCategoryLabel`, `collectCategoryTabs`
- `generateOrgId()` (8-char alphanumeric `oid`), `generateBranchId()` (6-char alphanumeric `bid`)
- `toPublicUploadUrl(value)` — passes through `http(s)://`, `data:`, `blob:`, `/...`, resolves R2 keys via `R2_PUBLIC_URL`
