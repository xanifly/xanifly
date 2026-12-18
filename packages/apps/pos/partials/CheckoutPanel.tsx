import { useEffect, useState } from "react";
import {
  AlertCircleIcon,
  ArrowLeft,
  Banknote,
  CreditCard,
  Loader2,
  Smartphone,
  Split,
  Wallet,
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

const METHODS: ReadonlyArray<{
  value: PosPaymentMethod;
  label: string;
  icon: typeof Banknote;
}> = [
  { value: "cash", label: "Cash", icon: Banknote },
  { value: "card", label: "Card", icon: CreditCard },
  { value: "mobile_banking", label: "MFS", icon: Smartphone },
  { value: "due", label: "Due", icon: Wallet },
  { value: "split", label: "Split", icon: Split },
];

export function CheckoutPanel({
  currency,
  grandTotal,
  itemCount,
  customer,
  busy,
  initialMethod = "cash",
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
    payments: PosPaymentEntry[];
    paidAmount: number;
    dueAmount: number;
    changeAmount: number;
    note: string;
  }) => Promise<void>;
}) {
  const [method, setMethod] = useState<PosPaymentMethod>(initialMethod);
  const [tenderText, setTenderText] = useState(String(grandTotal));
  const [splitCash, setSplitCash] = useState(String(grandTotal));
  const [splitCard, setSplitCard] = useState("");
  const [splitMobile, setSplitMobile] = useState("");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMethod(initialMethod);
    setError(null);
  }, [initialMethod]);

  useEffect(() => {
    setTenderText(String(grandTotal));
    setSplitCash(String(grandTotal));
  }, [grandTotal]);

  const parsedTender = Number(tenderText || "0");
  const cashSum = Number(splitCash || "0");
  const cardSum = Number(splitCard || "0");
  const mobileSum = Number(splitMobile || "0");

  let paidAmount = 0;
  let dueAmount = 0;
  let changeAmount = 0;

  if (method === "due") {
    paidAmount = 0;
    dueAmount = grandTotal;
  } else if (method === "split") {
    paidAmount = Number(
      (
        (Number.isFinite(cashSum) ? Math.max(0, cashSum) : 0) +
        (Number.isFinite(cardSum) ? Math.max(0, cardSum) : 0) +
        (Number.isFinite(mobileSum) ? Math.max(0, mobileSum) : 0)
      ).toFixed(2),
    );
    if (paidAmount >= grandTotal) {
      changeAmount = Number((paidAmount - grandTotal).toFixed(2));
      dueAmount = 0;
    } else {
      dueAmount = Number((grandTotal - paidAmount).toFixed(2));
    }
  } else {
    const safeTender = Number.isFinite(parsedTender)
      ? Math.max(0, parsedTender)
      : 0;
    paidAmount = Number(safeTender.toFixed(2));
    if (paidAmount >= grandTotal) {
      changeAmount = Number((paidAmount - grandTotal).toFixed(2));
      dueAmount = 0;
    } else {
      dueAmount = Number((grandTotal - paidAmount).toFixed(2));
    }
  }

  const quickCashAmounts = Array.from(
    new Set([
      Math.ceil(grandTotal),
      Math.ceil(grandTotal / 100) * 100,
      Math.ceil(grandTotal / 500) * 500,
      Math.ceil(grandTotal / 1000) * 1000,
    ]),
  )
    .filter((amt) => amt >= grandTotal && amt > 0)
    .slice(0, 4);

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

    const payments: PosPaymentEntry[] = [];
    if (method === "split") {
      if (cashSum > 0) {
        payments.push({ method: "cash", amount: Number(cashSum.toFixed(2)) });
      }
      if (cardSum > 0) {
        payments.push({ method: "card", amount: Number(cardSum.toFixed(2)) });
      }
      if (mobileSum > 0) {
        payments.push({
          method: "mobile_banking",
          amount: Number(mobileSum.toFixed(2)),
          reference: reference.trim() || undefined,
        });
      }
    } else if (method !== "due" && paidAmount > 0) {
      payments.push({
        method,
        amount: paidAmount,
        reference: reference.trim() || undefined,
      });
    }

    setError(null);
    try {
      await onConfirm({
        paymentMethod: method,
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
      {/* Header */}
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

      {/* Scrollable payment body */}
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-4 p-4">
          {/* Amount Due Highlight */}
          <div className="flex flex-col gap-0.5 rounded-lg bg-muted/45 px-3.5 py-3">
            <span className="text-[11px] text-muted-foreground">
              {customer ? customer.name : "Walk-in Customer"} · Payable
            </span>
            <span className="font-mono text-2xl font-semibold tracking-tight">
              {formatMoney(grandTotal, currency)}
            </span>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Method selector pills */}
          <div className="grid grid-cols-5 gap-1.5">
            {METHODS.map(({ value, label, icon: Icon }) => {
              const active = method === value;
              return (
                <Button
                  key={value}
                  type="button"
                  size="sm"
                  variant={active ? "default" : "outline"}
                  className="flex h-12 flex-col gap-1 px-1 text-[11px]"
                  onClick={() => setMethod(value)}
                >
                  <Icon className="size-3.5" />
                  <span>{label}</span>
                </Button>
              );
            })}
          </div>

          {method === "split" ? (
            <div className="flex flex-col gap-2.5">
              <div className="flex flex-col gap-1">
                <Label className="text-xs text-muted-foreground">
                  Cash ({currency})
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0"
                  value={splitCash}
                  onChange={(e) => setSplitCash(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1">
                <Label className="text-xs text-muted-foreground">
                  Card ({currency})
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0"
                  value={splitCard}
                  onChange={(e) => setSplitCard(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1">
                <Label className="text-xs text-muted-foreground">
                  Mobile Banking ({currency})
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0"
                  value={splitMobile}
                  onChange={(e) => setSplitMobile(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1">
                <Label className="text-xs text-muted-foreground">
                  TrxID / Reference (Optional)
                </Label>
                <Input
                  placeholder="Optional"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                />
              </div>
            </div>
          ) : method === "due" ? (
            <div className="rounded-lg bg-muted/45 px-3.5 py-2.5 text-xs text-muted-foreground">
              The full balance of{" "}
              <strong className="font-mono text-foreground">
                {formatMoney(grandTotal, currency)}
              </strong>{" "}
              will be added to{" "}
              <strong className="text-foreground">
                {customer?.name ?? "the selected customer"}
              </strong>
              &apos;s due ledger.
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs">Amount Received ({currency})</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={tenderText}
                  onChange={(e) => setTenderText(e.target.value)}
                  className="font-mono text-base font-medium"
                  autoFocus
                />
              </div>

              {method === "cash" && quickCashAmounts.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {quickCashAmounts.map((amt) => (
                    <Button
                      key={amt}
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 font-mono text-xs"
                      onClick={() => setTenderText(String(amt))}
                    >
                      {formatMoney(amt, currency)}
                    </Button>
                  ))}
                </div>
              )}

              {method !== "cash" && (
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs text-muted-foreground">
                    Transaction / TrxID (Optional)
                  </Label>
                  <Input
                    placeholder="Optional"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                  />
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pos-inline-note" className="text-xs text-muted-foreground">
              Receipt Note (Optional)
            </Label>
            <Textarea
              id="pos-inline-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Warranty note or customer request..."
            />
          </div>
        </div>
      </ScrollArea>

      {/* Pinned Footer Summary + Confirm */}
      <div className="flex shrink-0 flex-col gap-2.5 border-t bg-card px-4 py-3.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">
            Paid:{" "}
            <strong className="font-mono text-foreground">
              {formatMoney(paidAmount, currency)}
            </strong>
          </span>
          {changeAmount > 0 && (
            <span className="text-emerald-600 dark:text-emerald-400">
              Change:{" "}
              <strong className="font-mono">
                {formatMoney(changeAmount, currency)}
              </strong>
            </span>
          )}
          {dueAmount > 0 && (
            <span className="text-destructive">
              Due:{" "}
              <strong className="font-mono">
                {formatMoney(dueAmount, currency)}
              </strong>
            </span>
          )}
        </div>

        <Button type="submit" className="w-full" disabled={busy}>
          {busy && (
            <Loader2 data-icon="inline-start" className="animate-spin" />
          )}
          Complete Sale
        </Button>
      </div>
    </form>
  );
}
