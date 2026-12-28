# `Mail`

Transactional email service powered by **Resend** and **React Email** templates. In dev mode without `RESEND_API_KEY`, logs messages to console and returns `{ delivered: false, id: null }`.

**Import:** `import Mail, { type SendMailOptions, type SendMailResult } from "xanos/mail";`

## Environment Variables

- `RESEND_API_KEY` — Required in production
- `MAIL_FROM` — Defaults to `"Xanifly <noreply@xanifly.com>"`

## Methods

| Method | Signature | Description |
| --- | --- | --- |
| `Mail.send` | `(options: SendMailOptions) => Promise<SendMailResult>` | Sends raw `html`, `text`, or React Email `react` element. Auto-generates plain text when `html` is present. |
| `Mail.sendOtp` | `({ to, code, purpose: "login" \| "signup" }) => Promise<SendMailResult>` | Sends OTP verification email using `OtpEmail` template. |
| `Mail.sendWelcome` | `({ to, name, dashboardUrl?, starterCredit? }) => Promise<SendMailResult>` | Sends welcome email using `WelcomeEmail` template. |
| `Mail.sendOrganizationInvitation` | `({ to, organizationName, branchName?, inviterName?, acceptUrl }) => Promise<SendMailResult>` | Sends team invitation email using `OrganizationInvitationEmail` template. |
| `Mail.sendNotification` | `({ to, title, message, actionUrl?, actionLabel? }) => Promise<SendMailResult>` | Sends notification email using `NotificationEmail` template. |

## `SendMailOptions`

- `to: string | string[]`
- `subject: string`
- `react?: ReactElement`
- `html?: string`
- `text?: string`
- `from?: string`
- `replyTo?: string | string[]`
