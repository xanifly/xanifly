"use client";

import { useEffect, useState } from "react";
import {
  ChevronRight,
  MessageSquare,
  Printer,
  Receipt,
  Settings,
  ShieldCheck,
  Trash2,
  Truck,
  User,
  Wallet,
} from "lucide-react";
import { Confirm, Drawer } from "xanos";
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
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Textarea,
  toast,
} from "xanos/ui";
import { CustomerModel } from "@xanos/customers/db";
import { ShipmentModel } from "@xanos/shipments/db";
import { mapShipmentRow, type ShipmentRow } from "@xanos/shipments/utils";
import { EntityTasksPanel } from "@xanos/tasks/ui";
import { WarrantyModel, type WarrantyUnit } from "@xanos/warranty/db";
import {
  formatShortDate,
  formatWarrantyDuration,
  getTodayYmd,
} from "@xanos/warranty/utils";
import {
  OrderItemModel,
  OrderItemSerialModel,
  OrderModel,
  type OrderStatus,
} from "../db";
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
  const hasWarrantyApp = Boolean(
    workspace?.org.installedApps.includes("warranty"),
  );
  const hasTasksApp = Boolean(workspace?.org.installedApps.includes("tasks"));

  const [items, setItems] = useState<OrderItemRow[]>([]);
  const [itemWarranties, setItemWarranties] = useState<Map<number, any>>(
    () => new Map(),
  );
  const [loadingItems, setLoadingItems] = useState(false);
  const [customerDetail, setCustomerDetail] =
    useState<CustomerDetailSnapshot | null>(null);

  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [paidInput, setPaidInput] = useState("0");

  const [noteDialogOpen, setNoteDialogOpen] = useState(false);
  const [noteInput, setNoteInput] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [optionsItem, setOptionsItem] = useState<OrderItemRow | null>(null);
  const [optSerials, setOptSerials] = useState<string[]>([]);
  const [optNote, setOptNote] = useState("");
  const [optSaving, setOptSaving] = useState(false);

  const [busy, setBusy] = useState(false);
  const [existingShipment, setExistingShipment] = useState<ShipmentRow | null>(
    null,
  );

  useEffect(() => {
    if (!open || !order) return;
    setPaidInput(String(order.paidAmount ?? 0));
    setNoteInput(order.note || "");
    setCustomerDetail(null);
    setExistingShipment(null);

    let active = true;
    if (hasShipmentsApp && order.id) {
      ShipmentModel.find({
        where: { organization: orgId, order: order.id },
        order: { id: "desc" },
      })
        .then((rows) => {
          if (!active) return;
          const activeRow = (rows as Array<any>).find(
            (r) => r.status !== "cancelled",
          );
          setExistingShipment(activeRow ? mapShipmentRow(activeRow) : null);
        })
        .catch(() => {
          if (active) setExistingShipment(null);
        });
    }
    setLoadingItems(true);
    setItemWarranties(new Map());
    fetchOrderItems(orgId, order.id)
      .then(async (res) => {
        if (!active) return;
        setItems(res);
        if (hasWarrantyApp && res.length > 0) {
          const itemIds = res.map((r) => r.id).filter((id) => id > 0);
          if (itemIds.length > 0) {
            const wRows = (await WarrantyModel.find({
              where: {
                organization: orgId,
                entityType: "order_item",
                entityId: { in: itemIds },
              },
            }).catch(() => [])) as any[];
            if (active) {
              const map = new Map<number, any>();
              for (const w of wRows ?? []) map.set(Number(w.entityId), w);
              setItemWarranties(map);
            }
          }
        }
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
  const isWalkIn =
    !order.customerId || order.customerName === "Walk-in Customer";
  const isOwner = Boolean(workspace?.org.isOwner);
  const showCreateShipment =
    canManage &&
    hasShipmentsApp &&
    workspace &&
    order.source !== "pos" &&
    !isWalkIn &&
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
      await deleteOrder(order.id, userId);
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
      <div className="flex h-full min-h-0 flex-1 flex-col">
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
              {/* Status Select + Create Shipment (hidden for Walk-in Customer or Delivered) */}
              {canManage && !isWalkIn && order.status !== "delivered" && (
                <div className="flex flex-wrap items-center gap-2.5">
                  <Select
                    value={order.status}
                    disabled={busy || isFinalStatus}
                    onValueChange={(v: string | null) => {
                      if (!v || v === order.status) return;
                      if (v === "delivered") {
                        void Confirm.open({
                          title: `Mark ${order.orderNumber} as Delivered?`,
                          description:
                            "After this, the order can only be marked as Returned (or reopened by an owner).",
                          confirmText: "Mark Delivered",
                          cancelText: "Cancel",
                          onConfirm: async () => {
                            await applyUpdate({ nextStatus: "delivered" });
                          },
                        });
                        return;
                      }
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

                  {showCreateShipment && !existingShipment && (
                    <Button
                      size="sm"
                      className="h-9"
                      onClick={() => {
                        Drawer.open(
                          "shipments:create",
                          {
                            orderId: order.id,
                            branchId: order.branchId,
                          },
                          {
                            onSuccess: (created: any) => {
                              if (created?.id) {
                                setExistingShipment(
                                  "organizationId" in created
                                    ? (created as ShipmentRow)
                                    : mapShipmentRow(created),
                                );
                              }
                              toast.add({
                                title: `Shipment created for ${order.orderNumber}.`,
                                type: "success",
                              });
                              onUpdated(order);
                            },
                          },
                        );
                      }}
                    >
                      <Truck className="mr-1.5 size-3.5" />
                      Create Shipment
                    </Button>
                  )}

                  {hasShipmentsApp && existingShipment && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 gap-1.5 border-violet-500/30 bg-violet-500/5 text-xs font-medium text-violet-700 hover:bg-violet-500/15 dark:text-violet-300"
                      onClick={() =>
                        Drawer.open(
                          "shipments:view",
                          {
                            shipment: existingShipment,
                            onDeleted: () => {
                              setExistingShipment(null);
                              onUpdated(order);
                            },
                          },
                          {
                            onSuccess: (updated: any) => {
                              if (updated?.id) {
                                setExistingShipment(
                                  updated.status === "cancelled"
                                    ? null
                                    : "organizationId" in updated
                                      ? (updated as ShipmentRow)
                                      : mapShipmentRow(updated),
                                );
                              }
                              onUpdated(order);
                            },
                          },
                        )
                      }
                    >
                      <Truck className="size-3.5" />
                      {existingShipment.shipmentNumber} ·{" "}
                      <span className="capitalize">
                        {existingShipment.status.replace("_", " ")}
                      </span>
                    </Button>
                  )}
                </div>
              )}

              {/* Compact Customer Row (Name, Phone, Orders, Returned + View drawer) */}
              <div className="flex items-center justify-between gap-3 border-b pb-3.5">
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

                {order.customerId && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 shrink-0 gap-1 px-2 text-xs"
                    onClick={() =>
                      Drawer.open("customers:overview", {
                        customerId: order.customerId!,
                      })
                    }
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
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium">
                            {it.productName}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                            <span>
                              {it.variantTitle !== "Default"
                                ? `${it.variantTitle} · `
                                : ""}
                              {formatQty(it.quantity)} {it.unitShortName} ×{" "}
                              {formatMoney(it.unitPrice, currency)}
                            </span>
                            {it.discountAmount > 0 && (
                              <Badge
                                variant="secondary"
                                className="h-4 px-1.5 font-mono text-[10px] text-emerald-700 dark:text-emerald-400"
                              >
                                −{formatMoney(it.discountAmount, currency)}
                              </Badge>
                            )}
                          </div>
                          {it.note && (
                            <div className="mt-1 flex items-start gap-1.5 text-[11px] text-muted-foreground">
                              <MessageSquare className="mt-0.5 size-3 shrink-0 opacity-70" />
                              <span className="break-words">{it.note}</span>
                            </div>
                          )}
                          {(hasWarrantyApp && itemWarranties.has(it.id)) ||
                          it.serialNumbers.length > 0 ? (
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              {hasWarrantyApp && (() => {
                                const w = itemWarranties.get(it.id);
                                if (!w) return null;
                                const dur = formatWarrantyDuration(
                                  Number(w.durationValue ?? 0),
                                  (w.durationUnit as WarrantyUnit) || "months",
                                );
                                const typeLabel =
                                  w.warrantyType === "replacement"
                                    ? "Replacement"
                                    : w.warrantyType === "service"
                                      ? "Service"
                                      : "Brand";
                                const expired =
                                  w.expiresAt &&
                                  String(w.expiresAt) < getTodayYmd();
                                return (
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                                      expired
                                        ? "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-400"
                                        : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                    }`}
                                  >
                                    <ShieldCheck className="size-3 shrink-0" />
                                    {dur} {typeLabel} Warranty
                                    {w.expiresAt
                                      ? expired
                                        ? ` · Expired ${formatShortDate(String(w.expiresAt))}`
                                        : ` · Valid until ${formatShortDate(String(w.expiresAt))}`
                                      : ""}
                                  </span>
                                );
                              })()}
                              {it.serialNumbers.map((sn, idx) => (
                                <span
                                  key={`${sn}-${idx}`}
                                  className="rounded-md border px-2 py-0.5 font-mono text-[10px] text-muted-foreground"
                                >
                                  SN: {sn}
                                </span>
                              ))}
                            </div>
                          ) : null}
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="font-mono text-sm font-medium">
                            {formatMoney(it.lineTotal, currency)}
                          </span>
                          {canManage && (
                            <button
                              type="button"
                              title="Item options (Serial / Note)"
                              onClick={() => {
                                setOptionsItem(it);
                                const count = Math.max(
                                  1,
                                  Math.round(Number(it.quantity) || 1),
                                );
                                setOptSerials(
                                  Array.from(
                                    { length: count },
                                    (_, i) => it.serialNumbers[i] ?? "",
                                  ),
                                );
                                setOptNote(it.note ?? "");
                              }}
                              className="cursor-pointer rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                            >
                              <Settings className="size-3.5" />
                            </button>
                          )}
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

              {/* Optional Order Tasks (when @xanos/tasks is installed) */}
              {hasTasksApp && (
                <div className="border-t pt-4">
                  <EntityTasksPanel
                    mode="summary"
                    sourceApp="orders"
                    entityType="order"
                    entityId={order.id}
                    taskTitle={`Follow-up: ${order.orderNumber}`}
                    title="Tasks"
                    canManage={canManage}
                    canDelete={canDelete}
                  />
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
                  onClick={() => {
                    const warrantyLabels = new Map<number, string>();
                    if (hasWarrantyApp) {
                      for (const [itemId, w] of itemWarranties.entries()) {
                        const dur = formatWarrantyDuration(
                          Number(w.durationValue ?? 0),
                          (w.durationUnit as WarrantyUnit) || "months",
                        );
                        const typeLabel =
                          w.warrantyType === "replacement"
                            ? "Replacement"
                            : w.warrantyType === "service"
                              ? "Service"
                              : "Brand";
                        warrantyLabels.set(
                          itemId,
                          `${dur} ${typeLabel} Warranty${w.expiresAt ? ` · Valid until ${formatShortDate(String(w.expiresAt))}` : ""}`,
                        );
                      }
                    }
                    printOrderInvoice({
                      order,
                      items,
                      orgName,
                      branchName,
                      currency,
                      warrantyLabels,
                    });
                  }}
                >
                  <Printer className="mr-1.5 size-3.5" />
                  Invoice
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs"
                  onClick={() => {
                    const warrantyLabels = new Map<number, string>();
                    if (hasWarrantyApp) {
                      for (const [itemId, w] of itemWarranties.entries()) {
                        const dur = formatWarrantyDuration(
                          Number(w.durationValue ?? 0),
                          (w.durationUnit as WarrantyUnit) || "months",
                        );
                        const typeLabel =
                          w.warrantyType === "replacement"
                            ? "Replacement"
                            : w.warrantyType === "service"
                              ? "Service"
                              : "Brand";
                        warrantyLabels.set(
                          itemId,
                          `${dur} ${typeLabel} Warranty${w.expiresAt ? ` · Valid until ${formatShortDate(String(w.expiresAt))}` : ""}`,
                        );
                      }
                    }
                    printOrderReceipt({
                      order,
                      items,
                      orgName,
                      branchName,
                      currency,
                      warrantyLabels,
                    });
                  }}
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
                        void Confirm.open({
                          title: `Mark ${order.orderNumber} as returned?`,
                          description:
                            "This will change the order status to Returned.",
                          confirmText: "Mark Returned",
                          cancelText: "Cancel",
                          onConfirm: async () => {
                            await applyUpdate({ nextStatus: "returned" });
                          },
                        })
                      }
                    >
                      Mark Returned
                    </Button>
                  )}
                {isOwner && !isWalkIn && order.status === "delivered" && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs"
                    disabled={busy}
                    onClick={() =>
                      void Confirm.open({
                        title: `Reopen ${order.orderNumber}?`,
                        description:
                          "This will move the order back to Confirmed status.",
                        confirmText: "Reopen",
                        cancelText: "Cancel",
                        onConfirm: async () => {
                          await applyUpdate({ nextStatus: "confirmed" });
                        },
                      })
                    }
                  >
                    Reopen
                  </Button>
                )}
              </div>
            </div>
          </ScrollArea>

          <div className="flex shrink-0 flex-row items-center justify-between border-t bg-card px-6 py-3.5">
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
          </div>
      </div>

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

      {/* Item Options Sheet (Serial / IMEI & Note) */}
      <Sheet
        open={Boolean(optionsItem)}
        onOpenChange={(isOpen) => {
          if (!isOpen && !optSaving) setOptionsItem(null);
        }}
      >
        <SheetContent
          side="right"
          className="flex w-full flex-col sm:max-w-[420px]"
        >
          <SheetHeader className="border-b pb-4">
            <SheetTitle className="text-base">
              {optionsItem?.productName ?? "Item Options"}
            </SheetTitle>
            {optionsItem && (
              <SheetDescription className="font-mono text-xs">
                {optionsItem.variantTitle !== "Default"
                  ? `${optionsItem.variantTitle} · `
                  : ""}
                {formatQty(optionsItem.quantity)} {optionsItem.unitShortName} ×{" "}
                {formatMoney(optionsItem.unitPrice, currency)}
              </SheetDescription>
            )}
          </SheetHeader>

          <form
            className="flex flex-1 flex-col"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!optionsItem) return;
              const cleanSerials = optSerials
                .map((s) => s.trim())
                .filter(Boolean);
              const cleanNote = optNote.trim() || null;
              setOptSaving(true);
              try {
                await OrderItemModel.update({
                  where: { id: optionsItem.id },
                  data: {
                    note: cleanNote,
                  },
                });
                await OrderItemSerialModel.delete({
                  where: { organization: orgId, orderItem: optionsItem.id },
                }).catch(() => {});
                for (const sn of cleanSerials) {
                  await OrderItemSerialModel.create({
                    data: {
                      organization: orgId,
                      order: optionsItem.orderId,
                      orderItem: optionsItem.id,
                      serialNumber: sn,
                    },
                  });
                }
                setItems((prev) =>
                  prev.map((row) =>
                    row.id === optionsItem.id
                      ? { ...row, serialNumbers: cleanSerials, note: cleanNote }
                      : row,
                  ),
                );
                toast.add({
                  title: "Item options saved.",
                  type: "success",
                });
                setOptionsItem(null);
              } catch (err) {
                toast.add({
                  title:
                    err instanceof Error
                      ? err.message
                      : "Failed to save item options.",
                  type: "error",
                });
              } finally {
                setOptSaving(false);
              }
            }}
          >
            <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-5">
              <div className="space-y-2">
                <Label className="text-xs font-medium">
                  Serial / IMEI
                  {optSerials.length > 1 ? ` (${optSerials.length} units)` : ""}
                </Label>
                <div className="space-y-2">
                  {optSerials.map((val, idx) => (
                    <Input
                      key={idx}
                      id={
                        idx === 0
                          ? "detail-item-opt-serial"
                          : `detail-item-opt-serial-${idx}`
                      }
                      value={val}
                      onChange={(e) => {
                        const next = e.target.value;
                        setOptSerials((prev) =>
                          prev.map((s, i) => (i === idx ? next : s)),
                        );
                      }}
                      placeholder={
                        optSerials.length > 1
                          ? `Serial / IMEI #${idx + 1}`
                          : "Optional serial or IMEI number"
                      }
                      className="h-9 font-mono text-xs"
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 border-t pt-4">
                <Label
                  htmlFor="detail-item-opt-note"
                  className="text-xs font-medium"
                >
                  Item Note
                </Label>
                <Textarea
                  id="detail-item-opt-note"
                  rows={3}
                  value={optNote}
                  onChange={(e) => setOptNote(e.target.value)}
                  placeholder="Optional note (e.g. gift wrap, special instruction)"
                  className="text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t p-4">
              <Button
                type="button"
                variant="outline"
                disabled={optSaving}
                onClick={() => setOptionsItem(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={optSaving}>
                {optSaving ? "Saving..." : "Save"}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}
