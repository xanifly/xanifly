import { useEffect, useMemo, useState } from "react";
import { useSync } from "xansync";
import {
  Check,
  ChevronDown,
  ExternalLink,
  Loader2,
  MapPin,
  Package,
  Pencil,
  Phone,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import { Drawer, extractRelationId } from "xanos";
import { CustomerModel } from "@xanos/customers/db";
import { OrderModel } from "@xanos/orders/db";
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
  Popover,
  PopoverContent,
  PopoverTrigger,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  toast,
} from "xanos/ui";
import type { ShipmentStatus } from "../db";
import {
  createShipment,
  deleteShipment,
  updateShipment,
  type ShipmentMetaBundle,
} from "../lib/shipmentData";
import {
  DEFAULT_SHIPMENT_SETTINGS,
  getShipmentSettings,
  getZonesForCourier,
} from "../lib/shipmentSettings";
import {
  SHIPMENT_COURIERS,
  SHIPMENT_STATUS_META,
  formatDateTime,
  formatMoney,
  type ShipmentOrderOption,
  type ShipmentRow,
} from "../lib/shipmentUtils";

const ALL_STATUSES: ShipmentStatus[] = [
  "pending",
  "packed",
  "dispatched",
  "in_transit",
  "delivered",
  "returned",
];

function getAllowedStatuses(current: ShipmentStatus): ShipmentStatus[] {
  if (current === "returned") return ["returned"];
  if (current === "delivered") return ["delivered", "returned"];
  return ALL_STATUSES;
}

export function ShipmentDrawer({
  open,
  onOpenChange,
  shipment,
  initialOrderId,
  orgId,
  branchId,
  userId,
  currency,
  meta,
  canDelete,
  onSaved,
  onDeleted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shipment: ShipmentRow | null;
  initialOrderId?: number | null;
  orgId: number;
  branchId: number;
  userId: number;
  currency: string;
  meta: ShipmentMetaBundle;
  canDelete: boolean;
  onSaved: (row: ShipmentRow) => void;
  onDeleted?: (id: number) => void;
}) {
  const isEdit = Boolean(shipment);
  const [editMode, setEditMode] = useState(false);

  const [selectedOrder, setSelectedOrder] =
    useState<ShipmentOrderOption | null>(null);
  const [orderOpen, setOrderOpen] = useState(false);
  const [orderQuery, setOrderQuery] = useState("");

  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [courierName, setCourierName] = useState("Steadfast");
  const [selectedZone, setSelectedZone] = useState("");
  const [trackingCode, setTrackingCode] = useState("");
  const [shippingFee, setShippingFee] = useState("60");

  const linkedOrderState = useSync(async () => {
    if (!open || !orgId || !shipment) return null;
    if (!shipment.orderId && !shipment.orderNumber) return null;
    try {
      const raw: any = shipment.orderId
        ? await OrderModel.findOne({
            where: { id: shipment.orderId, organization: orgId },
            select: {
              id: true,
              orderNumber: true,
              status: true,
              grandTotal: true,
              paidAmount: true,
              dueAmount: true,
              paymentStatus: true,
              itemsCount: true,
            },
          })
        : await OrderModel.findOne({
            where: { orderNumber: shipment.orderNumber!, organization: orgId },
            select: {
              id: true,
              orderNumber: true,
              status: true,
              grandTotal: true,
              paidAmount: true,
              dueAmount: true,
              paymentStatus: true,
              itemsCount: true,
            },
          });
      if (!raw) return null;
      return {
        id: Number(raw.id),
        orderNumber: String(raw.orderNumber ?? shipment.orderNumber ?? ""),
        status: String(raw.status ?? "pending"),
        grandTotal: Number(raw.grandTotal ?? 0),
        paidAmount: Number(raw.paidAmount ?? 0),
        dueAmount: Number(raw.dueAmount ?? 0),
        paymentStatus: String(raw.paymentStatus ?? "unpaid"),
        itemsCount: Number(raw.itemsCount ?? 0),
      };
    } catch {
      return null;
    }
  }, [open, orgId, shipment?.id, shipment?.orderId, shipment?.orderNumber]);
  const linkedOrder = linkedOrderState.data ?? null;

  const settingsState = useSync(
    () =>
      open && orgId
        ? getShipmentSettings(orgId)
        : Promise.resolve(DEFAULT_SHIPMENT_SETTINGS),
    [open, orgId],
  );
  const availableZones = useMemo(
    () =>
      getZonesForCourier(
        settingsState.data?.shippingZones ??
          DEFAULT_SHIPMENT_SETTINGS.shippingZones,
        courierName === "none" ? "" : courierName,
      ),
    [settingsState.data?.shippingZones, courierName],
  );
  const [codAmount, setCodAmount] = useState("0");
  const [status, setStatus] = useState<ShipmentStatus>("pending");
  const [note, setNote] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !shipment || !editMode) return;
    if (selectedZone) return;
    if (!settingsState.data?.shippingZones) return;
    const zones = getZonesForCourier(
      settingsState.data.shippingZones,
      courierName === "none" ? "" : courierName,
    );
    const matched = zones.find(
      (z) => Number(z.fee) === Number(shippingFee || 0),
    );
    if (matched) {
      setSelectedZone(matched.name);
    }
  }, [open, shipment, editMode, settingsState.data?.shippingZones, courierName]);

  useEffect(() => {
    if (!open) return;
    setEditMode(false);
    if (shipment) {
      setSelectedOrder(null);
      setRecipientName(shipment.recipientName);
      setRecipientPhone(shipment.recipientPhone ?? "");
      setAddress(shipment.address ?? "");
      setCity(shipment.city ?? "");
      setCourierName(shipment.courierName || "none");
      setTrackingCode(shipment.trackingCode ?? "");
      setShippingFee(String(shipment.shippingFee ?? 0));
      setCodAmount(String(shipment.codAmount ?? 0));
      const zonesForShipment = getZonesForCourier(
        settingsState.data?.shippingZones ??
          DEFAULT_SHIPMENT_SETTINGS.shippingZones,
        shipment.courierName || "",
      );
      const matchedZone = zonesForShipment.find(
        (z) => Number(z.fee) === Number(shipment.shippingFee ?? 0),
      );
      setSelectedZone(matchedZone ? matchedZone.name : "");
      setStatus(shipment.status);
      setNote(shipment.note ?? "");
    } else {
      const prefill = initialOrderId
        ? (meta.orders.find((o) => o.id === initialOrderId) ?? null)
        : null;
      if (prefill) {
        setSelectedOrder(prefill);
        setOrderQuery("");
        setRecipientName(prefill.customerName);
        setRecipientPhone(prefill.customerPhone ?? "");
        setAddress(prefill.customerAddress ?? "");
        setCity(prefill.customerCity ?? "");
        setCourierName(settingsState.data?.defaultCourier || "Steadfast");
        setTrackingCode("");
        setShippingFee(String(prefill.shippingFee || 60));
        setCodAmount(String(prefill.dueAmount || 0));
        setStatus("pending");
        setNote(settingsState.data?.defaultDispatchNote ?? "");
        return;
      }

      if (initialOrderId) {
        let active = true;
        OrderModel.findById(initialOrderId)
          .then(async (rawOrder) => {
            if (!active || !rawOrder) return;
            const custId = rawOrder.customer
              ? extractRelationId(rawOrder.customer)
              : 0;
            const rawCust = custId
              ? await CustomerModel.findById(custId).catch(() => null)
              : null;
            if (!active) return;
            const opt: ShipmentOrderOption = {
              id: Number(rawOrder.id),
              orderNumber: String(rawOrder.orderNumber ?? ""),
              customerName: String(rawOrder.customerName ?? "Customer"),
              customerPhone: rawOrder.customerPhone
                ? String(rawOrder.customerPhone)
                : null,
              customerAddress: rawCust?.address
                ? String(rawCust.address)
                : null,
              customerCity: rawCust?.city ? String(rawCust.city) : null,
              shippingFee: Number(rawOrder.shippingFee ?? 0),
              dueAmount: Number(rawOrder.dueAmount ?? 0),
              source: String(rawOrder.source ?? "manual"),
              status: String(rawOrder.status ?? "pending"),
            };
            setSelectedOrder(opt);
            setRecipientName(opt.customerName);
            setRecipientPhone(opt.customerPhone ?? "");
            setAddress(opt.customerAddress ?? "");
            setCity(opt.customerCity ?? "");
            setShippingFee(String(opt.shippingFee || 60));
            setCodAmount(String(opt.dueAmount || 0));
          })
          .catch(() => {
            // Non-blocking fallback
          });
        return () => {
          active = false;
        };
      }

      setSelectedOrder(null);
      setOrderQuery("");
      setRecipientName("");
      setRecipientPhone("");
      setAddress("");
      setCity("");
      setCourierName(settingsState.data?.defaultCourier || "Steadfast");
      setTrackingCode("");
      setShippingFee("60");
      setCodAmount("0");
      setStatus("pending");
      setNote(settingsState.data?.defaultDispatchNote ?? "");
    }
  }, [open, shipment, initialOrderId, meta.orders]);

  // Apply saved default courier & dispatch note once settings finish loading in create mode
  useEffect(() => {
    if (!open || shipment || !settingsState.data) return;
    if (settingsState.data.defaultCourier) {
      setCourierName((prev) =>
        !prev || prev === "Steadfast" ? settingsState.data!.defaultCourier : prev,
      );
    }
    if (settingsState.data.defaultDispatchNote) {
      setNote((prev) => prev || settingsState.data!.defaultDispatchNote);
    }
  }, [open, shipment, settingsState.data]);

  const filteredOrders = useMemo(() => {
    const q = orderQuery.trim().toLowerCase();
    if (!q) return meta.orders.slice(0, 40);
    return meta.orders
      .filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          (o.customerPhone ?? "").toLowerCase().includes(q),
      )
      .slice(0, 40);
  }, [meta.orders, orderQuery]);

  const pickOrder = (o: ShipmentOrderOption | null) => {
    setSelectedOrder(o);
    setOrderOpen(false);
    setOrderQuery("");
    if (o) {
      setRecipientName(o.customerName);
      setRecipientPhone(o.customerPhone ?? "");
      setAddress(o.customerAddress ?? "");
      setCity(o.customerCity ?? "");
      setCourierName("Steadfast");
      setTrackingCode("");
      setShippingFee(String(o.shippingFee || 60));
      setCodAmount(String(o.dueAmount || 0));
    }
  };

  const handleQuickStatusChange = async (nextStatus: ShipmentStatus) => {
    if (!shipment || nextStatus === shipment.status) return;
    setSaving(true);
    try {
      const updated = await updateShipment({
        shipment,
        status: nextStatus,
        userId,
      });
      toast.add({
        title: `${updated.shipmentNumber} marked ${SHIPMENT_STATUS_META[nextStatus].label}`,
        type: "success",
      });
      setStatus(updated.status);
      onSaved(updated);
    } catch (err: any) {
      toast.add({
        title: err?.message || "Failed to update status",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientName.trim()) {
      toast.add({ title: "Enter a recipient name.", type: "error" });
      return;
    }
    setSaving(true);
    try {
      if (shipment) {
        const updated = await updateShipment({
          shipment,
          status,
          courierName: courierName === "none" ? null : courierName,
          trackingCode: trackingCode.trim() || null,
          shippingFee: Math.max(0, Number(shippingFee) || 0),
          codAmount: Math.max(0, Number(codAmount) || 0),
          note: note.trim() || null,
          userId,
        });
        toast.add({
          title: `${updated.shipmentNumber} updated`,
          type: "success",
        });
        setEditMode(false);
        onSaved(updated);
      } else {
        const created = await createShipment({
          orgId,
          branchId,
          userId,
          orderId: selectedOrder?.id ?? null,
          orderNumber: selectedOrder?.orderNumber ?? null,
          recipientName,
          recipientPhone,
          address,
          city,
          courierName: courierName === "none" ? null : courierName,
          trackingCode,
          shippingFee: Math.max(0, Number(shippingFee) || 0),
          codAmount: Math.max(0, Number(codAmount) || 0),
          status,
          note,
        });
        toast.add({
          title: `Shipment ${created.shipmentNumber} created`,
          type: "success",
        });
        onSaved(created);
        onOpenChange(false);
      }
    } catch (err: any) {
      toast.add({
        title: err?.message || "Failed to save shipment",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!shipment) return;
    setSaving(true);
    try {
      await deleteShipment(shipment.id, userId);
      toast.add({
        title: `Deleted ${shipment.shipmentNumber}`,
        type: "success",
      });
      setDeleteDialogOpen(false);
      onDeleted?.(shipment.id);
      onOpenChange(false);
    } catch (err: any) {
      toast.add({
        title: err?.message || "Failed to delete shipment",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const isReturnedLocked = Boolean(shipment && shipment.status === "returned");
  const allowedStatuses = shipment
    ? getAllowedStatuses(shipment.status)
    : ALL_STATUSES;
  const currentMeta = shipment ? SHIPMENT_STATUS_META[shipment.status] : null;
  const fullAddress = shipment
    ? [shipment.address, shipment.city].filter(Boolean).join(", ")
    : "";

  return (
    <>
      <div className="flex h-full min-h-0 flex-1 flex-col">
          {/* Header */}
          <div className="flex items-start justify-between border-b px-6 py-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-mono text-base font-semibold tracking-tight">
                  {isEdit ? shipment!.shipmentNumber : "New Shipment"}
                </h2>
                {currentMeta && (
                  <Badge
                    variant="secondary"
                    className={`text-[11px] font-medium ${currentMeta.tone}`}
                  >
                    {currentMeta.label}
                  </Badge>
                )}
              </div>
              {isEdit && (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {formatDateTime(shipment!.createdAt)}
                  {shipment!.orderNumber
                    ? ` · Order ${shipment!.orderNumber}`
                    : ""}
                </p>
              )}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="bg-secondary"
              onClick={() => onOpenChange(false)}
            >
              <X className="size-4" />
            </Button>
          </div>

          {/* VIEW MODE (existing shipment, not editing) */}
          {isEdit && !editMode && shipment ? (
            <div className="flex h-full min-h-0 flex-col">
              <ScrollArea className="min-h-0 flex-1 px-6">
                <div className="space-y-5 py-5">
                  {/* Status selector (locked if returned; only delivered/returned if delivered) */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Select
                      value={shipment.status}
                      disabled={saving || isReturnedLocked}
                      onValueChange={(v) => {
                        if (!v) return;
                        void handleQuickStatusChange(v as ShipmentStatus);
                      }}
                    >
                      <SelectTrigger className="h-9 w-44">
                        <SelectValue>
                          {SHIPMENT_STATUS_META[shipment.status].label}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {allowedStatuses.map((st) => (
                          <SelectItem key={st} value={st}>
                            {SHIPMENT_STATUS_META[st].label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {isReturnedLocked ? (
                      <span className="text-xs text-muted-foreground">
                        Closed — status locked
                      </span>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-9"
                        onClick={() => setEditMode(true)}
                      >
                        <Pencil className="mr-1.5 size-3.5" />
                        Edit Details
                      </Button>
                    )}
                  </div>

                  {/* Linked Order */}
                  {(linkedOrder || shipment.orderId || shipment.orderNumber) && (
                    <div className="rounded-lg border bg-muted/30 p-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                            <ShoppingBag className="size-3.5" />
                            Linked Order
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-sm font-semibold">
                              {linkedOrder?.orderNumber ||
                                shipment.orderNumber ||
                                `#${shipment.orderId}`}
                            </span>
                            {linkedOrder && (
                              <Badge
                                variant="outline"
                                className="text-[10px] capitalize"
                              >
                                {linkedOrder.status.replace("_", " ")}
                              </Badge>
                            )}
                          </div>
                          {linkedOrder && (
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                              <span>
                                {linkedOrder.itemsCount} item(s)
                              </span>
                              <span className="font-mono font-medium text-foreground">
                                {formatMoney(linkedOrder.grandTotal, currency)}
                              </span>
                              <span className="capitalize">
                                {linkedOrder.paymentStatus}
                              </span>
                            </div>
                          )}
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          className="shrink-0"
                          onClick={() =>
                            Drawer.open("orders:view", {
                              orderId: linkedOrder?.id ?? shipment.orderId ?? undefined,
                              orderNumber:
                                linkedOrder?.orderNumber ??
                                shipment.orderNumber ??
                                undefined,
                            })
                          }
                        >
                          <ExternalLink className="mr-1 size-3" />
                          View Order
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Recipient */}
                  <div className="space-y-2 border-y py-4">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Recipient
                    </div>
                    <div className="text-sm font-semibold">
                      {shipment.recipientName}
                    </div>
                    <div className="space-y-1 text-xs text-muted-foreground">
                      {shipment.recipientPhone && (
                        <div className="flex items-center gap-2">
                          <Phone className="size-3.5 shrink-0" />
                          <a
                            href={`tel:${shipment.recipientPhone}`}
                            className="text-foreground hover:underline"
                          >
                            {shipment.recipientPhone}
                          </a>
                        </div>
                      )}
                      {fullAddress && (
                        <div className="flex items-start gap-2">
                          <MapPin className="mt-0.5 size-3.5 shrink-0" />
                          <span className="text-foreground">{fullAddress}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Courier & Charges */}
                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <div className="text-muted-foreground">Courier</div>
                      <div className="mt-0.5 text-sm font-medium">
                        {shipment.courierName || "Unassigned"}
                      </div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Tracking Code</div>
                      <div className="mt-0.5 font-mono text-sm font-medium">
                        {shipment.trackingCode || "—"}
                      </div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">COD Amount</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold">
                        {shipment.codAmount > 0
                          ? formatMoney(shipment.codAmount, currency)
                          : "Paid"}
                      </div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Shipping Fee</div>
                      <div className="mt-0.5 font-mono text-sm font-medium">
                        {formatMoney(shipment.shippingFee, currency)}
                      </div>
                    </div>
                    {shipment.shippedAt && (
                      <div>
                        <div className="text-muted-foreground">Dispatched</div>
                        <div className="mt-0.5 font-medium">
                          {formatDateTime(shipment.shippedAt)}
                        </div>
                      </div>
                    )}
                    {shipment.deliveredAt && (
                      <div>
                        <div className="text-muted-foreground">Delivered</div>
                        <div className="mt-0.5 font-medium">
                          {formatDateTime(shipment.deliveredAt)}
                        </div>
                      </div>
                    )}
                  </div>

                  {shipment.note && (
                    <div className="space-y-1 border-t pt-4">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Note
                      </div>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {shipment.note}
                      </p>
                    </div>
                  )}
                </div>
              </ScrollArea>

              <div className="flex items-center justify-between border-t bg-card px-6 py-3.5">
                {canDelete ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    disabled={saving}
                    onClick={() => setDeleteDialogOpen(true)}
                  >
                    <Trash2 className="mr-1.5 size-4" />
                    Delete
                  </Button>
                ) : (
                  <span />
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onOpenChange(false)}
                >
                  Close
                </Button>
              </div>
            </div>
          ) : (
            /* CREATE / EDIT FORM */
            <form
              onSubmit={handleSubmit}
              className="flex h-full min-h-0 flex-col"
            >
              <ScrollArea className="min-h-0 flex-1 px-6">
                <div className="space-y-5 py-5">
                  {!isEdit && (
                    <div className="space-y-1.5">
                      <Label className="text-xs text-muted-foreground">
                        Link Order (optional)
                      </Label>
                      <Popover open={orderOpen} onOpenChange={setOrderOpen}>
                        <PopoverTrigger className="flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-input bg-transparent px-3 text-left text-sm transition-colors hover:bg-muted/40">
                          <span className="flex min-w-0 items-center gap-2 truncate">
                            <Package className="size-3.5 shrink-0 text-muted-foreground" />
                            <span className="truncate">
                              {selectedOrder
                                ? `${selectedOrder.orderNumber} · ${selectedOrder.customerName}`
                                : "Select an order to auto-fill"}
                            </span>
                          </span>
                          <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
                        </PopoverTrigger>
                        <PopoverContent align="start" className="w-80 gap-0 p-0">
                          <div className="border-b p-2">
                            <div className="relative">
                              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                              <Input
                                value={orderQuery}
                                onChange={(e) => setOrderQuery(e.target.value)}
                                placeholder="Search order #, name, phone..."
                                className="h-8 pl-8 text-xs"
                              />
                            </div>
                          </div>
                          <ScrollArea className="h-60">
                            <div className="p-1">
                              <button
                                type="button"
                                onClick={() => pickOrder(null)}
                                className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs text-muted-foreground hover:bg-muted"
                              >
                                <span>No linked order (manual parcel)</span>
                                {!selectedOrder && (
                                  <Check className="size-3.5" />
                                )}
                              </button>
                              {filteredOrders.map((o) => (
                                <button
                                  key={o.id}
                                  type="button"
                                  onClick={() => pickOrder(o)}
                                  className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-sm hover:bg-muted"
                                >
                                  <div className="min-w-0">
                                    <div className="truncate font-mono text-xs font-semibold">
                                      {o.orderNumber}
                                    </div>
                                    <div className="truncate text-[11px] text-muted-foreground">
                                      {o.customerName}
                                      {o.dueAmount > 0
                                        ? ` · COD ${formatMoney(o.dueAmount, currency)}`
                                        : ""}
                                    </div>
                                  </div>
                                  {selectedOrder?.id === o.id && (
                                    <Check className="size-3.5 shrink-0" />
                                  )}
                                </button>
                              ))}
                            </div>
                          </ScrollArea>
                        </PopoverContent>
                      </Popover>
                    </div>
                  )}

                  {!isEdit && (
                    <div className="space-y-2.5 border-t pt-4">
                      <Label className="text-xs text-muted-foreground">
                        Recipient & Destination
                      </Label>
                      <div className="grid grid-cols-2 gap-3">
                        <Input
                          value={recipientName}
                          onChange={(e) => setRecipientName(e.target.value)}
                          placeholder="Recipient name *"
                          className="h-9"
                        />
                        <Input
                          value={recipientPhone}
                          onChange={(e) => setRecipientPhone(e.target.value)}
                          placeholder="Phone"
                          className="h-9"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-2.5">
                        <Input
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder="Delivery address"
                          className="col-span-2 h-9"
                        />
                        <Input
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="City"
                          className="h-9"
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-2.5 border-t pt-4">
                    <Label className="text-xs text-muted-foreground">
                      Courier & Status
                    </Label>
                    <div className="grid grid-cols-2 gap-3">
                      <Select
                        value={courierName}
                        disabled={Boolean(shipment)}
                        onValueChange={(v) => {
                          const nextCourier = v ?? "none";
                          setCourierName(nextCourier);
                          setSelectedZone("");
                        }}
                      >
                        <SelectTrigger className="h-9 w-full">
                          <SelectValue>
                            {courierName === "none" ? "No Courier" : courierName}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">No Courier</SelectItem>
                          {SHIPMENT_COURIERS.map((c) => (
                            <SelectItem key={c} value={c}>
                              {c}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Select
                        value={status}
                        disabled={isReturnedLocked}
                        onValueChange={(v) => v && setStatus(v as ShipmentStatus)}
                      >
                        <SelectTrigger className="h-9 w-full">
                          <SelectValue>
                            {SHIPMENT_STATUS_META[status].label}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {allowedStatuses.map((st) => (
                            <SelectItem key={st} value={st}>
                              {SHIPMENT_STATUS_META[st].label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <Input
                      value={trackingCode}
                      onChange={(e) => setTrackingCode(e.target.value)}
                      placeholder="Courier tracking code"
                      className="h-9"
                    />
                  </div>

                  <div className="space-y-2.5 border-t pt-4">
                    <Label className="text-xs text-muted-foreground">
                      Charges & Note
                    </Label>
                    {availableZones.length > 0 && (
                      <div className="space-y-1">
                        <span className="text-[11px] text-muted-foreground">
                          Delivery Zone
                        </span>
                        <Select
                          value={selectedZone || "__none__"}
                          disabled={Boolean(shipment)}
                          onValueChange={(v) => {
                            const zoneName = !v || v === "__none__" ? "" : v;
                            setSelectedZone(zoneName);
                            const matched = availableZones.find(
                              (z) => z.name === zoneName,
                            );
                            if (matched) {
                              setShippingFee(String(matched.fee));
                            }
                          }}
                        >
                          <SelectTrigger className="h-9 w-full">
                            <SelectValue placeholder="Select zone to auto-fill fee">
                              {selectedZone || "Select zone to auto-fill fee"}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">
                              Manual fee
                            </SelectItem>
                            {availableZones.map((zone) => (
                              <SelectItem key={zone.name} value={zone.name}>
                                {zone.name} — {formatMoney(zone.fee, currency)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <span className="text-[11px] text-muted-foreground">
                          Shipping Fee
                        </span>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={shippingFee}
                          disabled={Boolean(shipment) || Boolean(selectedZone)}
                          onChange={(e) => setShippingFee(e.target.value)}
                          className="h-9 font-mono"
                        />
                        {shipment ? (
                          <p className="text-[10px] text-muted-foreground">
                            Locked after shipment creation.
                          </p>
                        ) : selectedZone ? (
                          <p className="text-[10px] text-muted-foreground">
                            Locked to {selectedZone}. Select Manual fee to edit.
                          </p>
                        ) : null}
                      </div>
                      <div className="space-y-1">
                        <span className="text-[11px] text-muted-foreground">
                          COD to Collect
                        </span>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={codAmount}
                          disabled={Boolean(shipment)}
                          onChange={(e) => setCodAmount(e.target.value)}
                          className="h-9 font-mono"
                        />
                      </div>
                    </div>
                    <Textarea
                      rows={2}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Parcel note (optional)"
                    />
                  </div>
                </div>
              </ScrollArea>

              <div className="flex items-center justify-end gap-2 border-t bg-card px-6 py-3.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    isEdit ? setEditMode(false) : onOpenChange(false)
                  }
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={saving}>
                  {saving && (
                    <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                  )}
                  {isEdit ? "Save Changes" : "Create Shipment"}
                </Button>
              </div>
            </form>
          )}
      </div>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="sm:max-w-sm shadow-none">
          <DialogHeader>
            <DialogTitle>Delete {shipment?.shipmentNumber}?</DialogTitle>
            <DialogDescription>
              This action cannot be undone. The shipment record will be
              permanently removed.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => setDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={saving}
              onClick={handleDelete}
            >
              {saving ? "Deleting..." : "Delete Shipment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
