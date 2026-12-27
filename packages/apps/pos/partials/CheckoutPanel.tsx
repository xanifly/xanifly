import { useEffect, useMemo, useState } from "react";
import { useSync } from "xansync";
import { Drawer } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { Finance } from "@xanos/finance/ledger";
import {
  AlertCircleIcon,
  ArrowLeft,
  Banknote,
  CreditCard,
  Loader2,
  Plus,
  Smartphone,
} from "lucide-react";
import {
  Alert,
  AlertDescription,
  Button,
  Input,
  Label,
  ScrollArea,
  Textarea,
} from "xanos/ui";
import type { PosPaymentEntry, PosPaymentMethod } from "../db";
import { formatMoney, type PosCustomerOption } from "../lib/posUtils";

function accountTypeToPosMethod(type: "cash" | "bank" | "mfs"): PosPaymentMethod {
  if (type === "bank") return "card";
  if (type === "mfs") return "mobile_banking";
  return "cash";
}

function getAccountIcon(type: "cash" | "bank" | "mfs") {
  if (type === "bank") return CreditCard;
  if (type === "mfs") return Smartphone;
  return Banknote;
}

export function CheckoutPanel({
  currency,
  grandTotal,
  itemCount,
  customer,
  busy,
  onBack,
  onConfirm,
}: {
  currency: string;
  grandTotal: number;
  itemCount: number;
  customer: PosCustomerOption | null;
  busy: boolean;
  initialMethod?: PosPaymentMethod;
  onBack: () => void;
  onConfirm: (payload: {
    paymentMethod: PosPaymentMethod;
    financeAccountId?: number | null;
    payments: PosPaymentEntry[];
    paidAmount: number;
    dueAmount: number;
    changeAmount: number;
    note: string;
  }) => Promise<void>;
}) {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const financeAccountsState = useSync(
    () => (orgId ? Finance.listActiveAccounts(orgId) : Promise.resolve([])),
    [orgId],
  );
  const financeAccounts = financeAccountsState.data ?? [];
  const [selectedFinanceAccountId, setSelectedFinanceAccountId] = useState("");

  const selectedFinanceAccount = useMemo(
    () =>
      financeAccounts.find((a) => String(a.id) === selectedFinanceAccountId) ??
      financeAccounts.find((a) => a.isDefault) ??
      financeAccounts[0] ??
      null,
    [financeAccounts, selectedFinanceAccountId],
  );

  useEffect(() => {
    if (!selectedFinanceAccountId && selectedFinanceAccount) {
      setSelectedFinanceAccountId(String(selectedFinanceAccount.id));
    }
  }, [selectedFinanceAccountId, selectedFinanceAccount]);

  const [tenderText, setTenderText] = useState(String(grandTotal));
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTenderText(String(grandTotal));
    setError(null);
  }, [grandTotal]);

  const parsedTender = Number(tenderText || "0");
  const paidAmount = Number(
    (Number.isFinite(parsedTender) ? Math.max(0, parsedTender) : 0).toFixed(2),
  );
  const changeAmount =
    paidAmount > grandTotal ? Number((paidAmount - grandTotal).toFixed(2)) : 0;
  const dueAmount =
    paidAmount < grandTotal ? Number((grandTotal - paidAmount).toFixed(2)) : 0;

  const effectiveMethod: PosPaymentMethod =
    paidAmount <= 0 && grandTotal > 0
      ? "due"
      : selectedFinanceAccount
        ? accountTypeToPosMethod(selectedFinanceAccount.type)
        : "cash";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (dueAmount > 0 && !customer) {
      setError("Select a registered customer to leave a due balance.");
      return;
    }
    if (customer?.status === "blocked" && dueAmount > 0) {
      setError("This customer account is blocked from credit/due sales.");
      return;
    }

    const entryMethod: "cash" | "card" | "mobile_banking" =
      effectiveMethod === "card" || effectiveMethod === "mobile_banking"
        ? effectiveMethod
        : "cash";
    const payments: PosPaymentEntry[] =
      effectiveMethod !== "due" && paidAmount > 0
        ? [
            {
              method: entryMethod,
              amount: paidAmount,
              reference: reference.trim() || undefined,
            },
          ]
        : [];

    setError(null);
    try {
      await onConfirm({
        paymentMethod: effectiveMethod,
        financeAccountId:
          effectiveMethod === "due"
            ? null
            : (selectedFinanceAccount?.id ?? null),
        payments,
        paidAmount,
        dueAmount,
        changeAmount,
        note,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to complete sale.",
      );
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex h-full min-h-0 flex-col">
      {/* Top Bar */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b px-4 py-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={onBack}
          className="-ml-2 h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Back to cart
        </Button>
        <span className="font-mono text-xs text-muted-foreground">
          {itemCount} item{itemCount === 1 ? "" : "s"}
        </span>
      </div>

      {/* Scrollable Body */}
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-5 p-4">
          {/* Payable Summary */}
          <div className="flex flex-col gap-0.5 rounded-xl bg-muted/50 px-4 py-3.5">
            <span className="text-[11px] font-medium text-muted-foreground">
              {customer ? customer.name : "Walk-in Customer"} · Payable
            </span>
            <span className="font-mono text-2xl font-bold tracking-tight tabular-nums">
              {formatMoney(grandTotal, currency)}
            </span>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Deposit Account (Finance) */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium text-muted-foreground">
                Deposit to
              </Label>
              <button
                type="button"
                onClick={() =>
                  Drawer.open(
                    "finance:account",
                    { account: null },
                    {
                      title: "New Payment Account",
                      onSuccess: async (saved?: any) => {
                        await financeAccountsState.reload();
                        if (saved?.id) {
                          setSelectedFinanceAccountId(String(saved.id));
                        }
                      },
                    },
                  )
                }
                className="inline-flex cursor-pointer items-center gap-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <Plus className="size-3" />
                Add account
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {financeAccounts.map((acc) => {
                const active =
                  paidAmount > 0 && selectedFinanceAccount?.id === acc.id;
                const Icon = getAccountIcon(acc.type);
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      setSelectedFinanceAccountId(String(acc.id));
                      if (paidAmount === 0 && grandTotal > 0) {
                        setTenderText(String(grandTotal));
                      }
                    }}
                    className={`flex h-16 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border bg-card px-2 text-center transition-all ${
                      active
                        ? "border-ring text-foreground ring-[3px] ring-ring/25"
                        : "border-input text-muted-foreground hover:border-foreground/25 hover:text-foreground"
                    }`}
                  >
                    {acc.logo ? (
                      <img
                        src={acc.logo}
                        alt={acc.name}
                        className="size-6 shrink-0 object-contain"
                      />
                    ) : (
                      <Icon className="size-5 shrink-0" />
                    )}
                    <span className="max-w-full truncate text-[11px] font-medium leading-none">
                      {acc.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Received Amount: Left Label + Right Input, Full Paid & Due below */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
              <Label className="shrink-0 text-xs font-medium text-muted-foreground">
                Received
              </Label>
              <div className="flex h-10 w-44 items-center overflow-hidden rounded-lg border border-input bg-card transition-shadow focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20">
                <span className="shrink-0 pl-3 font-mono text-[11px] font-medium text-muted-foreground">
                  {currency}
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={tenderText}
                  onChange={(e) => setTenderText(e.target.value)}
                  placeholder="0.00"
                  className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-right font-mono text-sm font-semibold text-foreground outline-none placeholder:text-muted-foreground/60 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
              </div>
            </div>

            {customer && (
              <div className="flex items-center justify-end gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant={
                    grandTotal > 0 && paidAmount >= grandTotal
                      ? "secondary"
                      : "outline"
                  }
                  className="h-8 px-3 text-xs"
                  onClick={() => setTenderText(String(grandTotal))}
                >
                  Full Paid
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={
                    grandTotal > 0 && paidAmount === 0
                      ? "secondary"
                      : "outline"
                  }
                  className={`h-8 px-3 text-xs ${
                    grandTotal > 0 && paidAmount === 0
                      ? "text-rose-600 dark:text-rose-400"
                      : ""
                  }`}
                  onClick={() => setTenderText("0")}
                >
                  Due
                </Button>
              </div>
            )}

            {(changeAmount > 0 || dueAmount > 0) && (
              <div className="flex items-center justify-between rounded-lg bg-muted/40 px-3.5 py-2.5 text-xs">
                <span className="text-muted-foreground">
                  {changeAmount > 0 ? "Change Return" : "Due Balance"}
                </span>
                <span
                  className={`font-mono text-sm font-semibold tabular-nums ${
                    changeAmount > 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {formatMoney(
                    changeAmount > 0 ? changeAmount : dueAmount,
                    currency,
                  )}
                </span>
              </div>
            )}
          </div>

          {/* Optional Reference & Note */}
          <div className="flex flex-col gap-3 border-t pt-4">
            {paidAmount > 0 && selectedFinanceAccount?.type !== "cash" && (
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs text-muted-foreground">
                  Reference / TrxID (optional)
                </Label>
                <Input
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="e.g. bKash TrxID or card last 4 digits"
                />
              </div>
            )}
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-muted-foreground">
                Note (optional)
              </Label>
              <Textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Any delivery or payment note..."
                className="resize-none"
              />
            </div>
          </div>
        </div>
      </ScrollArea>

      {/* Footer Submit */}
      <div className="shrink-0 border-t p-4">
        <Button type="submit" disabled={busy} className="h-10 w-full">
          {busy ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Completing...
            </>
          ) : (
            `Complete Sale · ${formatMoney(grandTotal, currency)}`
          )}
        </Button>
      </div>
    </form>
  );
}
