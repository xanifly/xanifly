# `Confirm`, `ConfirmHost` & `SecureConfirmDialog`

Global promise-based confirmation controller and reusable high-security confirmation dialog supporting:
- Simple confirmations (`Confirm.open`, `Confirm.danger`)
- **Server-verified password confirmation** (`Confirm.password` / `requirePassword: true`)
- **GitHub/Vercel-style type-to-confirm word check** (`Confirm.typeWord` / `confirmWord: "..."`)
- Combined password + word verification

**Import:** `import { Confirm, ConfirmHost, SecureConfirmDialog, type ConfirmOptions, type ConfirmVariant, type SecureConfirmDialogProps } from "xanos";`

## Methods

| Method | Signature | Description |
| --- | --- | --- |
| `Confirm.open` | `(options: ConfirmOptions) => Promise<boolean>` | Opens confirm dialog and resolves `true` (confirmed) or `false` (cancelled). |
| `Confirm.danger` | `(options: Omit<ConfirmOptions, "variant">) => Promise<boolean>` | Destructive shorthand (`variant: "destructive"`, default `confirmText: "Delete"`). |
| `Confirm.password` | `(options: Omit<ConfirmOptions, "requirePassword">) => Promise<boolean>` | Requires signed-in user's password verified server-side via `POST /api/auth/verify-password`. |
| `Confirm.typeWord` | `(options: Omit<ConfirmOptions, "confirmWord"> & { confirmWord: string }) => Promise<boolean>` | Requires typing the exact word/name to unlock the confirm button. |
| `Confirm.close` | `() => void` | Programmatically dismisses the active dialog as cancelled. |
| `Confirm.isOpen` | `() => boolean` | Returns whether a confirm dialog is currently open. |

## Usage Examples

### 1. Simple & Destructive
```ts
const ok = await Confirm.danger({
  title: "Delete record?",
  description: "This action cannot be undone.",
  onConfirm: async () => {
    await MyModel.delete({ where: { id } });
  },
});
```

### 2. Password Verification (Server-Side)
```ts
await Confirm.password({
  title: "Uninstall App?",
  description: "All app data will be deleted. Enter your password to continue.",
  confirmText: "Uninstall",
  onConfirm: async () => {
    await uninstallApp();
  },
});
```

### 3. Type-to-Confirm Word
```ts
await Confirm.typeWord({
  title: "Delete Organization?",
  description: "This permanently removes all data.",
  confirmWord: org.name, // or "DELETE"
  caseSensitive: true,   // default: true
  confirmText: "Delete Organization",
  onConfirm: async () => {
    await deleteOrg();
  },
});
```

### 4. Standalone JSX Component
```tsx
<SecureConfirmDialog
  open={open}
  onOpenChange={setOpen}
  title="Deactivate Branch?"
  variant="destructive"
  confirmWord="DEACTIVATE"
  requirePassword
  onConfirm={handleDeactivate}
/>
```

## `ConfirmOptions`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `title` | `string` | — | Dialog heading. |
| `description` | `string` | — | Supporting text. |
| `confirmText` | `string` | `"Delete"` / `"Confirm"` | Primary action label. |
| `cancelText` | `string` | `"Cancel"` | Cancel button label. |
| `variant` | `"default" \| "destructive"` | `"default"` | Visual tone. |
| `requirePassword` | `boolean` | `false` | Server-side password verification via `POST /api/auth/verify-password`. |
| `passwordLabel` | `string` | `"Account password"` | Label for password field. |
| `passwordPlaceholder` | `string` | `"Enter your password"` | Placeholder for password field. |
| `confirmWord` | `string` | — | Required word/phrase to enable confirm button. |
| `caseSensitive` | `boolean` | `true` | Case sensitivity for `confirmWord`. |
| `confirmWordLabel` | `string` | `Type <word> to confirm` | Custom label. |
| `confirmWordPlaceholder` | `string` | `confirmWord` | Placeholder. |
| `onConfirm` | `() => void \| Promise<void>` | — | Runs after verification passes; keeps dialog open with spinner until resolved. |
| `onCancel` | `() => void` | — | Called when cancelled/dismissed. |
