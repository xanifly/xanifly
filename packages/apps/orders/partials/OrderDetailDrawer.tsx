"use client";

import { useEffect, useState } from "react";
import {
  ChevronRight,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Printer,
  Receipt,
  Trash2,
  Truck,
  User,
  Wallet,
} from "lucide-react";
import { navigate } from "xanix";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
  SheetFooter,
  Textarea,
  toast,
} from "xanos/ui";
import { CustomerModel } from "@xanos/customers/db";
import { OrderModel, type OrderStatus } from "../db";
import {
  deleteOrder,
  fetchOrderItems,
  updateOrderStatus,
} from "../lib/orderData";
import {
  ORDER_PAYMENT_METHOD_LABELS,
  ORDER_PAYMENT_STATUS_META,
  ORDER_STATUS_META,
  formatDateTime,
  formatMoney,
  formatQty,
  getOrderSourceMeta,
  printOrderInvoice,
  printOrderReceipt,
  type OrderItemRow,
  type OrderRow,
} from "../lib/orderUtils";

type CustomerDetailSnapshot = {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  company: string | null;
  address: string | null;
  city: string | null;
  customerType: string;
  dueBalance: number;
  creditLimit: number;
  loyaltyPoints: number;
  totalSpent: number;
  ordersCount: number;
  returnedCount: number;
  note: string | null;
};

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

const ALL_ORDER_STATUSES: OrderStatus[] = [
  "pending",
  "no_response",
  "on_hold",
  "confirmed",
  "processing",
  "shipped",
  "partial_delivered",
  "delivered",
  "cancelled",
  "returned",
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "C";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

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
  const workspace = useUserBranchWorkspace();
  const hasShipmentsApp = Boolean(
    workspace?.org.installedApps.includes("shipments"),
  );

  const [items, setItems] = useState<OrderItemRow[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [customerDetail, setCustomerDetail] =
    useState<CustomerDetailSnapshot | null>(null);
  const [customerSheetOpen, setCustomerSheetOpen] = useState(false);

  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [paidInput, setPaidInput] = useState("0");

  const [noteDialogOpen, setNoteDialogOpen] = useState(false);
  const [noteInput, setNoteInput] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !order) return;
    setPaidInput(String(order.paidAmount ?? 0));
    setNoteInput(order.note || "");
    setCustomerDetail(null);
    setCustomerSheetOpen(false);

    let active = true;
    setLoadingItems(true);
    fetchOrderItems(orgId, order.id)
      .then((res) => {
        if (active) setItems(res);
      })
      .finally(() => {
        if (active) setLoadingItems(false);
      });

    if (order.customerId) {
      Promise.all([
        CustomerModel.findById(order.customerId),
        OrderModel.find({
          where: { organization: orgId, customer: order.customerId },
          select: { id: true, status: true },
        }),
      ])
        .then(([raw, custOrders]) => {
          if (!active || !raw) return;
          const totalOrders = custOrders.length;
          const returnedOrders = custOrders.filter(
            (o) => o.status === "returned",
          ).length;
          setCustomerDetail({
            id: Number(raw.id),
            name: String(raw.name ?? order.customerName),
            phone: raw.phone ? String(raw.phone) : null,
            email: raw.email ? String(raw.email) : null,
            company: raw.company ? String(raw.company) : null,
            address: raw.address ? String(raw.address) : null,
            city: raw.city ? String(raw.city) : null,
            customerType: String(raw.customerType ?? "retail"),
            dueBalance: Number(raw.dueBalance ?? 0),
            creditLimit: Number(raw.creditLimit ?? 0),
            loyaltyPoints: Number(raw.loyaltyPoints ?? 0),
            totalSpent: Number(raw.totalSpent ?? 0),
            ordersCount: Math.max(totalOrders, Number(raw.ordersCount ?? 0)),
            returnedCount: returnedOrders,
            note: raw.note ? String(raw.note) : null,
          });
        })
        .catch(() => {
          // Non-blocking fallback
        });
    }

    return () => {
      active = false;
    };
  }, [open, order, orgId]);

  if (!order) return null;

  const statusMeta = ORDER_STATUS_META[order.status];
  const sourceMeta = getOrderSourceMeta(order.source);
  const payMeta = ORDER_PAYMENT_STATUS_META[order.paymentStatus];
  const isFinalStatus =
    order.status === "cancelled" || order.status === "returned";

  const displayName = customerDetail?.name || order.customerName;
  const displayPhone = customerDetail?.phone || order.customerPhone;
  const showCreateShipment =
    canManage &&
    hasShipmentsApp &&
    workspace &&
    order.source !== "pos" &&
    order.status === "confirmed";

  const applyUpdate = async (patch: {
    nextStatus?: OrderStatus;
    paidAmount?: number;
    note?: string | null;
  }) => {
    setBusy(true);
    try {
      const updated = await updateOrderStatus({
        orgId,
        order,
        nextStatus: patch.nextStatus ?? order.status,
        paidAmount: patch.paidAmount,
        note: patch.note,
        userId,
      });
      toast.add({
        title: patch.nextStatus
          ? `${order.orderNumber} updated to ${ORDER_STATUS_META[patch.nextStatus].label}`
          : `${order.orderNumber} updated`,
        type: "success",
      });
      onUpdated(updated);
      return true;
    } catch (err: any) {
      toast.add({
        title: err?.message || "Failed to update order",
        type: "error",
      });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await applyUpdate({
      paidAmount: Math.max(0, Number(paidInput) || 0),
    });
    if (ok) setPaymentDialogOpen(false);
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await applyUpdate({ note: noteInput.trim() || null });
    if (ok) setNoteDialogOpen(false);
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await deleteOrder(order.id);
      toast.add({ title: `Deleted ${order.orderNumber}`, type: "success" });
      setDeleteDialogOpen(false);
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
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[480px]">
          {/* Clean Header — single status badge */}
          <div className="border-b px-6 py-4 pr-12">
            <div className="flex items-center gap-2.5">
              <h2 className="font-mono text-lg font-semibold tracking-tight">
                {order.orderNumber}
              </h2>
              <Badge
                variant="secondary"
                className={`text-[11px] font-medium ${statusMeta.tone}`}
              >
                {statusMeta.label}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {formatDateTime(order.createdAt)} · {branchName} ·{" "}
              {sourceMeta.label} ·{" "}
              {ORDER_PAYMENT_METHOD_LABELS[order.paymentMethod]} ·{" "}
              {payMeta.label}
            </p>
          </div>

          <ScrollArea className="min-h-0 flex-1">
            <div className="space-y-6 px-6 py-5">
              {/* Status Select + Create Shipment (only when confirmed & shipments app installed) */}
              {canManage && (
                <div className="flex flex-wrap items-center gap-2.5">
                  <Select
                    value={order.status}
                    disabled={busy || isFinalStatus}
                    onValueChange={(v) => {
                      if (!v || v === order.status) return;
                      void applyUpdate({ nextStatus: v as OrderStatus });
                    }}
                  >
                    <SelectTrigger className="h-9 w-48">
                      <SelectValue>{statusMeta.label}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {ALL_ORDER_STATUSES.map((st) => (
                        <SelectItem key={st} value={st}>
                          {ORDER_STATUS_META[st].label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {isFinalStatus && (
                    <span className="text-xs text-muted-foreground">
                      Closed — status locked
                    </span>
                  )}

                  {showCreateShipment && (
                    <Button
                      size="sm"
                      className="h-9"
                      onClick={() => {
                        try {
                          window.sessionStorage.setItem(
                            "xanos_pending_shipment_order_id",
                            String(order.id),
                          );
                        } catch {
                          // ignore storage errors
                        }
                        const target = `${orgBranchHref(workspace!.org.oid, workspace!.branch.bid)}/shipments/list?orderId=${order.id}`;
                        onOpenChange(false);
                        navigate(target);
                      }}
                    >
                      <Truck className="mr-1.5 size-3.5" />
                      Create Shipment
                    </Button>
                  )}
                </div>
              )}

              {/* Compact Customer Row (Name, Phone, Orders, Returned + View drawer) */}
              <div className="flex items-center justify-between gap-3 border-y py-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">
                    {order.customerId ? (
                      getInitials(displayName)
                    ) : (
                      <User className="size-4 text-muted-foreground" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">
                      {displayName}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted-foreground">
                      {displayPhone && <span>{displayPhone}</span>}
                      {customerDetail && (
                        <>
                          <span>
                            Orders:{" "}
                            <strong className="font-mono text-foreground">
                              {customerDetail.ordersCount}
                            </strong>
                          </span>
                          <span>
                            Returned:{" "}
                            <strong
                              className={`font-mono ${
                                customerDetail.returnedCount > 0
                                  ? "text-rose-600 dark:text-rose-400"
                                  : "text-foreground"
                              }`}
                            >
                              {customerDetail.returnedCount}
                            </strong>
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {customerDetail && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 shrink-0 gap-1 px-2 text-xs"
                    onClick={() => setCustomerSheetOpen(true)}
                  >
                    View
                    <ChevronRight className="size-3.5" />
                  </Button>
                )}
              </div>

              {/* Order Items */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Items ({items.length})
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {order.itemsCount} pcs
                  </span>
                </div>

                {loadingItems ? (
                  <p className="py-4 text-xs text-muted-foreground">
                    Loading items...
                  </p>
                ) : items.length === 0 ? (
                  <p className="py-4 text-xs text-muted-foreground">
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
                          <div className="font-mono text-[11px] text-muted-foreground">
                            {it.variantTitle !== "Default"
                              ? `${it.variantTitle} · `
                              : ""}
                            {formatQty(it.quantity)} {it.unitShortName} ×{" "}
                            {formatMoney(it.unitPrice, currency)}
                          </div>
                        </div>
                        <div className="shrink-0 font-mono text-sm font-medium">
                          {formatMoney(it.lineTotal, currency)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Totals */}
                <div className="space-y-1.5 rounded-lg bg-muted/40 p-3.5 text-xs">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Subtotal</span>
                    <span className="font-mono">
                      {formatMoney(order.subtotal, currency)}
                    </span>
                  </div>
                  {order.discountAmount > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>Discount</span>
                      <span className="font-mono">
                        -{formatMoney(order.discountAmount, currency)}
                      </span>
                    </div>
                  )}
                  {order.shippingFee > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>Shipping</span>
                      <span className="font-mono">
                        {formatMoney(order.shippingFee, currency)}
                      </span>
                    </div>
                  )}
                  {order.taxAmount > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>Tax</span>
                      <span className="font-mono">
                        {formatMoney(order.taxAmount, currency)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between border-t pt-2 text-sm font-semibold">
                    <span>Grand Total</span>
                    <span className="font-mono">
                      {formatMoney(order.grandTotal, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Paid</span>
                    <span className="font-mono">
                      {formatMoney(order.paidAmount, currency)}
                    </span>
                  </div>
                  {order.dueAmount > 0.01 && (
                    <div className="flex justify-between font-medium text-rose-600 dark:text-rose-400">
                      <span>Due</span>
                      <span className="font-mono">
                        {formatMoney(order.dueAmount, currency)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Clean Order Note preview (only if exists) */}
              {order.note && (
                <div className="space-y-1 border-t pt-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Note
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {order.note}
                  </p>
                </div>
              )}

              {/* Compact Action Buttons Row */}
              <div className="flex flex-wrap items-center gap-2 border-t pt-4">
                {canManage && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs"
                      onClick={() => {
                        setPaidInput(String(order.paidAmount ?? 0));
                        setPaymentDialogOpen(true);
                      }}
                    >
                      <Wallet className="mr-1.5 size-3.5" />
                      Payment
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs"
                      onClick={() => {
                        setNoteInput(order.note || "");
                        setNoteDialogOpen(true);
                      }}
                    >
                      <MessageSquare className="mr-1.5 size-3.5" />
                      {order.note ? "Edit Note" : "Add Note"}
                    </Button>
                  </>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs"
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
                  <Printer className="mr-1.5 size-3.5" />
                  Invoice
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs"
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
                  <Receipt className="mr-1.5 size-3.5" />
                  Receipt
                </Button>
                {canCancel &&
                  (order.status === "delivered" ||
                    order.status === "partial_delivered") && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs text-amber-600 hover:text-amber-600"
                      disabled={busy}
                      onClick={() =>
                        void applyUpdate({ nextStatus: "returned" })
                      }
                    >
                      Mark Returned
                    </Button>
                  )}
              </div>
            </div>
          </ScrollArea>

          <SheetFooter className="flex-row items-center justify-between border-t bg-card px-6 py-3.5">
            {canDelete ? (
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive"
                disabled={busy}
                onClick={() => setDeleteDialogOpen(true)}
              >
                <Trash2 className="mr-1.5 size-4" />
                Delete
              </Button>
            ) : (
              <span />
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
            >
              Close
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* Secondary Right Drawer: Full Customer Details */}
      <Sheet open={customerSheetOpen} onOpenChange={setCustomerSheetOpen}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[400px]">
          <div className="border-b px-6 py-4 pr-12">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold tracking-tight">
                Customer Details
              </h2>
              {customerDetail && customerDetail.customerType !== "retail" && (
                <Badge variant="outline" className="h-4 px-1.5 text-[10px] uppercase">
                  {customerDetail.customerType}
                </Badge>
              )}
            </div>
            {customerDetail?.company && (
              <p className="mt-0.5 text-xs text-muted-foreground">
                {customerDetail.company}
              </p>
            )}
          </div>

          {customerDetail && (
            <ScrollArea className="min-h-0 flex-1 px-6 py-5">
              <div className="space-y-6">
                <div className="flex items-center gap-3">
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold">
                    {getInitials(customerDetail.name)}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-base font-semibold">
                      {customerDetail.name}
                    </div>
                    {customerDetail.phone && (
                      <div className="text-xs text-muted-foreground">
                        {customerDetail.phone}
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 border-y py-4 text-xs">
                  <div>
                    <div className="text-muted-foreground">Total Orders</div>
                    <div className="mt-0.5 font-mono text-base font-semibold">
                      {customerDetail.ordersCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Returned</div>
                    <div
                      className={`mt-0.5 font-mono text-base font-semibold ${
                        customerDetail.returnedCount > 0
                          ? "text-rose-600 dark:text-rose-400"
                          : ""
                      }`}
                    >
                      {customerDetail.returnedCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Total Spent</div>
                    <div className="mt-0.5 font-mono text-sm font-semibold">
                      {formatMoney(customerDetail.totalSpent, currency)}
                    </div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Due Balance</div>
                    <div
                      className={`mt-0.5 font-mono text-sm font-semibold ${
                        customerDetail.dueBalance > 0.01
                          ? "text-rose-600 dark:text-rose-400"
                          : ""
                      }`}
                    >
                      {formatMoney(customerDetail.dueBalance, currency)}
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Contact & Address
                  </div>
                  {customerDetail.phone && (
                    <div className="flex items-center gap-2.5 text-muted-foreground">
                      <Phone className="size-3.5 shrink-0" />
                      <a
                        href={`tel:${customerDetail.phone}`}
                        className="text-foreground hover:underline"
                      >
                        {customerDetail.phone}
                      </a>
                    </div>
                  )}
                  {customerDetail.email && (
                    <div className="flex items-center gap-2.5 text-muted-foreground">
                      <Mail className="size-3.5 shrink-0" />
                      <span className="text-foreground">
                        {customerDetail.email}
                      </span>
                    </div>
                  )}
                  {(customerDetail.address || customerDetail.city) && (
                    <div className="flex items-start gap-2.5 text-muted-foreground">
                      <MapPin className="mt-0.5 size-3.5 shrink-0" />
                      <span className="text-foreground">
                        {[customerDetail.address, customerDetail.city]
                          .filter(Boolean)
                          .join(", ")}
                      </span>
                    </div>
                  )}
                </div>

                {customerDetail.note && (
                  <div className="space-y-1.5 border-t pt-4 text-xs">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Note
                    </div>
                    <p className="leading-relaxed text-muted-foreground">
                      {customerDetail.note}
                    </p>
                  </div>
                )}
              </div>
            </ScrollArea>
          )}

          <SheetFooter className="border-t bg-card px-6 py-3.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCustomerSheetOpen(false)}
            >
              Close
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* Update Payment Dialog */}
      <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
        <DialogContent className="sm:max-w-sm shadow-none">
          <DialogHeader>
            <DialogTitle>Update Payment</DialogTitle>
            <DialogDescription>
              Total order amount: {formatMoney(order.grandTotal, currency)}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSavePayment} className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Paid Amount</Label>
              <Input
                type="number"
                min={0}
                max={order.grandTotal}
                step="0.01"
                value={paidInput}
                onChange={(e) => setPaidInput(e.target.value)}
                className="h-9 font-mono"
                autoFocus
              />
            </div>
            <div className="flex gap-1.5">
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => setPaidInput("0")}
              >
                Unpaid (0)
              </Button>
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => setPaidInput(String(order.grandTotal))}
              >
                Mark Fully Paid
              </Button>
            </div>
            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPaymentDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Saving..." : "Save Payment"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Order Note Dialog */}
      <Dialog open={noteDialogOpen} onOpenChange={setNoteDialogOpen}>
        <DialogContent className="sm:max-w-sm shadow-none">
          <DialogHeader>
            <DialogTitle>{order.note ? "Edit Note" : "Add Note"}</DialogTitle>
            <DialogDescription>
              Internal note for {order.orderNumber}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveNote} className="space-y-3">
            <Textarea
              rows={3}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Write a note..."
              autoFocus
            />
            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setNoteDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Saving..." : "Save Note"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="sm:max-w-sm shadow-none">
          <DialogHeader>
            <DialogTitle>Delete {order.orderNumber}?</DialogTitle>
            <DialogDescription>
              This action cannot be undone. The order and its line items will be
              permanently removed.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={busy}
              onClick={handleDelete}
            >
              {busy ? "Deleting..." : "Delete Order"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
