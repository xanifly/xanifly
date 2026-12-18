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
import type { SupplierLedgerType, SupplierPaymentMethod } from "../db";
import {
  adjustSupplierPayable,
  fetchSupplierLedgerEntries,
} from "../lib/supplierData";
import {
  buildWhatsAppSupplierUrl,
  formatDateTime,
  formatMoney,
  printSupplierStatement,
  SUPPLIER_LEDGER_META,
  SUPPLIER_PAYMENT_METHOD_LABELS,
  type SupplierLedgerRow,
  type SupplierRow,
} from "../lib/supplierUtils";

const ACTION_OPTIONS: ReadonlyArray<{
  value: SupplierLedgerType;
  label: string;
}> = [
  { value: "payment_made", label: "Record Payment Made" },
  { value: "purchase_bill", label: "Add Purchase Bill" },
  { value: "credit_note", label: "Supplier Credit Note" },
  { value: "adjustment", label: "Manual Payable Adjustment" },
];

export function SupplierPayableDrawer({
  open,
  orgId,
  orgName = "Store",
  branchId,
  userId,
  currency,
  supplier,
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
  supplier: SupplierRow | null;
  canAdjust: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (updated: SupplierRow) => void;
}) {
  const [actionType, setActionType] =
    useState<SupplierLedgerType>("payment_made");
  const [amountText, setAmountText] = useState("");
  const [paymentMethod, setPaymentMethod] =
    useState<SupplierPaymentMethod>("bank");
  const [referenceCode, setReferenceCode] = useState("");
  const [note, setNote] = useState("");
  const [history, setHistory] = useState<SupplierLedgerRow[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !supplier) return;
    setError(null);
    setActionType(
      supplier.payableBalance > 0 ? "payment_made" : "purchase_bill",
    );
    setAmountText(
      supplier.payableBalance > 0 ? String(supplier.payableBalance) : "",
    );
    setPaymentMethod("bank");
    setReferenceCode("");
    setNote("");

    let cancelled = false;
    setLoadingHistory(true);
    void fetchSupplierLedgerEntries(orgId, supplier.id)
      .then((rows) => {
        if (!cancelled) setHistory(rows);
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, orgId, supplier]);

  if (!supplier) return null;

  const parsedAmount = Number(amountText);
  const validAmount = Number.isFinite(parsedAmount) && parsedAmount > 0;
  const whatsappUrl = supplier.phone
    ? buildWhatsAppSupplierUrl({
        phone: supplier.phone,
        supplierName: supplier.name,
        payableAmount: supplier.payableBalance,
        orgName,
        currency,
      })
    : null;

  let previewPayable = supplier.payableBalance;
  if (validAmount) {
    if (actionType === "purchase_bill") {
      previewPayable = Number((supplier.payableBalance + parsedAmount).toFixed(2));
    } else {
      previewPayable = Number((supplier.payableBalance - parsedAmount).toFixed(2));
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
      const updated = await adjustSupplierPayable({
        orgId,
        branchId,
        supplierId: supplier.id,
        userId,
        type: actionType,
        amount: parsedAmount,
        paymentMethod,
        referenceCode,
        note,
      });
      toast.add({
        title: `Posted entry for ${updated.name}.`,
        type: "success",
      });
      onSaved(updated);
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to post vendor entry.",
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
          <SheetTitle>{supplier.name}</SheetTitle>
          <SheetDescription>
            {supplier.contactPerson || supplier.phone || supplier.code || "Vendor"}{" "}
            · Purchase bills &amp; payable settlement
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

              {/* Current Payable Summary */}
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-3 gap-3 rounded-xl bg-muted/45 px-4 py-3">
                  <div className="flex flex-col">
                    <span className="text-[11px] text-muted-foreground">
                      {supplier.payableBalance < 0
                        ? "Advance Paid"
                        : "Payable Due"}
                    </span>
                    <span
                      className={`font-mono text-sm font-semibold ${
                        supplier.payableBalance > 0
                          ? "text-amber-600 dark:text-amber-400"
                          : supplier.payableBalance < 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-foreground"
                      }`}
                    >
                      {formatMoney(Math.abs(supplier.payableBalance), currency)}
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[11px] text-muted-foreground">
                      Total Purchased
                    </span>
                    <span className="font-mono text-sm font-semibold">
                      {formatMoney(supplier.totalPurchased, currency)}
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[11px] text-muted-foreground">
                      Total Paid
                    </span>
                    <span className="font-mono text-sm font-semibold">
                      {formatMoney(supplier.totalPaid, currency)}
                    </span>
                  </div>
                </div>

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
                      WhatsApp Vendor
                    </Button>
                  )}
                  {supplier.phone && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        window.location.href = `tel:${supplier.phone}`;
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
                      const ok = printSupplierStatement({
                        orgName,
                        currency,
                        supplier,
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
                      <Label>Entry Type</Label>
                      <Select
                        value={actionType}
                        onValueChange={(v) =>
                          setActionType(v as SupplierLedgerType)
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue>
                            {ACTION_OPTIONS.find((o) => o.value === actionType)
                              ?.label ?? "Record Payment Made"}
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
                      <Label>Amount ({currency})</Label>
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
                      Payable balance after entry:{" "}
                      <span className="font-mono font-medium text-foreground">
                        {previewPayable < 0
                          ? `${formatMoney(Math.abs(previewPayable), currency)} advance`
                          : formatMoney(previewPayable, currency)}
                      </span>
                    </div>
                  )}

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <Label>Payment Method</Label>
                      <Select
                        value={paymentMethod}
                        onValueChange={(v) =>
                          setPaymentMethod(v as SupplierPaymentMethod)
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue>
                            {SUPPLIER_PAYMENT_METHOD_LABELS[paymentMethod]}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="bank">Bank Transfer</SelectItem>
                          <SelectItem value="cash">Cash</SelectItem>
                          <SelectItem value="mobile_banking">
                            Mobile Banking
                          </SelectItem>
                          <SelectItem value="cheque">Cheque</SelectItem>
                          <SelectItem value="adjustment">Adjustment</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="sup-pay-ref">Bill / Invoice #</Label>
                      <Input
                        id="sup-pay-ref"
                        value={referenceCode}
                        onChange={(e) => setReferenceCode(e.target.value)}
                        placeholder="Optional"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="sup-pay-note">Note</Label>
                    <Textarea
                      id="sup-pay-note"
                      rows={2}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Invoice reference or settlement note..."
                    />
                  </div>
                </fieldset>
              )}

              <div className="flex flex-col gap-2.5 border-t pt-4">
                <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Recent Vendor Activity
                </span>
                {loadingHistory ? (
                  <p className="py-3 text-xs text-muted-foreground">
                    Loading ledger...
                  </p>
                ) : history.length === 0 ? (
                  <p className="py-3 text-xs text-muted-foreground">
                    No bills or payments logged for this vendor yet.
                  </p>
                ) : (
                  <div className="divide-y border-y">
                    {history.map((entry) => {
                      const meta = SUPPLIER_LEDGER_META[entry.type];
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
                            {formatMoney(entry.amount, currency)}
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
