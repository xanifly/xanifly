import { useSyncExternalStore } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type ConfirmVariant = "default" | "destructive";

export type ConfirmOptions = {
  title: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: ConfirmVariant;
  /**
   * Optional async callback run when the user confirms.
   * Keeps the dialog open with a spinner until the promise settles.
   */
  onConfirm?: () => void | Promise<void>;
  onCancel?: () => void;
};

type ConfirmState = {
  id: number;
  options: ConfirmOptions;
  open: boolean;
  closing: boolean;
  busy: boolean;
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
  active = { ...current, open: false, closing: true, busy: false };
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
        busy: false,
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

  const { options, open, busy } = state;
  const isDestructive = options.variant === "destructive";
  const confirmLabel =
    options.confirmText ?? (isDestructive ? "Delete" : "Confirm");
  const cancelLabel = options.cancelText ?? "Cancel";

  const handleConfirm = async () => {
    if (busy || state.closing) return;
    if (!options.onConfirm) {
      settle(true);
      return;
    }

    active = { ...state, busy: true };
    emit();
    try {
      await options.onConfirm();
      settle(true);
    } catch {
      if (active?.id === state.id && !active.closing) {
        active = { ...active, busy: false };
        emit();
      }
    }
  };

  return (
    <Dialog
      key={state.id}
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !busy) {
          settle(false);
        }
      }}
    >
      <DialogContent className="sm:max-w-sm shadow-none">
        <DialogHeader>
          <DialogTitle>{options.title}</DialogTitle>
          {options.description && (
            <DialogDescription>{options.description}</DialogDescription>
          )}
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => settle(false)}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={isDestructive ? "destructive" : "default"}
            size="sm"
            disabled={busy}
            onClick={() => void handleConfirm()}
          >
            {busy && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
