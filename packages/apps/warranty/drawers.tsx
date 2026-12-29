import { useEffect, useState } from "react";
import {
  Calendar as CalendarIcon,
  Check,
  Loader2,
  Package,
  Search,
  User,
  X,
} from "lucide-react";
import { useSync } from "xansync";
import { extractRelationId } from "xanos";
import type { AppDrawerComponentProps, AppDrawerConfig } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Calendar,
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
import { OrderItemModel, OrderModel } from "@xanos/orders/db";
import { ProductModel } from "@xanos/products/db";
import { SupplierModel } from "@xanos/suppliers/db";
import {
  WarrantyClaimModel,
  type WarrantyDirection,
  type WarrantyStatus,
} from "./db";
import {
  WARRANTY_DURATION_PRESETS,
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

function formatYmdDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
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

function WarrantyDatePicker({
  value,
  onChange,
  placeholder = "Select date",
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = parseYmdDate(value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            className="h-9 w-full justify-between px-3 text-left text-sm font-normal shadow-xs"
          >
            <span
              className={selected ? "text-foreground" : "text-muted-foreground"}
            >
              {selected ? formatDisplayDate(value) : placeholder}
            </span>
            <span className="ml-auto flex shrink-0 items-center gap-1">
              {selected && (
                <span
                  role="button"
                  tabIndex={0}
                  aria-label="Clear date"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    onChange("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.stopPropagation();
                      e.preventDefault();
                      onChange("");
                    }
                  }}
                  className="flex size-4 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-3.5" />
                </span>
              )}
              <CalendarIcon className="size-4 text-muted-foreground" />
            </span>
          </Button>
        }
      />
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          selected={selected}
          defaultMonth={selected}
          onSelect={(d) => {
            onChange(d ? formatYmdDate(d) : "");
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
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
  const [loadingOrderItems, setLoadingOrderItems] = useState(false);

  // Form fields
  const [productId, setProductId] = useState<string>(() => {
    const id = extractRelationId(existing?.product);
    return id ? String(id) : "";
  });
  const [productName, setProductName] = useState<string>(
    String(existing?.productName ?? ""),
  );
  const [productQuery, setProductQuery] = useState("");
  const [productPickerOpen, setProductPickerOpen] = useState(false);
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
  const [givenDate, setGivenDate] = useState<string>(initialGivenDate);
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
        select: { id: true, name: true },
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
      setOrderItems(items ?? []);
    } finally {
      setLoadingOrderItems(false);
    }
  };

  const clearSelectedOrder = () => {
    setSelectedOrder(null);
    setOrderId("");
    setOrderItems([]);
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

  const filteredProducts = products.filter((p: any) => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return true;
    return String(p.name ?? "").toLowerCase().includes(q);
  });

  if (!workspace) return null;

  const applyDuration = (days: number, baseDate = givenDate) => {
    const safeDays = Math.max(0, Math.round(days) || 0);
    setDurationDays(String(safeDays));
    setExpectedReturnDate(addDaysYmd(baseDate, safeDays));
  };

  const handleSelectOrderItem = (item: any) => {
    const pId = extractRelationId(item.product);
    setProductId(pId ? String(pId) : "");
    const title =
      item.variantTitle && item.variantTitle !== "Default"
        ? `${item.productName} · ${item.variantTitle}`
        : String(item.productName ?? "");
    setProductName(title);
    setQuantity(String(Math.max(1, Math.round(Number(item.quantity) || 1))));
  };

  const handleProductSelect = (p: any) => {
    setProductId(String(p.id));
    if (p.name) setProductName(String(p.name));
    setProductQuery("");
    setProductPickerOpen(false);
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
      const safeQty = Math.max(1, Math.round(Number(quantity) || 1));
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
            <div className="relative space-y-1.5">
              <Label>Order Number / Customer Phone</Label>
              {selectedOrder ? (
                <div className="rounded-lg border bg-muted/30 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-semibold">
                          {selectedOrder.orderNumber}
                        </span>
                        <Badge variant="outline" className="text-[10px] capitalize">
                          {String(selectedOrder.status ?? "").replace(/_/g, " ")}
                        </Badge>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <User className="size-3" />
                          {selectedOrder.customerName || "Customer"}
                          {selectedOrder.customerPhone
                            ? ` · ${selectedOrder.customerPhone}`
                            : ""}
                        </span>
                        <span>
                          Ordered: {formatTimestampDate(selectedOrder.createdAt)}
                        </span>
                      </div>
                    </div>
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

                  {/* Items from this order */}
                  <div className="mt-3 space-y-1.5 border-t pt-2.5">
                    <div className="text-[11px] font-medium text-muted-foreground">
                      Select item for warranty:
                    </div>
                    {loadingOrderItems ? (
                      <div className="flex items-center gap-2 py-2 text-xs text-muted-foreground">
                        <Loader2 className="size-3.5 animate-spin" />
                        Loading order items...
                      </div>
                    ) : orderItems.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        No line items found for this order.
                      </p>
                    ) : (
                      <div className="flex flex-col gap-1.5">
                        {orderItems.map((item) => {
                          const itemTitle =
                            item.variantTitle && item.variantTitle !== "Default"
                              ? `${item.productName} · ${item.variantTitle}`
                              : String(item.productName ?? "");
                          const isSelected = productName === itemTitle;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleSelectOrderItem(item)}
                              className={`flex w-full items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-left text-xs transition-colors ${
                                isSelected
                                  ? "border-primary bg-primary/10 text-foreground"
                                  : "border-border bg-card hover:bg-muted/60"
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <Package className="size-3.5 shrink-0 text-muted-foreground" />
                                <div className="min-w-0">
                                  <div className="truncate font-medium">
                                    {itemTitle}
                                  </div>
                                  <div className="font-mono text-[10px] text-muted-foreground">
                                    Qty: {Number(item.quantity ?? 1)}
                                    {item.sku ? ` · ${item.sku}` : ""}
                                  </div>
                                  {Number(item.warrantyDays ?? 0) > 0 && item.warrantyExpiresAt ? (() => {
                                    const expired =
                                      String(item.warrantyExpiresAt) < getTodayYmd();
                                    return (
                                      <div
                                        className={`mt-0.5 text-[10px] font-medium ${
                                          expired
                                            ? "text-rose-600 dark:text-rose-400"
                                            : "text-emerald-600 dark:text-emerald-400"
                                        }`}
                                      >
                                        {expired
                                          ? `Expired (${formatDisplayDate(String(item.warrantyExpiresAt))})`
                                          : `${item.warrantyType && item.warrantyType !== "none" ? `${String(item.warrantyType).charAt(0).toUpperCase()}${String(item.warrantyType).slice(1)} ` : ""}Warranty valid until ${formatDisplayDate(String(item.warrantyExpiresAt))}`}
                                      </div>
                                    );
                                  })() : (
                                    <div className="mt-0.5 text-[10px] text-muted-foreground">
                                      No warranty attached
                                    </div>
                                  )}
                                </div>
                              </div>
                              {isSelected && (
                                <Check className="size-3.5 shrink-0 text-primary" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={orderQuery}
                    onFocus={() => setOrderPickerOpen(true)}
                    onBlur={() =>
                      setTimeout(() => setOrderPickerOpen(false), 150)
                    }
                    onChange={(e) => {
                      setOrderPickerOpen(true);
                      setOrderQuery(e.target.value);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && filteredOrders[0]) {
                        e.preventDefault();
                        void selectOrder(filteredOrders[0]);
                      }
                    }}
                    placeholder="Search by order number, customer name, or phone..."
                    className="h-9 pl-8 pr-7 text-sm"
                  />
                  {orderQuery && (
                    <button
                      type="button"
                      aria-label="Clear search"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setOrderQuery("")}
                      className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}

                  {orderPickerOpen && (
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

            {!selectedOrder && (
              <div className="relative space-y-1.5">
                <Label htmlFor="wrn-product-name">
                  Or search / type Product Name *
                </Label>
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="wrn-product-name"
                    value={
                      productPickerOpen
                        ? productQuery
                        : productName || productQuery
                    }
                    onFocus={() => {
                      setProductPickerOpen(true);
                      setProductQuery("");
                    }}
                    onBlur={() =>
                      setTimeout(() => setProductPickerOpen(false), 150)
                    }
                    onChange={(e) => {
                      setProductPickerOpen(true);
                      setProductQuery(e.target.value);
                      setProductName(e.target.value);
                      setProductId("");
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && filteredProducts[0]) {
                        e.preventDefault();
                        handleProductSelect(filteredProducts[0]);
                      }
                    }}
                    placeholder="Search catalog or type manually..."
                    className="h-9 pl-8 pr-7 text-sm"
                  />
                  {(productId || productName) && (
                    <button
                      type="button"
                      aria-label="Clear product"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setProductId("");
                        setProductName("");
                        setProductQuery("");
                      }}
                      className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}

                  {productPickerOpen && filteredProducts.length > 0 && (
                    <div className="absolute inset-x-0 top-full z-30 mt-1.5 overflow-hidden rounded-lg border bg-popover shadow-lg">
                      <ScrollArea
                        className={filteredProducts.length > 4 ? "h-52" : ""}
                      >
                        <div className="divide-y">
                          {filteredProducts.map((p: any) => (
                            <button
                              key={p.id}
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => handleProductSelect(p)}
                              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-muted/70"
                            >
                              <span className="truncate font-medium">
                                {p.name}
                              </span>
                            </button>
                          ))}
                        </div>
                      </ScrollArea>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Serial & Qty */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="wrn-serial">Serial / IMEI / Tag</Label>
              <Input
                id="wrn-serial"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                placeholder="Optional serial number"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wrn-qty">Qty</Label>
              <Input
                id="wrn-qty"
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </div>
          </div>

          {/* Dates & Return Duration */}
          <div className="space-y-3 rounded-lg border bg-muted/20 p-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Received / Sent Date</Label>
                <WarrantyDatePicker
                  value={givenDate}
                  onChange={(d) => {
                    const nextDate = d || getTodayYmd();
                    setGivenDate(nextDate);
                    applyDuration(Number(durationDays) || 0, nextDate);
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Expected Return Date</Label>
                <WarrantyDatePicker
                  value={expectedReturnDate}
                  onChange={setExpectedReturnDate}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                Quick Return Window (days)
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {WARRANTY_DURATION_PRESETS.map((days) => {
                  const active = Number(durationDays) === days;
                  return (
                    <button
                      key={days}
                      type="button"
                      onClick={() => applyDuration(days)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-card text-muted-foreground hover:bg-muted/60"
                      }`}
                    >
                      {days === 30 ? "1 Month" : `${days}d`}
                    </button>
                  );
                })}
              </div>
            </div>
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
