import { useState } from "react";
import { CheckCircle2, Printer } from "lucide-react";
import { Print } from "xanos";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  toast,
} from "xanos/ui";
import {
  formatDateTime,
  formatMoney,
  POS_PAYMENT_LABELS,
  type PosSaleItemRow,
  type PosSaleRow,
} from "../lib/posUtils";

export function ReceiptDialog({
  open,
  orgName,
  branchName,
  branchPhone,
  branchAddress,
  currency,
  cashierName,
  sale,
  items,
  onOpenChange,
}: {
  open: boolean;
  orgName: string;
  branchName: string;
  branchPhone?: string | null;
  branchAddress?: string | null;
  currency: string;
  cashierName?: string | null;
  sale: PosSaleRow | null;
  items: readonly PosSaleItemRow[];
  onOpenChange: (open: boolean) => void;
}) {
  const [printing, setPrinting] = useState(false);

  if (!sale) return null;

  const status = Print.status();

  const handlePrint = async () => {
    setPrinting(true);
    try {
      const res = await Print.receipt({
        orgName,
        branchName,
        branchPhone,
        branchAddress,
        currency,
        receiptNumber: sale.receiptNumber,
        date: sale.createdAt ?? undefined,
        customerName: sale.customerName,
        cashierName,
        paymentMethod: POS_PAYMENT_LABELS[sale.paymentMethod],
        items: items.map((it) => ({
          name: it.productName,
          variant: it.variantTitle,
          quantity: it.quantity,
          unit: it.unitShortName,
          unitPrice: it.unitPrice,
          lineTotal: it.lineTotal,
        })),
        subtotal: sale.subtotal,
        discountAmount: sale.discountAmount,
        taxAmount: sale.taxAmount,
        grandTotal: sale.grandTotal,
        paidAmount: sale.paidAmount,
        changeAmount: sale.changeAmount,
        dueAmount: sale.dueAmount,
      });
      if (!res.ok) {
        toast.add({
          title: res.error || "Failed to print receipt.",
          type: "error",
        });
      } else if (res.used === "usb" || res.used === "bluetooth") {
        toast.add({
          title: `Printed directly via ${res.used.toUpperCase()}.`,
          type: "success",
        });
      }
    } finally {
      setPrinting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md shadow-none">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle2 className="size-4.5 text-emerald-600 dark:text-emerald-400" />
            Receipt {sale.receiptNumber}
          </DialogTitle>
          <DialogDescription>
            {formatDateTime(sale.createdAt)} · {sale.customerName}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3 text-xs">
          <div className="divide-y border-y">
            {items.map((it) => (
              <div
                key={it.id}
                className="flex items-start justify-between gap-3 py-2"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium">
                    {it.productName}
                    {it.variantTitle && it.variantTitle !== "Default"
                      ? ` · ${it.variantTitle}`
                      : ""}
                  </div>
                  <div className="font-mono text-[11px] text-muted-foreground">
                    {it.quantity} {it.unitShortName} ×{" "}
                    {formatMoney(it.unitPrice, currency)}
                  </div>
                </div>
                <span className="shrink-0 font-mono font-medium">
                  {formatMoney(it.lineTotal, currency)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span className="font-mono">
                {formatMoney(sale.subtotal, currency)}
              </span>
            </div>
            {sale.discountAmount > 0 && (
              <div className="flex justify-between text-muted-foreground">
                <span>Discount</span>
                <span className="font-mono">
                  -{formatMoney(sale.discountAmount, currency)}
                </span>
              </div>
            )}
            {sale.taxAmount > 0 && (
              <div className="flex justify-between text-muted-foreground">
                <span>Tax / VAT</span>
                <span className="font-mono">
                  +{formatMoney(sale.taxAmount, currency)}
                </span>
              </div>
            )}
            <div className="flex justify-between border-t pt-1.5 text-sm font-semibold">
              <span>Total</span>
              <span className="font-mono">
                {formatMoney(sale.grandTotal, currency)}
              </span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Paid ({POS_PAYMENT_LABELS[sale.paymentMethod]})</span>
              <span className="font-mono">
                {formatMoney(sale.paidAmount, currency)}
              </span>
            </div>
            {sale.changeAmount > 0 && (
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                <span>Change Returned</span>
                <span className="font-mono font-medium">
                  {formatMoney(sale.changeAmount, currency)}
                </span>
              </div>
            )}
            {sale.dueAmount > 0 && (
              <div className="flex justify-between text-destructive">
                <span>Due Added</span>
                <span className="font-mono font-medium">
                  {formatMoney(sale.dueAmount, currency)}
                </span>
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={printing}
            onClick={() => void handlePrint()}
          >
            <Printer data-icon="inline-start" />
            {printing
              ? "Printing..."
              : status.connected
                ? "Direct Print"
                : "Print Receipt"}
          </Button>
          <Button type="button" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
