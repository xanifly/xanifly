import { useEffect, useState } from "react";
import { AlertCircleIcon, Loader2 } from "lucide-react";
import { Finance, type FinanceAccountOption } from "@xanos/finance/ledger";
import {
  Alert,
  AlertDescription,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  toast,
} from "xanos/ui";

const ACCOUNT_TYPE_LABELS: Record<FinanceAccountOption["type"], string> = {
  cash: "Cash",
  bank: "Bank",
  mfs: "MFS",
};

function pickDefaultAccountId(
  accounts: FinanceAccountOption[],
  preferredMethod?: string | null,
): string {
  if (accounts.length === 0) return "";
  const pm = String(preferredMethod ?? "").trim().toLowerCase();
  if (pm) {
    const byName = accounts.find((a) => a.name.toLowerCase().includes(pm));
    if (byName) return String(byName.id);
    if (pm === "cash" || pm === "cod") {
      const cash = accounts.find((a) => a.type === "cash");
      if (cash) return String(cash.id);
    } else if (pm === "bank" || pm === "bank_transfer" || pm === "card") {
      const bank = accounts.find((a) => a.type === "bank");
      if (bank) return String(bank.id);
    } else if (pm === "mfs" || pm === "bkash" || pm === "nagad" || pm === "rocket") {
      const mfs = accounts.find((a) => a.type === "mfs");
      if (mfs) return String(mfs.id);
    }
  }
  const def = accounts.find((a) => a.isDefault) ?? accounts[0];
  return def ? String(def.id) : "";
}

export function PayFromAccountDialog({
  open,
  onOpenChange,
  orgId,
  title,
  description,
  amount,
  currency,
  preferredPaymentMethod,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: number;
  title: string;
  description?: string;
  amount: number;
  currency: string;
  preferredPaymentMethod?: string | null;
  onConfirm: (account: FinanceAccountOption) => Promise<void>;
}) {
  const [accounts, setAccounts] = useState<FinanceAccountOption[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !orgId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setAccounts([]);
    setSelectedId("");

    Finance.listActiveAccounts(orgId)
      .then((list) => {
        if (cancelled) return;
        setAccounts(list);
        setSelectedId(pickDefaultAccountId(list, preferredPaymentMethod));
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "Failed to load Finance accounts.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, orgId, preferredPaymentMethod]);

  const selectedAccount = accounts.find((a) => String(a.id) === selectedId);

  const handleConfirm = async () => {
    if (!selectedAccount) {
      setError("Please select a Finance account.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onConfirm(selectedAccount);
      onOpenChange(false);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to record payment.";
      setError(msg);
      toast.add({ title: msg, type: "error" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!busy) onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {description ??
              "Select the Finance account this expense will be deducted from."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-1">
          <div className="flex items-center justify-between rounded-lg border bg-muted/40 px-3.5 py-2.5">
            <span className="text-xs text-muted-foreground">Amount to pay</span>
            <span className="font-mono text-base font-bold">
              {currency}{" "}
              {Number(amount || 0).toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {loading ? (
            <div className="flex flex-col gap-1.5">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-9 w-full rounded-md" />
            </div>
          ) : accounts.length === 0 ? (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertDescription>
                No active Finance accounts found. Create an account in the
                Finance app first.
              </AlertDescription>
            </Alert>
          ) : (
            <div className="flex flex-col gap-1.5">
              <Label>Pay from account *</Label>
              <Select
                value={selectedId || null}
                onValueChange={(v) => setSelectedId(v ? String(v) : "")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select account">
                    {selectedAccount
                      ? `${selectedAccount.name} · ${ACCOUNT_TYPE_LABELS[selectedAccount.type]}`
                      : "Select account"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((acc) => (
                    <SelectItem key={acc.id} value={String(acc.id)}>
                      <span>{acc.name}</span>
                      <span className="ml-1.5 text-[11px] text-muted-foreground">
                        · {ACCOUNT_TYPE_LABELS[acc.type]}
                        {acc.isDefault ? " (Default)" : ""}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={busy || loading || !selectedAccount}
            onClick={() => void handleConfirm()}
          >
            {busy && <Loader2 className="mr-1.5 size-4 animate-spin" />}
            Confirm Payment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
