# `Auth` & Auth Server Actions

Session management and server-side authentication actions.

**Import:**
- `import { Auth, type AuthUser, type LoginCredentials } from "xanos";`
- `import { Auth, type AuthUser, type LoginCredentials } from "xanos/auth";`
- `import { sendOtpAction, sendSignupOtpAction, verifySignupOtpAction } from "xanos/auth/actions";`

## `Auth`

Backed by `xanix`'s `session<AuthUser>("xanix_auth", ...)` with a 30-day session TTL (`60 * 60 * 24 * 30` seconds).

### Reading Current User

```ts
const user = Auth.data(); // AuthUser | null
```

`AuthUser` contains:
- `id: number`
- `name: string | null`
- `email: string | null`
- `phone: string | null`
- `avatar: string | null`
- `type: "admin" | "user"`
- `permissions: string[]`
- `status: string`

### Supported Login Modes (`LoginCredentials`)

1. **`password`** — `{ mode: "password", identifier, password }`
   Looks up user by email (if contains `@`) or phone and verifies password. Rejects suspended accounts.
2. **`otp`** — `{ mode: "otp", identifier, code }`
   Validates SHA-256 hashed `auth_tokens` OTP code, marks `usedAt`, verifies email/phone, and updates `lastLoginAt`.
3. **`social`** — `{ mode: "social", provider, providerAccountId, email?, name?, avatar? }`
   Finds existing `social_accounts` link or links/creates a user by email (with starter `WalletModel` balance `2`).

### Lifecycle Hooks
- `onLogin` — Creates a row in `user_sessions` with a 32-byte hex token (30-day expiry).
- `onLogout` — Marks active `user_sessions` rows for that user as `revokedAt = new Date()`.

---

## Auth Server Actions (`xanos/auth/actions`)

All server actions run strictly on the server via `xanix` `server(...)` and return `ActionResult<T>`:

```ts
type ActionResult<T = {}> = ({ ok: true } & T) | { ok: false; error: string };
```

### `sendOtpAction({ identifier })`
Issues a login OTP (`email` or `phone`), stores SHA-256 hash in `auth_tokens`, and sends via `Mail.sendOtp`.

### `sendSignupOtpAction({ email })`
Issues a signup email verification OTP and sends via `Mail.sendOtp`.

### `verifySignupOtpAction({ ... })`
Verifies signup OTP, creates `UserModel`, `UserProfileModel`, and `WalletModel`, sends welcome email, and issues a login OTP.

### Password Verification Endpoint (`POST /api/auth/verify-password`)
Defined in `packages/xanos/app/user/api/auth/verify-password/route.ts`. Verifies the currently signed-in user's password **strictly server-side** (reads `Auth.data()` and checks `UserModel.password` without exposing it to the client). Used by `Confirm.password(...)` and `SecureConfirmDialog`.

```ts
const response = await fetch("/api/auth/verify-password", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ password }),
});
const res = await response.json();
```

Returns a clear error if:
- User is not signed in
- Password is empty
- No password is set on the account (`Account → Security`)
- Password does not match
