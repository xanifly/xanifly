import { useEffect, useState } from "react";
import {
  Check,
  Loader2,
  Package,
  Search,
  X,
} from "lucide-react";
import { useSync } from "xansync";
import { Drawer, extractRelationId } from "xanos";
import type { AppDrawerComponentProps, AppDrawerConfig } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Avatar,
  AvatarFallback,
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  toast,
} from "xanos/ui";
import { OrderItemModel, OrderItemSerialModel, OrderModel } from "@xanos/orders/db";
import { ProductModel } from "@xanos/products/db";
import { SupplierModel } from "@xanos/suppliers/db";
import {
  WarrantyClaimModel,
  WarrantyModel,
  type WarrantyDirection,
  type WarrantyStatus,
} from "./db";
import {
  WARRANTY_STATUS_META,
  WARRANTY_STATUS_ORDER,
  addDaysYmd,
  generateWarrantyClaimNo,
  getTodayYmd,
  isWarrantyClosed,
} from "./lib/warrantyUtils";

function parseYmdDate(ymd?: string): Date | undefined {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return undefined;
  const d = new Date(`${ymd}T00:00:00`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function formatDisplayDate(ymd?: string): string {
  const d = parseYmdDate(ymd);
  if (!d) return "";
  return d.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTimestampDate(val: unknown): string {
  if (!val) return "—";
  const d = new Date(val as string | number | Date);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

type ClaimDrawerProps = {
  claim?: any;
  item?: any;
  defaultDirection?: WarrantyDirection;
};

function WarrantyClaimDrawerContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<ClaimDrawerProps>) {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? 0;
  const existing = props?.claim ?? props?.item ?? null;
  const isEdit = Boolean(existing?.id);

  const initialDirection: WarrantyDirection =
    existing?.direction ?? props?.defaultDirection ?? "customer_claim";
  const initialGivenDate = String(existing?.givenDate ?? getTodayYmd());
  const initialDuration = Number(existing?.durationDays ?? 15) || 15;

  const [direction, setDirection] =
    useState<WarrantyDirection>(initialDirection);

  // Order lookup state
  const [orderId, setOrderId] = useState<string>(() => {
    const id = extractRelationId(existing?.order);
    return id ? String(id) : "";
  });
  const [orderQuery, setOrderQuery] = useState("");
  const [orderPickerOpen, setOrderPickerOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [orderItems, setOrderItems] = useState<any[]>([]);
  const [orderItemWarranties, setOrderItemWarranties] = useState<Map<number, any>>(
    () => new Map(),
  );
  const [orderItemSerials, setOrderItemSerials] = useState<
    Map<number, string[]>
  >(() => new Map());
  const [selectedOrderItemId, setSelectedOrderItemId] = useState<number | null>(
    null,
  );
  const [loadingOrderItems, setLoadingOrderItems] = useState(false);

  // Form fields
  const [productId, setProductId] = useState<string>(() => {
    const id = extractRelationId(existing?.product);
    return id ? String(id) : "";
  });
  const [productName, setProductName] = useState<string>(
    String(existing?.productName ?? ""),
  );
  const [serialNumber, setSerialNumber] = useState<string>(
    String(existing?.serialNumber ?? ""),
  );
  const [quantity, setQuantity] = useState<string>(
    String(existing?.quantity ?? 1),
  );
  const [customerId, setCustomerId] = useState<string>(() => {
    const id = extractRelationId(existing?.customer);
    return id ? String(id) : "";
  });
  const [supplierId, setSupplierId] = useState<string>(() => {
    const id = extractRelationId(existing?.supplier);
    return id ? String(id) : "";
  });
  const [givenDate] = useState<string>(initialGivenDate);
  const [durationDays, setDurationDays] = useState<string>(
    String(initialDuration),
  );
  const [expectedReturnDate, setExpectedReturnDate] = useState<string>(
    String(
      existing?.expectedReturnDate ??
        addDaysYmd(initialGivenDate, initialDuration),
    ),
  );
  const [returnedDate, setReturnedDate] = useState<string>(
    String(existing?.returnedDate ?? ""),
  );
  const [status, setStatus] = useState<WarrantyStatus>(
    existing?.status ?? "received",
  );
  const [serviceCost, setServiceCost] = useState<string>(
    String(existing?.serviceCost ?? "0"),
  );
  const [issueNote, setIssueNote] = useState<string>(
    String(existing?.issueNote ?? ""),
  );
  const [resolutionNote, setResolutionNote] = useState<string>(
    String(existing?.resolutionNote ?? ""),
  );
  const [saving, setSaving] = useState(false);

  const { data: lookupData } = useSync(async () => {
    if (!orgId) {
      return { orders: [], products: [], suppliers: [] };
    }
    const [orders, products, suppliers] = await Promise.all([
      OrderModel.find({
        where: { organization: orgId },
        select: {
          id: true,
          orderNumber: true,
          customer: true,
          customerName: true,
          customerPhone: true,
          grandTotal: true,
          status: true,
          createdAt: true,
        },
        order: { id: "desc" },
        limit: { take: 150 },
      }).catch(() => []),
      ProductModel.find({
        where: { organization: orgId },
        select: { id: true, name: true, thumbnail: true },
        order: { name: "asc" },
        limit: { take: 200 },
      }).catch(() => []),
      SupplierModel.find({
        where: { organization: orgId },
        select: { id: true, name: true, phone: true },
        order: { name: "asc" },
        limit: { take: 200 },
      }).catch(() => []),
    ]);
    return {
      orders: (orders ?? []) as any[],
      products: (products ?? []) as any[],
      suppliers: (suppliers ?? []) as any[],
    };
  }, [orgId]);

  const orders = lookupData?.orders ?? [];
  const products = lookupData?.products ?? [];
  const suppliers = lookupData?.suppliers ?? [];

  // Hydrate existing order when editing
  useEffect(() => {
    if (!orderId || selectedOrder || orders.length === 0) return;
    const match = orders.find((o) => String(o.id) === orderId);
    if (match) {
      void selectOrder(match, false);
    }
  }, [orderId, orders, selectedOrder]);

  useEffect(() => {
    if (!isEdit && status === "received" && direction === "supplier_send") {
      setStatus("sent_to_supplier");
    } else if (
      !isEdit &&
      status === "sent_to_supplier" &&
      direction === "customer_claim"
    ) {
      setStatus("received");
    }
  }, [direction, isEdit, status]);

  const selectOrder = async (order: any, autoClearProduct = true) => {
    setSelectedOrder(order);
    setOrderId(String(order.id));
    setOrderQuery("");
    setOrderPickerOpen(false);

    const custId = extractRelationId(order.customer);
    if (custId) setCustomerId(String(custId));

    if (autoClearProduct) {
      setProductId("");
      setProductName("");
    }

    setLoadingOrderItems(true);
    try {
      const items = (await OrderItemModel.find({
        where: { organization: orgId, order: Number(order.id) },
        order: { id: "asc" },
        limit: { take: 100 },
      }).catch(() => [])) as any[];
      const itemList = items ?? [];
      setOrderItems(itemList);
      const itemIds = itemList.map((x) => Number(x.id)).filter((id) => id > 0);
      if (itemIds.length > 0) {
        const [wRows, sRows] = await Promise.all([
          WarrantyModel.find({
            where: {
              organization: orgId,
              entityType: "order_item",
              entityId: { in: itemIds },
            },
          }).catch(() => []),
          OrderItemSerialModel.find({
            where: { organization: orgId, orderItem: { in: itemIds } },
            order: { id: "asc" },
          }).catch(() => []),
        ]);
        const wMap = new Map<number, any>();
        for (const w of (wRows ?? []) as any[]) wMap.set(Number(w.entityId), w);
        setOrderItemWarranties(wMap);

        const sMap = new Map<number, string[]>();
        for (const s of (sRows ?? []) as any[]) {
          const iId = extractRelationId(s.orderItem);
          const val = String(s.serialNumber ?? "").trim();
          if (!iId || !val) continue;
          const list = sMap.get(iId) ?? [];
          list.push(val);
          sMap.set(iId, list);
        }
        setOrderItemSerials(sMap);
      } else {
        setOrderItemWarranties(new Map());
        setOrderItemSerials(new Map());
      }
    } finally {
      setLoadingOrderItems(false);
    }
  };

  const clearSelectedOrder = () => {
    setSelectedOrder(null);
    setOrderId("");
    setOrderItems([]);
    setOrderItemWarranties(new Map());
    setOrderItemSerials(new Map());
    setSelectedOrderItemId(null);
    setOrderQuery("");
    setCustomerId("");
  };

  const filteredOrders = orders.filter((o: any) => {
    const q = orderQuery.trim().toLowerCase();
    if (!q) return true;
    return [o.orderNumber, o.customerName, o.customerPhone]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(q);
  });

  if (!workspace) return null;

  const handleSelectOrderItem = (item: any) => {
    if (isEdit) return;
    const pId = extractRelationId(item.product);
    setSelectedOrderItemId(Number(item.id));
    setProductId(pId ? String(pId) : "");
    const title =
      item.variantTitle && item.variantTitle !== "Default"
        ? `${item.productName} · ${item.variantTitle}`
        : String(item.productName ?? "");
    setProductName(title);
    const serials = orderItemSerials.get(Number(item.id)) ?? [];
    if (serials.length === 1) {
      setSerialNumber(serials[0]!);
      setQuantity("1");
    } else if (serials.length > 1) {
      setSerialNumber(serials[0]!);
      setQuantity("1");
    } else {
      setSerialNumber("");
      setQuantity(String(Math.max(1, Math.round(Number(item.quantity) || 1))));
    }
  };

  const handleStatusChange = (val: string | null) => {
    if (!val) return;
    const next = val as WarrantyStatus;
    setStatus(next);
    if (next === "sent_to_supplier" || next === "in_service") {
      setDirection("supplier_send");
    } else if (next === "received") {
      setDirection("customer_claim");
    }
    if (isWarrantyClosed(next) && !returnedDate) {
      setReturnedDate(getTodayYmd());
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productName.trim()) {
      toast.add({
        title: "Select an item from the order or enter a product name.",
        type: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const safeQty = isEdit
        ? Math.max(1, Math.round(Number(existing?.quantity) || 1))
        : Math.max(1, Math.round(Number(quantity) || 1));
      const safeDuration = Math.max(0, Math.round(Number(durationDays) || 0));
      const safeCost = Math.max(0, Number(serviceCost) || 0);

      const resolvedDirection: WarrantyDirection =
        supplierId || status === "sent_to_supplier" || status === "in_service"
          ? "supplier_send"
          : "customer_claim";

      const data = {
        organization: orgId,
        branch: branchId,
        direction: resolvedDirection,
        order: orderId ? Number(orderId) : null,
        product: productId ? Number(productId) : null,
        productName: productName.trim(),
        serialNumber: serialNumber.trim() || null,
        quantity: safeQty,
        customer: customerId ? Number(customerId) : null,
        supplier: supplierId ? Number(supplierId) : null,
        givenDate: givenDate || getTodayYmd(),
        durationDays: safeDuration,
        expectedReturnDate:
          expectedReturnDate ||
          addDaysYmd(givenDate || getTodayYmd(), safeDuration),
        returnedDate: returnedDate.trim() || null,
        status,
        serviceCost: safeCost,
        issueNote: issueNote.trim() || null,
        resolutionNote: resolutionNote.trim() || null,
      };

      if (isEdit && existing?.id) {
        await WarrantyClaimModel.update({
          where: { id: existing.id },
          data,
        });
        toast.add({ title: "Warranty claim updated.", type: "success" });
      } else {
        await WarrantyClaimModel.create({
          data: {
            ...data,
            claimNo: generateWarrantyClaimNo(),
          },
        });
        toast.add({ title: "Warranty claim created.", type: "success" });
      }
      success();
    } catch (err) {
      toast.add({
        title:
          err instanceof Error ? err.message : "Failed to save warranty claim.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex h-full min-h-0 flex-1 flex-col"
    >
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-4 p-5">
          {/* Step 1: Order Number lookup */}
          <div className="space-y-3">
            <div className="relative space-y-3">
              <Label>Order Number / Customer Phone</Label>
              {selectedOrder ? (
                <div className="flex flex-col gap-4 border-b pb-4">
                  {/* Customer & Order Header (flat, Avatar + View button) */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar className="size-10 shrink-0 border">
                        <AvatarFallback className="text-xs font-semibold">
                          {(selectedOrder.customerName || "C")
                            .trim()
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((p: string) => p[0] ?? "")
                            .join("")
                            .toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-semibold text-foreground">
                            {selectedOrder.customerName || "Walk-in Customer"}
                          </span>
                          <Badge variant="secondary" className="text-[10px] capitalize">
                            {String(selectedOrder.status ?? "").replace(/_/g, " ")}
                          </Badge>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                          <span className="font-mono">
                            {selectedOrder.orderNumber}
                          </span>
                          {selectedOrder.customerPhone && (
                            <span className="font-mono">
                              · {selectedOrder.customerPhone}
                            </span>
                          )}
                          <span>
                            · {formatTimestampDate(selectedOrder.createdAt)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {extractRelationId(selectedOrder.customer) > 0 && (
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() =>
                            Drawer.open(
                              "customers:overview",
                              {
                                customerId: extractRelationId(
                                  selectedOrder.customer,
                                ),
                              },
                              {
                                title:
                                  selectedOrder.customerName || "Customer",
                              },
                            )
                          }
                        >
                          View
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="icon-xs"
                        variant="ghost"
                        onClick={clearSelectedOrder}
                        title="Change order"
                      >
                        <X className="size-3.5" />
                      </Button>
                    </div>
                  </div>

                  {/* Products Table */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      Select item for warranty
                    </div>
                    {loadingOrderItems ? (
                      <div className="flex items-center gap-2 py-3 text-xs text-muted-foreground">
                        <Loader2 className="size-3.5 animate-spin" />
                        Loading order items...
                      </div>
                    ) : orderItems.length === 0 ? (
                      <p className="py-1 text-xs text-muted-foreground">
                        No line items found for this order.
                      </p>
                    ) : (
                      <div className="overflow-hidden rounded-lg border bg-card">
                        <Table>
                          <TableHeader>
                            <TableRow className="hover:bg-transparent">
                              <TableHead className="h-8 text-[11px]">Product</TableHead>
                              <TableHead className="h-8 w-20 text-right text-[11px]">Qty</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {orderItems.map((item) => {
                              const itemTitle =
                                item.variantTitle && item.variantTitle !== "Default"
                                  ? `${item.productName} · ${item.variantTitle}`
                                  : String(item.productName ?? "");
                              const isSelected = productName === itemTitle;
                              const w = orderItemWarranties.get(Number(item.id));
                              const expired =
                                w?.expiresAt &&
                                String(w.expiresAt) < getTodayYmd();

                              return (
                                <TableRow
                                  key={item.id}
                                  onClick={() =>
                                    !isEdit && handleSelectOrderItem(item)
                                  }
                                  className={
                                    isSelected
                                      ? "bg-primary/10 hover:bg-primary/10"
                                      : isEdit
                                        ? "opacity-60"
                                        : "cursor-pointer"
                                  }
                                >
                                  <TableCell className="py-2">
                                    <div className="flex items-center gap-2.5">
                                      {(() => {
                                        const pid = extractRelationId(item.product);
                                        const thumb = pid
                                          ? products.find((p: any) => Number(p.id) === pid)
                                              ?.thumbnail
                                          : null;
                                        return (
                                          <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted/40">
                                            {thumb ? (
                                              <img
                                                src={String(thumb)}
                                                alt={itemTitle}
                                                className="size-full object-cover"
                                              />
                                            ) : (
                                              <Package className="size-3.5 text-muted-foreground" />
                                            )}
                                          </div>
                                        );
                                      })()}
                                      <div className="min-w-0">
                                        <div className="truncate text-xs font-medium">
                                          {itemTitle}
                                        </div>
                                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[10px] text-muted-foreground">
                                          {item.sku && (
                                            <span className="font-mono">{item.sku}</span>
                                          )}
                                          {(orderItemSerials.get(Number(item.id)) ?? []).length > 0 && (
                                            <span className="font-mono text-foreground">
                                              SN:{" "}
                                              {(orderItemSerials.get(Number(item.id)) ?? []).join(", ")}
                                            </span>
                                          )}
                                          {!w || !w.expiresAt ? (
                                            <span>No warranty</span>
                                          ) : (
                                            <span
                                              className={`font-medium ${
                                                expired
                                                  ? "text-rose-600 dark:text-rose-400"
                                                  : "text-emerald-600 dark:text-emerald-400"
                                              }`}
                                            >
                                              {expired
                                                ? `Expired (${formatDisplayDate(String(w.expiresAt))})`
                                                : `Valid until ${formatDisplayDate(String(w.expiresAt))}`}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  </TableCell>
                                  <TableCell className="py-2 text-right font-mono text-xs">
                                    <span className="inline-flex items-center justify-end gap-1.5">
                                      <span>{Number(item.quantity ?? 1)}</span>
                                      {isSelected && (
                                        <Check className="size-3.5 text-primary" />
                                      )}
                                    </span>
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                    {selectedOrderItemId &&
                      (orderItemSerials.get(selectedOrderItemId) ?? []).length >
                        1 && (
                        <div className="space-y-1.5 pt-2">
                          <div className="text-[11px] font-medium text-muted-foreground">
                            Select faulty Serial / IMEI
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {(
                              orderItemSerials.get(selectedOrderItemId) ?? []
                            ).map((sn) => {
                              const active = serialNumber === sn;
                              return (
                                <button
                                  key={sn}
                                  type="button"
                                  onClick={() => setSerialNumber(sn)}
                                  className={`cursor-pointer rounded-md border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                                    active
                                      ? "border-primary bg-primary/10 font-medium text-primary"
                                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                                  }`}
                                >
                                  {sn}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                  </div>
                </div>
              ) : (
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={orderQuery}
                    onFocus={() => {
                      if (orderQuery.trim()) setOrderPickerOpen(true);
                    }}
                    onBlur={() =>
                      setTimeout(() => setOrderPickerOpen(false), 150)
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      setOrderQuery(val);
                      setOrderPickerOpen(val.trim().length > 0);
                    }}
                    onKeyDown={(e) => {
                      if (
                        e.key === "Enter" &&
                        orderQuery.trim().length > 0 &&
                        filteredOrders[0]
                      ) {
                        e.preventDefault();
                        void selectOrder(filteredOrders[0]);
                      }
                    }}
                    placeholder="Enter order number or phone..."
                    className="h-9 pl-8 pr-7 text-sm"
                  />
                  {orderQuery && (
                    <button
                      type="button"
                      aria-label="Clear search"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setOrderQuery("");
                        setOrderPickerOpen(false);
                      }}
                      className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}

                  {orderPickerOpen && orderQuery.trim().length > 0 && (
                    <div className="absolute inset-x-0 top-full z-30 mt-1.5 overflow-hidden rounded-lg border bg-popover shadow-lg">
                      <ScrollArea
                        className={filteredOrders.length > 4 ? "h-56" : ""}
                      >
                        {filteredOrders.length === 0 ? (
                          <div className="px-3 py-3 text-center text-xs text-muted-foreground">
                            No matching orders found
                          </div>
                        ) : (
                          <div className="divide-y">
                            {filteredOrders.map((o: any) => (
                              <button
                                key={o.id}
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => void selectOrder(o)}
                                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-muted/70"
                              >
                                <div className="min-w-0">
                                  <div className="font-mono font-semibold">
                                    {o.orderNumber}
                                  </div>
                                  <div className="truncate text-[11px] text-muted-foreground">
                                    {o.customerName || "Customer"}
                                    {o.customerPhone
                                      ? ` · ${o.customerPhone}`
                                      : ""}
                                  </div>
                                </div>
                                <span className="shrink-0 text-[11px] text-muted-foreground">
                                  {formatTimestampDate(o.createdAt)}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </ScrollArea>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Qty & Expected Return Days */}
          <div className="space-y-1.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="wrn-qty">Qty</Label>
                <Input
                  id="wrn-qty"
                  type="number"
                  min="1"
                  disabled={isEdit}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wrn-duration-days">
                  Expected Return (days)
                </Label>
                <Input
                  id="wrn-duration-days"
                  type="number"
                  min="0"
                  value={durationDays}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setDurationDays(raw);
                    const safeDays = Math.max(0, Math.round(Number(raw) || 0));
                    setExpectedReturnDate(addDaysYmd(givenDate, safeDays));
                  }}
                  placeholder="e.g. 15"
                />
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Received: {formatDisplayDate(givenDate)} · Expected return:{" "}
              <span className="font-medium text-foreground">
                {formatDisplayDate(expectedReturnDate)}
              </span>
            </p>
          </div>

          {/* Status & Issue */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={handleStatusChange}>
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {WARRANTY_STATUS_META[status]?.label ?? status}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {WARRANTY_STATUS_ORDER.map((st) => (
                    <SelectItem key={st} value={st}>
                      {WARRANTY_STATUS_META[st].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          <div className="space-y-1.5">
            <Label htmlFor="wrn-cost">Service Cost</Label>
            <Input
              id="wrn-cost"
              type="number"
              min="0"
              step="0.01"
              value={serviceCost}
              onChange={(e) => setServiceCost(e.target.value)}
            />
          </div>
          </div>

          {/* Supplier appears only when actually sending to supplier / service center */}
          {(status === "sent_to_supplier" ||
            status === "in_service" ||
            Boolean(supplierId)) && (
            <div className="space-y-1.5">
              <Label>Supplier / Service Center</Label>
              <Select
                value={supplierId || null}
                onValueChange={(val) => setSupplierId(val ? String(val) : "")}
              >
                <SelectTrigger
                  className="w-full"
                  onClear={supplierId ? () => setSupplierId("") : undefined}
                  clearLabel="Clear supplier"
                >
                  <SelectValue placeholder="Select supplier">
                    {supplierId
                      ? (suppliers.find(
                          (s: any) => String(s.id) === supplierId,
                        )?.name ?? "Select supplier")
                      : "Select supplier"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {suppliers.map((s: any) => (
                    <SelectItem key={s.id} value={String(s.id)}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="wrn-issue">Issue / Defect Description</Label>
            <Textarea
              id="wrn-issue"
              rows={2}
              value={issueNote}
              onChange={(e) => setIssueNote(e.target.value)}
              placeholder="Describe the reported problem..."
            />
          </div>

          {isEdit && (
            <div className="space-y-1.5">
              <Label htmlFor="wrn-resolution">Resolution Note</Label>
              <Textarea
                id="wrn-resolution"
                rows={2}
                value={resolutionNote}
                onChange={(e) => setResolutionNote(e.target.value)}
                placeholder="Repair / replacement notes..."
              />
            </div>
          )}
        </div>
      </ScrollArea>

      <div className="flex justify-end gap-2 border-t p-4">
        <Button type="button" variant="outline" onClick={close}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          {isEdit ? "Update Claim" : "Save Claim"}
        </Button>
      </div>
    </form>
  );
}

export const warrantyDrawers: Record<string, AppDrawerConfig<any, any>> = {
  claim: {
    title: "Warranty Claim",
    description: "Look up an order or log a supplier warranty return.",
    size: "lg",
    permission: "manage",
    component: WarrantyClaimDrawerContent,
  },
};
