import { useEffect, useState, useSyncExternalStore } from "react";
import { AlertCircleIcon, Eye, EyeOff, Loader2, ShieldAlert } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type ConfirmVariant = "default" | "destructive";

export type ConfirmOptions = {
  title: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: ConfirmVariant;
  /** Require the signed-in user to enter their account password (verified server-side). */
  requirePassword?: boolean;
  passwordLabel?: string;
  passwordPlaceholder?: string;
  /** Require the user to type this exact word/phrase to unlock the confirm button. */
  confirmWord?: string;
  /** Whether `confirmWord` matching is case-sensitive. Defaults to `true`. */
  caseSensitive?: boolean;
  confirmWordLabel?: string;
  confirmWordPlaceholder?: string;
  /**
   * Optional async callback run when the user confirms (after verification passes).
   * Keeps the dialog open with a spinner until the promise settles.
   */
  onConfirm?: () => void | Promise<void>;
  onCancel?: () => void;
};

export type SecureConfirmDialogProps = ConfirmOptions & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

type ConfirmState = {
  id: number;
  options: ConfirmOptions;
  open: boolean;
  closing: boolean;
  resolve: (confirmed: boolean) => void;
};

const CLOSE_ANIMATION_MS = 180;

let active: ConfirmState | null = null;
let seq = 0;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): ConfirmState | null {
  return active;
}

function settle(confirmed: boolean) {
  if (!active || active.closing) return;
  const current = active;
  active = { ...current, open: false, closing: true };
  emit();

  setTimeout(() => {
    if (active?.id === current.id) {
      active = null;
      emit();
    }
    if (!confirmed) {
      current.options.onCancel?.();
    }
    current.resolve(confirmed);
  }, CLOSE_ANIMATION_MS);
}

/**
 * Reusable confirmation dialog supporting plain confirmations,
 * server-verified password checks (`requirePassword`), and GitHub-style
 * type-to-confirm word checks (`confirmWord`).
 */
export function SecureConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmText,
  cancelText,
  variant = "default",
  requirePassword = false,
  passwordLabel = "Account password",
  passwordPlaceholder = "Enter your password",
  confirmWord,
  caseSensitive = true,
  confirmWordLabel,
  confirmWordPlaceholder,
  onConfirm,
  onCancel,
  onSettle,
}: SecureConfirmDialogProps & {
  /** Internal callback used by `ConfirmHost` to resolve its promise. */
  onSettle?: (confirmed: boolean) => void;
}) {
  const [typedWord, setTypedWord] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTypedWord("");
    setPassword("");
    setShowPassword(false);
    setBusy(false);
    setError(null);
  }, [open, title, confirmWord, requirePassword]);

  const handleDismiss = () => {
    if (busy) return;
    if (onSettle) {
      onSettle(false);
    } else {
      onCancel?.();
      onOpenChange(false);
    }
  };

  const isDestructive = variant === "destructive";
  const confirmLabel = confirmText ?? (isDestructive ? "Delete" : "Confirm");
  const cancelLabel = cancelText ?? "Cancel";
  const hasWordCheck = Boolean(confirmWord && confirmWord.trim().length > 0);
  const expectedWord = confirmWord?.trim() ?? "";
  const isSecured = requirePassword || hasWordCheck;

  const wordMatches = hasWordCheck
    ? caseSensitive
      ? typedWord.trim() === expectedWord
      : typedWord.trim().toLowerCase() === expectedWord.toLowerCase()
    : true;

  const canSubmit =
    !busy && wordMatches && (!requirePassword || password.length > 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    setBusy(true);
    setError(null);
    try {
      if (requirePassword) {
        const response = await fetch("/api/auth/verify-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password }),
        });
        const res = (await response.json().catch(() => null)) as {
          ok?: boolean;
          error?: string;
        } | null;
        if (!response.ok || !res?.ok) {
          setError(res?.error || "Incorrect password. Please try again.");
          setBusy(false);
          return;
        }
      }

      if (onConfirm) {
        await onConfirm();
      }
      setBusy(false);
      if (onSettle) {
        onSettle(true);
      } else {
        onOpenChange(false);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Action failed. Please try again.",
      );
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          handleDismiss();
        }
      }}
    >
      <DialogContent
        className={isSecured ? "sm:max-w-md shadow-none" : "sm:max-w-sm shadow-none"}
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {isSecured && isDestructive && (
                <ShieldAlert className="size-4 shrink-0 text-destructive" />
              )}
              <span>{title}</span>
            </DialogTitle>
            {description && (
              <DialogDescription>{description}</DialogDescription>
            )}
          </DialogHeader>

          {isSecured && (
            <div className="flex flex-col gap-3.5">
              {error && (
                <Alert variant="destructive">
                  <AlertCircleIcon />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {hasWordCheck && (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="secure-confirm-word" className="text-xs font-normal text-muted-foreground">
                    {confirmWordLabel ?? (
                      <>
                        Type{" "}
                        <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs font-semibold text-foreground select-all">
                          {expectedWord}
                        </code>{" "}
                        to confirm
                      </>
                    )}
                  </Label>
                  <Input
                    id="secure-confirm-word"
                    autoFocus
                    autoComplete="off"
                    value={typedWord}
                    disabled={busy}
                    onChange={(e) => {
                      setTypedWord(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder={confirmWordPlaceholder ?? expectedWord}
                    className="font-mono"
                  />
                </div>
              )}

              {requirePassword && (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="secure-confirm-password" className="text-xs">
                    {passwordLabel}
                  </Label>
                  <div className="relative">
                    <Input
                      id="secure-confirm-password"
                      type={showPassword ? "text" : "password"}
                      autoFocus={!hasWordCheck}
                      autoComplete="current-password"
                      value={password}
                      disabled={busy}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder={passwordPlaceholder}
                      className="pr-9"
                    />
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground"
                    >
                      {showPassword ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={handleDismiss}
            >
              {cancelLabel}
            </Button>
            <Button
              type="submit"
              variant={isDestructive ? "destructive" : "default"}
              size="sm"
              disabled={!canSubmit}
            >
              {busy && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
              {confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export const Confirm = {
  /**
   * Open a global confirmation dialog and resolve to `true` (confirmed) or `false` (cancelled).
   */
  open(options: ConfirmOptions): Promise<boolean> {
    if (active && !active.closing) {
      active.resolve(false);
    }

    return new Promise<boolean>((resolve) => {
      seq += 1;
      const id = seq;
      active = {
        id,
        options,
        open: false,
        closing: false,
        resolve,
      };
      emit();

      if (typeof requestAnimationFrame === "function") {
        requestAnimationFrame(() => {
          if (active?.id === id && !active.closing) {
            active = { ...active, open: true };
            emit();
          }
        });
      } else if (active?.id === id) {
        active = { ...active, open: true };
        emit();
      }
    });
  },

  /**
   * Convenience helper for destructive confirmations (delete, cancel, irreversible actions).
   */
  danger(options: Omit<ConfirmOptions, "variant">): Promise<boolean> {
    return Confirm.open({
      confirmText: "Delete",
      ...options,
      variant: "destructive",
    });
  },

  /**
   * High-security confirmation requiring the user's account password (verified server-side).
   */
  password(
    options: Omit<ConfirmOptions, "requirePassword">,
  ): Promise<boolean> {
    return Confirm.open({
      variant: "destructive",
      confirmText: "Confirm",
      ...options,
      requirePassword: true,
    });
  },

  /**
   * GitHub/Vercel-style confirmation requiring the user to type an exact word or name.
   */
  typeWord(
    options: Omit<ConfirmOptions, "confirmWord"> & { confirmWord: string },
  ): Promise<boolean> {
    return Confirm.open({
      variant: "destructive",
      confirmText: "Confirm",
      ...options,
    });
  },

  /**
   * Programmatically dismiss the active confirm dialog as cancelled.
   */
  close(): void {
    settle(false);
  },

  /**
   * Check whether a confirm dialog is currently open.
   */
  isOpen(): boolean {
    return Boolean(active && !active.closing);
  },
};

export function ConfirmHost() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  if (!state) return null;

  return (
    <SecureConfirmDialog
      key={state.id}
      {...state.options}
      open={state.open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) settle(false);
      }}
      onSettle={(confirmed) => settle(confirmed)}
    />
  );
}
