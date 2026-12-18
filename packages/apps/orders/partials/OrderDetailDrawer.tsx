"use client";

import { useEffect, useState } from "react";
import {
  MessageCircle,
  Printer,
  Receipt,
  Trash2,
  Truck,
} from "lucide-react";
import {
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
import type { OrderStatus } from "../db";
import {
  deleteOrder,
  fetchOrderItems,
  updateOrderStatus,
} from "../lib/orderData";
import {
  ORDER_COURIERS,
  ORDER_PAYMENT_METHOD_LABELS,
  ORDER_PAYMENT_STATUS_META,
  ORDER_STATUS_META,
  buildWhatsAppOrderUrl,
  formatDateTime,
  formatMoney,
  formatQty,
  getOrderSourceMeta,
  printOrderInvoice,
  printOrderReceipt,
  type OrderItemRow,
  type OrderRow,
} from "../lib/orderUtils";

type OrderDetailDrawerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order: OrderRow | null;
  orgId: number;
  orgName: string;
  branchName: string;
  userId: number;
  currency: string;
  canManage: boolean;
  canCancel: boolean;
  canDelete: boolean;
  onUpdated: (order: OrderRow) => void;
  onDeleted: (orderId: number) => void;
};

const QUICK_NEXT: Partial<
  Record<OrderStatus, { next: OrderStatus; label: string }[]>
> = {
  pending: [
    { next: "confirmed", label: "Confirm Order" },
    { next: "processing", label: "Start Packing" },
    { next: "shipped", label: "Ship Now" },
  ],
  confirmed: [
    { next: "processing", label: "Start Packing" },
    { next: "shipped", label: "Mark Shipped" },
    { next: "delivered", label: "Mark Delivered" },
  ],
  processing: [
    { next: "shipped", label: "Mark Shipped" },
    { next: "delivered", label: "Mark Delivered" },
  ],
  shipped: [{ next: "delivered", label: "Mark Delivered" }],
};

export function OrderDetailDrawer({
  open,
  onOpenChange,
  order,
  orgId,
  orgName,
  branchName,
  userId,
  currency,
  canManage,
  canCancel,
  canDelete,
  onUpdated,
  onDeleted,
}: OrderDetailDrawerProps) {
  const [items, setItems] = useState<OrderItemRow[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [courierName, setCourierName] = useState<string>("none");
  const [trackingCode, setTrackingCode] = useState("");
  const [paidAmount, setPaidAmount] = useState("0");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !order) return;
    setCourierName(order.courierName || "none");
    setTrackingCode(order.trackingCode || "");
    setPaidAmount(String(order.paidAmount ?? 0));
    setNote(order.note || "");

    let active = true;
    setLoadingItems(true);
    fetchOrderItems(orgId, order.id)
      .then((res) => {
        if (active) setItems(res);
      })
      .finally(() => {
        if (active) setLoadingItems(false);
      });
    return () => {
      active = false;
    };
  }, [open, order, orgId]);

  if (!order) return null;

  const statusMeta = ORDER_STATUS_META[order.status];
  const sourceMeta = getOrderSourceMeta(order.source);
  const payMeta = ORDER_PAYMENT_STATUS_META[order.paymentStatus];
  const waUrl = buildWhatsAppOrderUrl(order, orgName, currency);
  const nextActions = QUICK_NEXT[order.status] ?? [];

  const applyUpdate = async (nextStatus: OrderStatus) => {
    setBusy(true);
    try {
      const updated = await updateOrderStatus({
        orgId,
        order,
        nextStatus,
        courierName: courierName === "none" ? null : courierName,
        trackingCode: trackingCode.trim() || null,
        paidAmount: Math.max(0, Number(paidAmount) || 0),
        note: note.trim() || null,
        userId,
      });
      toast.add({
        title: `${order.orderNumber} updated to ${ORDER_STATUS_META[nextStatus].label}`,
        type: "success",
      });
      onUpdated(updated);
    } catch (err: any) {
      toast.add({
        title: err?.message || "Failed to update order",
        type: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDetails = async () => {
    await applyUpdate(order.status);
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete order ${order.orderNumber}? This cannot be undone.`)) {
      return;
    }
    setBusy(true);
    try {
      await deleteOrder(order.id);
      toast.add({ title: `Deleted ${order.orderNumber}`, type: "success" });
      onDeleted(order.id);
      onOpenChange(false);
    } catch (err: any) {
      toast.add({
        title: err?.message || "Failed to delete order",
        type: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-xl">
        <SheetHeader className="border-b px-6 py-4">
          <div className="flex items-start justify-between gap-3 pr-6">
            <div>
              <SheetTitle className="font-mono text-lg">
                {order.orderNumber}
              </SheetTitle>
              <SheetDescription>
                {formatDateTime(order.createdAt)} · {branchName}
              </SheetDescription>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <Badge variant="secondary" className={`font-medium ${sourceMeta.tone}`}>
                {sourceMeta.label}
              </Badge>
              <Badge variant="secondary" className={`font-medium ${statusMeta.tone}`}>
                {statusMeta.label}
              </Badge>
              <Badge variant="secondary" className={`font-medium ${payMeta.tone}`}>
                {payMeta.label}
              </Badge>
            </div>
          </div>
        </SheetHeader>

        <ScrollArea className="flex-1 px-6">
          <div className="space-y-6 py-5">
            {/* Quick Actions */}
            <div className="flex flex-wrap gap-2">
              {canManage &&
                nextActions.map((act, i) => (
                  <Button
                    key={act.next}
                    size="sm"
                    variant={i === 0 ? "default" : "outline"}
                    disabled={busy}
                    onClick={() => applyUpdate(act.next)}
                  >
                    {act.label}
                  </Button>
                ))}
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  printOrderInvoice({
                    order,
                    items,
                    orgName,
                    branchName,
                    currency,
                  })
                }
              >
                <Printer className="mr-1.5 h-3.5 w-3.5" />
                Invoice
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  printOrderReceipt({
                    order,
                    items,
                    orgName,
                    branchName,
                    currency,
                  })
                }
              >
                <Receipt className="mr-1.5 h-3.5 w-3.5" />
                Receipt
              </Button>
              {waUrl && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => window.open(waUrl, "_blank", "noopener,noreferrer")}
                >
                  <MessageCircle className="mr-1.5 h-3.5 w-3.5" />
                  WhatsApp
                </Button>
              )}
              {canCancel &&
                order.status !== "cancelled" &&
                order.status !== "returned" &&
                order.status !== "delivered" && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-rose-600 hover:text-rose-600"
                    disabled={busy}
                    onClick={() => applyUpdate("cancelled")}
                  >
                    Cancel
                  </Button>
                )}
              {canCancel && order.status === "delivered" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="text-amber-600 hover:text-amber-600"
                  disabled={busy}
                  onClick={() => applyUpdate("returned")}
                >
                  Mark Returned
                </Button>
              )}
            </div>

            {/* Customer */}
            <div className="space-y-1 border-t pt-4 text-sm">
              <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Customer
              </div>
              <div className="font-semibold">{order.customerName}</div>
              {order.customerPhone && (
                <div className="text-muted-foreground">{order.customerPhone}</div>
              )}
              {(order.shippingAddress || order.shippingCity) && (
                <div className="text-muted-foreground">
                  {[order.shippingAddress, order.shippingCity]
                    .filter(Boolean)
                    .join(", ")}
                </div>
              )}
              <div className="pt-1 text-xs text-muted-foreground">
                Method: {ORDER_PAYMENT_METHOD_LABELS[order.paymentMethod]}
                {order.stockDeducted
                  ? " · Stock deducted"
                  : order.stockReserved
                    ? " · Stock reserved"
                    : ""}
              </div>
            </div>

            {/* Items */}
            <div className="space-y-2 border-t pt-4">
              <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Order Items ({items.length})
              </div>
              {loadingItems ? (
                <p className="py-3 text-sm text-muted-foreground">
                  Loading items...
                </p>
              ) : items.length === 0 ? (
                <p className="py-3 text-sm text-muted-foreground">
                  No line items found.
                </p>
              ) : (
                <div className="divide-y border-y">
                  {items.map((it) => (
                    <div
                      key={it.id}
                      className="flex items-start justify-between gap-3 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium">
                          {it.productName}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {it.variantTitle !== "Default" ? `${it.variantTitle} · ` : ""}
                          {formatQty(it.quantity)} {it.unitShortName} ×{" "}
                          {formatMoney(it.unitPrice, currency)}
                        </div>
                      </div>
                      <div className="shrink-0 font-medium">
                        {formatMoney(it.lineTotal, currency)}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-1.5 rounded-lg bg-muted/40 p-3.5 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span>{formatMoney(order.subtotal, currency)}</span>
                </div>
                {order.discountAmount > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Discount</span>
                    <span>-{formatMoney(order.discountAmount, currency)}</span>
                  </div>
                )}
                {order.shippingFee > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Shipping</span>
                    <span>{formatMoney(order.shippingFee, currency)}</span>
                  </div>
                )}
                {order.taxAmount > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Tax</span>
                    <span>{formatMoney(order.taxAmount, currency)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t pt-2 font-semibold">
                  <span>Grand Total</span>
                  <span>{formatMoney(order.grandTotal, currency)}</span>
                </div>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Paid</span>
                  <span>{formatMoney(order.paidAmount, currency)}</span>
                </div>
                {order.dueAmount > 0.01 && (
                  <div className="flex justify-between text-xs font-medium text-rose-600 dark:text-rose-400">
                    <span>Due</span>
                    <span>{formatMoney(order.dueAmount, currency)}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Delivery & Payment Update */}
            {canManage && (
              <div className="space-y-3 border-t pt-4">
                <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <Truck className="h-3.5 w-3.5" />
                  Courier, Tracking & Payment
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Courier</Label>
                    <Select
                      value={courierName}
                      onValueChange={(v) => setCourierName(v ?? "none")}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">None</SelectItem>
                        {ORDER_COURIERS.map((c) => (
                          <SelectItem key={c} value={c}>
                            {c}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Tracking Code</Label>
                    <Input
                      value={trackingCode}
                      onChange={(e) => setTrackingCode(e.target.value)}
                      placeholder="Courier tracking ID"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Paid Amount</Label>
                    <Input
                      type="number"
                      min={0}
                      max={order.grandTotal}
                      value={paidAmount}
                      onChange={(e) => setPaidAmount(e.target.value)}
                    />
                  </div>
                  <div className="flex items-end">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-9"
                      onClick={() => setPaidAmount(String(order.grandTotal))}
                    >
                      Mark Fully Paid
                    </Button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Note</Label>
                  <Textarea
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Order note"
                  />
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        <SheetFooter className="flex-row items-center justify-between border-t px-6 py-4">
          {canDelete ? (
            <Button
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive"
              disabled={busy}
              onClick={handleDelete}
            >
              <Trash2 className="mr-1.5 h-4 w-4" />
              Delete
            </Button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
            {canManage && (
              <Button disabled={busy} onClick={handleSaveDetails}>
                {busy ? "Saving..." : "Save Changes"}
              </Button>
            )}
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
