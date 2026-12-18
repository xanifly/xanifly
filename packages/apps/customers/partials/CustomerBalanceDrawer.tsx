import { useEffect, useState } from "react";
import { AlertCircleIcon, Loader2, MessageCircle, Phone, Printer } from "lucide-react";
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Input,
  Label,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Textarea,
  toast,
} from "xanos/ui";
import type { CustomerLedgerType, CustomerPaymentMethod } from "../db";
import {
  adjustCustomerBalance,
  fetchCustomerLedgerEntries,
} from "../lib/customerData";
import {
  buildWhatsAppDueUrl,
  computeCreditStatus,
  CUSTOMER_LEDGER_META,
  formatDateTime,
  formatMoney,
  PAYMENT_METHOD_LABELS,
  printCustomerStatement,
  type CustomerLedgerRow,
  type CustomerRow,
} from "../lib/customerUtils";

const ACTION_OPTIONS: ReadonlyArray<{
  value: CustomerLedgerType;
  label: string;
}> = [
  { value: "payment_received", label: "Receive Due Payment" },
  { value: "sale_due", label: "Add Due / Charge" },
  { value: "store_credit", label: "Issue Store Credit" },
  { value: "points_earned", label: "Add Loyalty Points" },
  { value: "points_redeemed", label: "Redeem Loyalty Points" },
];

export function CustomerBalanceDrawer({
  open,
  orgId,
  orgName = "Store",
  branchId,
  userId,
  currency,
  customer,
  canAdjust,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  orgId: number;
  orgName?: string;
  branchId: number;
  userId: number;
  currency: string;
  customer: CustomerRow | null;
  canAdjust: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (updated: CustomerRow) => void;
}) {
  const [actionType, setActionType] =
    useState<CustomerLedgerType>("payment_received");
  const [amountText, setAmountText] = useState("");
  const [paymentMethod, setPaymentMethod] =
    useState<CustomerPaymentMethod>("cash");
  const [referenceCode, setReferenceCode] = useState("");
  const [note, setNote] = useState("");
  const [history, setHistory] = useState<CustomerLedgerRow[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !customer) return;
    setError(null);
    setActionType(customer.dueBalance > 0 ? "payment_received" : "sale_due");
    setAmountText(
      customer.dueBalance > 0 ? String(customer.dueBalance) : "",
    );
    setPaymentMethod("cash");
    setReferenceCode("");
    setNote("");

    let cancelled = false;
    setLoadingHistory(true);
    void fetchCustomerLedgerEntries(orgId, customer.id)
      .then((rows) => {
        if (!cancelled) setHistory(rows);
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, orgId, customer]);

  if (!customer) return null;

  const isPointsAction =
    actionType === "points_earned" || actionType === "points_redeemed";
  const parsedAmount = Number(amountText);
  const validAmount = Number.isFinite(parsedAmount) && parsedAmount > 0;
  const creditStatus = computeCreditStatus(
    customer.dueBalance,
    customer.creditLimit,
  );
  const whatsappUrl = customer.phone
    ? buildWhatsAppDueUrl({
        phone: customer.phone,
        customerName: customer.name,
        dueAmount: customer.dueBalance,
        orgName,
        currency,
      })
    : null;

  let previewDue = customer.dueBalance;
  let previewPoints = customer.loyaltyPoints;
  if (validAmount) {
    if (actionType === "sale_due" || actionType === "credit_used") {
      previewDue = Number((customer.dueBalance + parsedAmount).toFixed(2));
    } else if (
      actionType === "payment_received" ||
      actionType === "store_credit" ||
      actionType === "adjustment"
    ) {
      previewDue = Number((customer.dueBalance - parsedAmount).toFixed(2));
    } else if (actionType === "points_earned") {
      previewPoints = Number((customer.loyaltyPoints + parsedAmount).toFixed(2));
    } else if (actionType === "points_redeemed") {
      previewPoints = Number((customer.loyaltyPoints - parsedAmount).toFixed(2));
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAdjust) return;
    if (!validAmount) {
      setError("Enter a valid positive amount.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const updated = await adjustCustomerBalance({
        orgId,
        branchId,
        customerId: customer.id,
        userId,
        type: actionType,
        amount: parsedAmount,
        paymentMethod: isPointsAction ? "adjustment" : paymentMethod,
        referenceType: "manual",
        referenceCode,
        note,
      });

      toast.add({
        title: `Updated balance for ${updated.name}.`,
        type: "success",
      });
      onSaved(updated);
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update balance.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 p-0 sm:max-w-lg"
      >
        <SheetHeader className="border-b px-4 py-3.5 sm:px-6 sm:py-4">
          <SheetTitle>{customer.name}</SheetTitle>
          <SheetDescription>
            {customer.phone || customer.email || customer.code || "Customer"} ·{" "}
            Due, store credit &amp; loyalty ledger
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <ScrollArea className="min-h-0 flex-1">
            <div className="flex flex-col gap-5 p-4 sm:p-6">
              {error && (
                <Alert variant="destructive">
                  <AlertCircleIcon />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {/* Current balance summary (clean borderless tint, no nested boxes) */}
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-3 gap-3 rounded-xl bg-muted/45 px-4 py-3">
                  <div className="flex flex-col">
                    <span className="text-[11px] text-muted-foreground">
                      {customer.dueBalance < 0 ? "Store Credit" : "Due Balance"}
                    </span>
                    <span
                      className={`font-mono text-sm font-semibold ${
                        customer.dueBalance > 0
                          ? "text-destructive"
                          : customer.dueBalance < 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-foreground"
                      }`}
                    >
                      {formatMoney(Math.abs(customer.dueBalance), currency)}
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[11px] text-muted-foreground">
                      Loyalty Points
                    </span>
                    <span className="font-mono text-sm font-semibold">
                      {customer.loyaltyPoints} pts
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[11px] text-muted-foreground">
                      Total Spent
                    </span>
                    <span className="font-mono text-sm font-semibold">
                      {formatMoney(customer.totalSpent, currency)}
                    </span>
                  </div>
                </div>

                {creditStatus !== "ok" && (
                  <Alert
                    variant={
                      creditStatus === "over_limit" ? "destructive" : "default"
                    }
                  >
                    <AlertCircleIcon />
                    <AlertDescription>
                      {creditStatus === "over_limit"
                        ? `Credit limit exceeded (${formatMoney(customer.dueBalance, currency)} / ${formatMoney(customer.creditLimit, currency)}).`
                        : `Approaching credit limit (${formatMoney(customer.dueBalance, currency)} / ${formatMoney(customer.creditLimit, currency)}).`}
                    </AlertDescription>
                  </Alert>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {whatsappUrl && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        window.open(
                          whatsappUrl,
                          "_blank",
                          "noopener,noreferrer",
                        )
                      }
                    >
                      <MessageCircle data-icon="inline-start" />
                      WhatsApp Reminder
                    </Button>
                  )}
                  {customer.phone && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        window.location.href = `tel:${customer.phone}`;
                      }}
                    >
                      <Phone data-icon="inline-start" />
                      Call
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={loadingHistory}
                    onClick={() => {
                      const ok = printCustomerStatement({
                        orgName,
                        currency,
                        customer,
                        entries: history,
                      });
                      if (!ok) {
                        toast.add({
                          title: "Please allow popups to print the statement.",
                          type: "error",
                        });
                      }
                    }}
                  >
                    <Printer data-icon="inline-start" />
                    Print Statement
                  </Button>
                </div>
              </div>

              {canAdjust && (
                <fieldset
                  disabled={saving}
                  className="flex flex-col gap-4 border-t pt-4"
                >
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <Label>Transaction Type</Label>
                      <Select
                        value={actionType}
                        onValueChange={(v) =>
                          setActionType(v as CustomerLedgerType)
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue>
                            {ACTION_OPTIONS.find((o) => o.value === actionType)
                              ?.label ?? "Receive Due Payment"}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {ACTION_OPTIONS.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label>
                        {isPointsAction ? "Points" : `Amount (${currency})`}
                      </Label>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        value={amountText}
                        onChange={(e) => setAmountText(e.target.value)}
                      />
                    </div>
                  </div>

                  {validAmount && (
                    <div className="text-xs text-muted-foreground">
                      After entry:{" "}
                      <span className="font-mono font-medium text-foreground">
                        {isPointsAction
                          ? `${previewPoints} pts`
                          : previewDue < 0
                            ? `${formatMoney(Math.abs(previewDue), currency)} store credit`
                            : `${formatMoney(previewDue, currency)} due`}
                      </span>
                    </div>
                  )}

                  <div className="grid gap-3 sm:grid-cols-2">
                    {!isPointsAction && (
                      <div className="flex flex-col gap-1.5">
                        <Label>Payment Method</Label>
                        <Select
                          value={paymentMethod}
                          onValueChange={(v) =>
                            setPaymentMethod(v as CustomerPaymentMethod)
                          }
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue>
                              {PAYMENT_METHOD_LABELS[paymentMethod]}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="cash">Cash</SelectItem>
                            <SelectItem value="mobile_banking">
                              Mobile Banking
                            </SelectItem>
                            <SelectItem value="bank">Bank Transfer</SelectItem>
                            <SelectItem value="card">Card</SelectItem>
                            <SelectItem value="adjustment">Adjustment</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    )}

                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="cust-bal-ref">Reference / Receipt #</Label>
                      <Input
                        id="cust-bal-ref"
                        value={referenceCode}
                        onChange={(e) => setReferenceCode(e.target.value)}
                        placeholder="Optional"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="cust-bal-note">Note</Label>
                    <Textarea
                      id="cust-bal-note"
                      rows={2}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Optional note about this transaction..."
                    />
                  </div>
                </fieldset>
              )}

              {/* Recent Ledger Entries (clean divide-y list) */}
              <div className="flex flex-col gap-2.5 border-t pt-4">
                <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Recent Activity
                </span>
                {loadingHistory ? (
                  <p className="py-3 text-xs text-muted-foreground">
                    Loading ledger...
                  </p>
                ) : history.length === 0 ? (
                  <p className="py-3 text-xs text-muted-foreground">
                    No balance or loyalty transactions recorded yet.
                  </p>
                ) : (
                  <div className="divide-y border-y">
                    {history.map((entry) => {
                      const meta = CUSTOMER_LEDGER_META[entry.type];
                      return (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between gap-3 py-2.5 text-xs"
                        >
                          <div className="flex min-w-0 flex-col gap-0.5">
                            <div className="flex items-center gap-2">
                              <Badge variant={meta.variant}>
                                {meta.label}
                              </Badge>
                              {entry.referenceCode && (
                                <span className="font-mono text-muted-foreground">
                                  {entry.referenceCode}
                                </span>
                              )}
                            </div>
                            <span className="truncate text-muted-foreground">
                              {formatDateTime(entry.createdAt)}
                              {entry.note ? ` · ${entry.note}` : ""}
                            </span>
                          </div>
                          <span className="shrink-0 font-mono font-medium">
                            {meta.isPoints
                              ? `${entry.amount} pts`
                              : formatMoney(entry.amount, currency)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </ScrollArea>

          <SheetFooter className="flex-row items-center justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              Close
            </Button>
            {canAdjust && (
              <Button type="submit" disabled={saving || !validAmount}>
                {saving && (
                  <Loader2 data-icon="inline-start" className="animate-spin" />
                )}
                Post Entry
              </Button>
            )}
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
