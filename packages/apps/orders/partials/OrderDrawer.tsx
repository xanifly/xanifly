import { useEffect, useMemo, useRef, useState } from "react";
import { useSync } from "xansync";
import { Drawer } from "xanos";
import { Finance } from "@xanos/finance/ledger";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Loader2,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  User,
  X,
} from "lucide-react";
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
import { CustomerModel } from "@xanos/customers/db";
import type { OrderPaymentMethod, OrderSource, OrderStatus } from "../db";
import {
  createOrder,
  type CreateOrderLineInput,
  type OrderMetaBundle,
} from "../lib/orderData";
import {
  ORDER_STATUS_META,
  formatMoney,
  formatQty,
  getOrderSourceMeta,
  type OrderCatalogItem,
  type OrderCustomerOption,
  type OrderRow,
} from "../lib/orderUtils";

type OrderDrawerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: number;
  branchId: number;
  userId: number;
  currency: string;
  meta: OrderMetaBundle;
  initialCustomer?: OrderCustomerOption | null;
  initialCustomerId?: number | null;
  initialSource?: OrderSource;
  onSaved: (order: OrderRow) => void;
};

const ORDER_SOURCES: OrderSource[] = [
  "online",
  "phone",
  "facebook",
  "instagram",
  "manual",
];

export function OrderDrawer({
  open,
  onOpenChange,
  orgId,
  branchId,
  userId,
  currency,
  meta,
  initialCustomer,
  initialCustomerId,
  initialSource,
  onSaved,
}: OrderDrawerProps) {
  const [step, setStep] = useState<"cart" | "details">("cart");
  const [source, setSource] = useState<OrderSource>("online");
  const [status, setStatus] = useState<OrderStatus>("pending");

  // Customer
  const [selectedCustomer, setSelectedCustomer] =
    useState<OrderCustomerOption | null>(null);
  const [localAddedCustomers, setLocalAddedCustomers] = useState<
    OrderCustomerOption[]
  >([]);
  const [custOpen, setCustOpen] = useState(false);
  const [custQuery, setCustQuery] = useState("");
  const custInputRef = useRef<HTMLInputElement | null>(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [qaName, setQaName] = useState("");
  const [qaPhone, setQaPhone] = useState("");
  const [qaAddress, setQaAddress] = useState("");
  const [qaCity, setQaCity] = useState("");
  const [qaSaving, setQaSaving] = useState(false);

  // Product search & cart
  const [productQuery, setProductQuery] = useState("");
  const productSearchRef = useRef<HTMLInputElement | null>(null);
  const [lines, setLines] = useState<CreateOrderLineInput[]>([]);

  // Totals & discounts
  const [discountType, setDiscountType] = useState<"flat" | "percent">("flat");
  const [discountText, setDiscountText] = useState("");
  const [shippingText, setShippingText] = useState("60");

  // Payment & delivery (backed directly by active Finance accounts)
  const financeAccountsState = useSync(
    () => (open && orgId ? Finance.listActiveAccounts(orgId) : Promise.resolve([])),
    [open, orgId],
  );
  const financeAccounts = financeAccountsState.data ?? [];
  const [selectedFinanceAccountId, setSelectedFinanceAccountId] = useState<string>("");
  const [paidText, setPaidText] = useState("0");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const selectedFinanceAccount = useMemo(
    () =>
      financeAccounts.find((a) => String(a.id) === selectedFinanceAccountId) ??
      financeAccounts.find((a) => a.isDefault) ??
      financeAccounts[0] ??
      null,
    [financeAccounts, selectedFinanceAccountId],
  );

  useEffect(() => {
    if (!selectedFinanceAccountId && selectedFinanceAccount) {
      setSelectedFinanceAccountId(String(selectedFinanceAccount.id));
    }
  }, [selectedFinanceAccountId, selectedFinanceAccount]);

  const paymentMethod: OrderPaymentMethod = selectedFinanceAccount
    ? selectedFinanceAccount.type === "bank"
      ? "bank"
      : selectedFinanceAccount.type === "mfs"
        ? "mobile_banking"
        : "cash"
    : "cod";

  const didPrefillCustomerRef = useRef(false);

  useEffect(() => {
    if (open) {
      didPrefillCustomerRef.current = false;
      if (initialSource) {
        setSource(initialSource);
      }
      if (initialCustomer && initialCustomer.id > 0) {
        setSelectedCustomer(initialCustomer);
        didPrefillCustomerRef.current = true;
      } else if (initialCustomerId && initialCustomerId > 0) {
        const match = meta.customers.find((c) => c.id === initialCustomerId);
        if (match) {
          setSelectedCustomer(match);
          didPrefillCustomerRef.current = true;
        }
      }
      const id = requestAnimationFrame(() => productSearchRef.current?.focus());
      return () => cancelAnimationFrame(id);
    }
  }, [open, initialCustomer, initialCustomerId, initialSource]);

  useEffect(() => {
    if (
      open &&
      !didPrefillCustomerRef.current &&
      !initialCustomer &&
      initialCustomerId &&
      initialCustomerId > 0 &&
      meta.customers.length > 0
    ) {
      const match = meta.customers.find((c) => c.id === initialCustomerId);
      if (match) {
        setSelectedCustomer(match);
        didPrefillCustomerRef.current = true;
      }
    }
  }, [open, initialCustomer, initialCustomerId, meta.customers]);

  useEffect(() => {
    if (custOpen) {
      setCustQuery("");
      const id = requestAnimationFrame(() => custInputRef.current?.focus());
      return () => cancelAnimationFrame(id);
    }
  }, [custOpen]);

  const resetForm = () => {
    setStep("cart");
    setSource("online");
    setStatus("pending");
    setSelectedCustomer(null);
    setCustOpen(false);
    setCustQuery("");
    setProductQuery("");
    setLines([]);
    setDiscountType("flat");
    setDiscountText("");
    setShippingText("60");
    setSelectedFinanceAccountId("");
    setPaidText("0");
    setNote("");
  };

  const allCustomers = useMemo(() => {
    const extra: OrderCustomerOption[] = [
      ...(initialCustomer && initialCustomer.id > 0 ? [initialCustomer] : []),
      ...localAddedCustomers,
    ];
    if (extra.length === 0) return meta.customers;
    const seen = new Set(meta.customers.map((c) => c.id));
    const uniqueExtra: OrderCustomerOption[] = [];
    for (const c of extra) {
      if (!seen.has(c.id)) {
        seen.add(c.id);
        uniqueExtra.push(c);
      }
    }
    return [...uniqueExtra, ...meta.customers];
  }, [meta.customers, localAddedCustomers, initialCustomer]);

  const filteredCustomers = useMemo(() => {
    const q = custQuery.trim().toLowerCase();
    if (!q) return allCustomers;
    return allCustomers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.phone ?? "").toLowerCase().includes(q),
    );
  }, [allCustomers, custQuery]);

  const handleQuickAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = qaName.trim();
    if (!trimmedName) {
      toast.add({ title: "Enter customer name.", type: "error" });
      return;
    }
    setQaSaving(true);
    try {
      const created = await CustomerModel.create({
        data: {
          organization: orgId,
          branch: branchId || null,
          name: trimmedName,
          phone: qaPhone.trim() || null,
          address: qaAddress.trim() || null,
          city: qaCity.trim() || null,
          customerType: "retail",
          status: "active",
          createdBy: userId || null,
        },
      });
      const row = Array.isArray(created) ? created[0] : created;
      const newOpt: OrderCustomerOption = {
        id: Number(row?.id ?? 0),
        name: trimmedName,
        phone: qaPhone.trim() || null,
        address: qaAddress.trim() || null,
        city: qaCity.trim() || null,
        customerType: "retail",
        dueBalance: 0,
        creditLimit: 0,
      };
      if (newOpt.id) {
        setLocalAddedCustomers((prev) => [newOpt, ...prev]);
        setSelectedCustomer(newOpt);
      }
      setQaName("");
      setQaPhone("");
      setQaAddress("");
      setQaCity("");
      setQuickAddOpen(false);
      setCustOpen(false);
      toast.add({ title: `Customer "${trimmedName}" added`, type: "success" });
    } catch (err: any) {
      toast.add({
        title: err?.message || "Failed to add customer",
        type: "error",
      });
    } finally {
      setQaSaving(false);
    }
  };

  const filteredCatalog = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return [];
    return meta.items
      .filter(
        (it) =>
          it.productName.toLowerCase().includes(q) ||
          it.variantTitle.toLowerCase().includes(q) ||
          (it.sku ?? "").toLowerCase().includes(q) ||
          (it.barcode ?? "").toLowerCase().includes(q),
      )
      .slice(0, 12);
  }, [meta.items, productQuery]);

  const totals = useMemo(() => {
    let subtotal = 0;
    let rawTax = 0;
    let itemCount = 0;
    for (const l of lines) {
      const sub = l.unitPrice * l.quantity;
      subtotal += sub;
      if (l.item.taxRate > 0) {
        rawTax += (sub * l.item.taxRate) / 100;
      }
      itemCount += l.quantity;
    }
    const parsedDisc = Number(discountText || "0");
    const safeDisc = Number.isFinite(parsedDisc) ? Math.max(0, parsedDisc) : 0;
    const discountAmount =
      safeDisc > 0
        ? discountType === "percent"
          ? Math.min(subtotal, (subtotal * Math.min(100, safeDisc)) / 100)
          : Math.min(subtotal, safeDisc)
        : 0;
    const parsedShip = Number(shippingText || "0");
    const shippingFee = Number.isFinite(parsedShip) ? Math.max(0, parsedShip) : 0;
    const taxRatio =
      subtotal > 0 ? Math.max(0, (subtotal - discountAmount) / subtotal) : 1;
    const taxAmount = Number((rawTax * taxRatio).toFixed(2));
    const grandTotal = Number(
      Math.max(0, subtotal - discountAmount + shippingFee + taxAmount).toFixed(2),
    );

    return {
      subtotal: Number(subtotal.toFixed(2)),
      discountAmount: Number(discountAmount.toFixed(2)),
      shippingFee: Number(shippingFee.toFixed(2)),
      taxAmount,
      grandTotal,
      itemCount: Number(itemCount.toFixed(3)),
    };
  }, [lines, discountText, discountType, shippingText]);

  const paidNum = Math.max(0, Number(paidText || "0") || 0);
  const dueNum = Math.max(0, Number((totals.grandTotal - paidNum).toFixed(2)));

  const pickCustomer = (c: OrderCustomerOption | null) => {
    setSelectedCustomer(c);
    setCustOpen(false);
    setCustQuery("");
  };

  const addProduct = (item: OrderCatalogItem) => {
    setLines((prev) => {
      const idx = prev.findIndex((l) => l.item.variantId === item.variantId);
      const existing = idx >= 0 ? prev[idx] : undefined;
      if (existing) {
        const next = [...prev];
        next[idx] = { ...existing, quantity: existing.quantity + 1 };
        return next;
      }
      return [...prev, { item, quantity: 1, unitPrice: item.sellingPrice }];
    });
    setProductQuery("");
    productSearchRef.current?.focus();
  };

  const updateCartQty = (variantId: number, qty: number) => {
    if (!Number.isFinite(qty) || qty <= 0) {
      setLines((prev) => prev.filter((l) => l.item.variantId !== variantId));
      return;
    }
    setLines((prev) =>
      prev.map((l) =>
        l.item.variantId === variantId ? { ...l, quantity: qty } : l,
      ),
    );
  };

  const removeLine = (variantId: number) => {
    setLines((prev) => prev.filter((l) => l.item.variantId !== variantId));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lines.length === 0) {
      toast.add({
        title: "Add at least one product to the order.",
        type: "error",
      });
      setStep("cart");
      return;
    }
    setSaving(true);
    try {
      const created = await createOrder({
        orgId,
        branchId,
        userId,
        customerId: selectedCustomer?.id ?? null,
        customerName: selectedCustomer?.name || "Walk-in Customer",
        customerPhone: selectedCustomer?.phone ?? undefined,
        source,
        status,
        paymentMethod,
        financeAccountId: selectedFinanceAccount?.id ?? null,
        paidAmount: paidNum,
        discountAmount: totals.discountAmount,
        shippingFee: totals.shippingFee,
        note,
        lines,
      });
      toast.add({
        title: `Order ${created.orderNumber} created`,
        type: "success",
      });
      onSaved(created);
      resetForm();
      onOpenChange(false);
    } catch (err: any) {
      toast.add({
        title: err?.message || "Failed to create order",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
    <div className="flex h-full min-h-0 flex-1 flex-col">
        {step === "cart" ? (
          <div className="flex h-full min-h-0 flex-col">
            {/* Top header: Title left, Close button right */}
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h2 className="text-base font-semibold tracking-tight">
                New Order
              </h2>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="bg-secondary"
                onClick={() => {
                  resetForm();
                  onOpenChange(false);
                }}
              >
                <X className="size-4" />
                <span className="sr-only">Close</span>
              </Button>
            </div>

            {/* Customer picker */}
            <div className="flex flex-col gap-2 border-b px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <User className="size-3.5" />
                  Customer
                </span>
                {lines.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setLines([])}
                    className="text-xs text-muted-foreground transition-colors hover:text-destructive"
                  >
                    Clear cart
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5">
              <Popover open={custOpen} onOpenChange={setCustOpen}>
                <PopoverTrigger className="flex h-9 min-w-0 flex-1 items-center justify-between gap-2 rounded-lg border border-input bg-transparent px-3 text-left text-sm transition-colors hover:bg-muted/40 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50">
                  <span className="flex min-w-0 flex-1 items-center gap-2">
                    <User className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="truncate">
                      {selectedCustomer
                        ? selectedCustomer.name
                        : "Walk-in / Guest Customer"}
                    </span>
                    {selectedCustomer &&
                      selectedCustomer.customerType !== "retail" && (
                        <Badge
                          variant="outline"
                          className="shrink-0 px-1.5 py-0 text-[10px] uppercase"
                        >
                          {selectedCustomer.customerType}
                        </Badge>
                      )}
                  </span>
                  <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
                </PopoverTrigger>
                <PopoverContent align="start" className="w-80 gap-0 p-0">
                  <div className="border-b p-2">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        ref={custInputRef}
                        value={custQuery}
                        onChange={(e) => setCustQuery(e.target.value)}
                        placeholder="Search name or phone..."
                        className="h-8 pl-8 pr-7 text-xs"
                      />
                    </div>
                  </div>
                  <ScrollArea className="h-64">
                    <div className="p-1">
                      <button
                        type="button"
                        onClick={() => pickCustomer(null)}
                        className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-sm hover:bg-muted"
                      >
                        <span className="text-muted-foreground">
                          Walk-in / Guest Customer
                        </span>
                        {!selectedCustomer && <Check className="size-3.5" />}
                      </button>
                      {filteredCustomers.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => pickCustomer(c)}
                          className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-sm hover:bg-muted"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-medium">{c.name}</div>
                            {c.phone && (
                              <div className="font-mono text-[11px] text-muted-foreground">
                                {c.phone}
                              </div>
                            )}
                          </div>
                          {selectedCustomer?.id === c.id && (
                            <Check className="size-3.5 shrink-0" />
                          )}
                        </button>
                      ))}
                    </div>
                  </ScrollArea>
                </PopoverContent>
              </Popover>
              <Button
                type="button"
                variant="outline"
                size="icon"
                title="Quick add customer"
                className="size-9 shrink-0"
                onClick={() => setQuickAddOpen(true)}
              >
                <Plus className="size-4" />
              </Button>
              </div>
            </div>

            {/* Product Search Input (below customer) */}
            <div className="relative z-20 border-b px-4 py-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  ref={productSearchRef}
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && filteredCatalog[0]) {
                      e.preventDefault();
                      addProduct(filteredCatalog[0]);
                    }
                  }}
                  placeholder="Search product, SKU, or barcode..."
                  className="h-9 pl-8 pr-7 text-sm"
                />
                {productQuery && (
                  <button
                    type="button"
                    onClick={() => setProductQuery("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3.5" />
                  </button>
                )}

                {filteredCatalog.length > 0 && (
                  <div className="absolute inset-x-0 top-full z-30 mt-1.5 overflow-hidden rounded-lg border bg-popover shadow-lg">
                    <ScrollArea
                      className={filteredCatalog.length > 4 ? "h-60" : ""}
                    >
                      <div className="divide-y">
                        {filteredCatalog.map((it) => (
                          <button
                            key={it.variantId}
                            type="button"
                            onClick={() => addProduct(it)}
                            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-muted/70"
                          >
                            <div className="min-w-0">
                              <div className="truncate font-medium">
                                {it.productName}
                                {it.hasVariants ? ` · ${it.variantTitle}` : ""}
                              </div>
                              <div className="font-mono text-[11px] text-muted-foreground">
                                {it.sku || "No SKU"} ·{" "}
                                {formatQty(it.availableStock)} {it.unitShortName}
                              </div>
                            </div>
                            <span className="shrink-0 font-mono text-xs font-semibold">
                              {formatMoney(it.sellingPrice, currency)}
                            </span>
                          </button>
                        ))}
                      </div>
                    </ScrollArea>
                  </div>
                )}
              </div>
            </div>

            {/* Cart items list (matching POS right sidebar) */}
            <ScrollArea className="min-h-0 flex-1">
              {lines.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center text-muted-foreground">
                  <ShoppingCart className="size-8 opacity-40" />
                  <p className="text-sm font-medium text-foreground">
                    Cart is empty
                  </p>
                  <p className="text-xs">
                    Search a product above to start building the order.
                  </p>
                </div>
              ) : (
                <div className="divide-y px-4">
                  {lines.map((line) => (
                    <div
                      key={line.item.variantId}
                      className="flex items-start justify-between gap-2.5 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">
                          {line.item.productName}
                        </div>
                        <div className="font-mono text-[11px] text-muted-foreground">
                          {line.item.hasVariants
                            ? `${line.item.variantTitle} · `
                            : ""}
                          {formatMoney(line.unitPrice, currency)}
                        </div>
                        <div className="mt-1.5 flex items-center gap-1">
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="outline"
                            onClick={() =>
                              updateCartQty(
                                line.item.variantId,
                                line.quantity - 1,
                              )
                            }
                          >
                            <Minus className="size-3" />
                          </Button>
                          <Input
                            type="number"
                            step="1"
                            min="0"
                            value={line.quantity}
                            onChange={(e) =>
                              updateCartQty(
                                line.item.variantId,
                                Number(e.target.value),
                              )
                            }
                            className="h-6 w-14 px-1.5 text-center font-mono text-xs"
                          />
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="outline"
                            onClick={() =>
                              updateCartQty(
                                line.item.variantId,
                                line.quantity + 1,
                              )
                            }
                          >
                            <Plus className="size-3" />
                          </Button>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <span className="font-mono text-sm font-semibold">
                          {formatMoney(
                            line.unitPrice * line.quantity,
                            currency,
                          )}
                        </span>
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => removeLine(line.item.variantId)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>

            {/* Summary & Continue Action (matching POS right sidebar) */}
            <div className="flex flex-col gap-3 border-t bg-card px-4 py-3.5">
              <div className="flex flex-col gap-1.5 text-xs">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal ({totals.itemCount})</span>
                  <span className="font-mono">
                    {formatMoney(totals.subtotal, currency)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Discount</span>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="xs"
                      variant={discountType === "flat" ? "secondary" : "ghost"}
                      className="h-6 px-2 text-[11px]"
                      onClick={() => setDiscountType("flat")}
                    >
                      {currency}
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant={
                        discountType === "percent" ? "secondary" : "ghost"
                      }
                      className="h-6 px-2 text-[11px]"
                      onClick={() => setDiscountType("percent")}
                    >
                      %
                    </Button>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0"
                      value={discountText}
                      onChange={(e) => setDiscountText(e.target.value)}
                      className="h-6 w-20 px-2 text-right font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Shipping</span>
                  <Input
                    type="number"
                    step="1"
                    min="0"
                    placeholder="0"
                    value={shippingText}
                    onChange={(e) => setShippingText(e.target.value)}
                    className="h-6 w-20 px-2 text-right font-mono text-xs"
                  />
                </div>

                {totals.taxAmount > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Tax / VAT</span>
                    <span className="font-mono">
                      +{formatMoney(totals.taxAmount, currency)}
                    </span>
                  </div>
                )}

                <div className="flex justify-between border-t pt-2 text-base font-semibold">
                  <span>Total</span>
                  <span className="font-mono">
                    {formatMoney(totals.grandTotal, currency)}
                  </span>
                </div>
              </div>

              <Button
                type="button"
                className="h-10 w-full gap-1.5"
                disabled={lines.length === 0}
                onClick={() => setStep("details")}
              >
                Continue to Order Details
                <ArrowRight className="size-4" />
              </Button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="flex h-full min-h-0 flex-col"
          >
            {/* Step 2 Header (matching CheckoutPanel) */}
            <div className="flex items-center justify-between border-b px-4 py-3">
              <button
                type="button"
                onClick={() => setStep("cart")}
                className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <ArrowLeft className="size-4" />
                Back to cart
              </button>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold">
                  {formatMoney(totals.grandTotal, currency)}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="bg-secondary"
                  onClick={() => {
                    resetForm();
                    onOpenChange(false);
                  }}
                >
                  <X className="size-4" />
                  <span className="sr-only">Close</span>
                </Button>
              </div>
            </div>

            <ScrollArea className="min-h-0 flex-1 px-4">
              <div className="space-y-5 py-4">
                {/* Source & Status */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">
                      Source
                    </Label>
                    <Select
                      value={source}
                      onValueChange={(v) => v && setSource(v as OrderSource)}
                    >
                      <SelectTrigger className="h-9 w-full">
                        <SelectValue>
                          {getOrderSourceMeta(source).label}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {ORDER_SOURCES.map((s) => (
                          <SelectItem key={s} value={s}>
                            {getOrderSourceMeta(s).label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">
                      Status
                    </Label>
                    <Select
                      value={status}
                      onValueChange={(v) => v && setStatus(v as OrderStatus)}
                    >
                      <SelectTrigger className="h-9 w-full">
                        <SelectValue>
                          {ORDER_STATUS_META[status].label}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="no_response">No Response</SelectItem>
                        <SelectItem value="on_hold">On Hold</SelectItem>
                        <SelectItem value="confirmed">Confirmed</SelectItem>
                        <SelectItem value="processing">Processing</SelectItem>
                        <SelectItem value="shipped">Shipped</SelectItem>
                        <SelectItem value="delivered">Delivered</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Payment */}
                <div className="space-y-2.5 border-t pt-4">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-muted-foreground">
                      Payment
                    </Label>
                    <div className="flex gap-1">
                      <Button
                        type="button"
                        size="xs"
                        variant={paidNum === 0 ? "secondary" : "ghost"}
                        onClick={() => {
                          setPaidText("0");
                        }}
                      >
                        COD
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        variant={
                          totals.grandTotal > 0 &&
                          paidNum >= totals.grandTotal - 0.01
                            ? "secondary"
                            : "ghost"
                        }
                        onClick={() => setPaidText(String(totals.grandTotal))}
                      >
                        Full Paid
                      </Button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <Select
                        value={
                          selectedFinanceAccount
                            ? String(selectedFinanceAccount.id)
                            : ""
                        }
                        onValueChange={(v) =>
                          v && setSelectedFinanceAccountId(v)
                        }
                        disabled={financeAccounts.length === 0}
                      >
                        <SelectTrigger className="h-9 w-full min-w-0">
                          <SelectValue>
                            {selectedFinanceAccount
                              ? selectedFinanceAccount.name
                              : "No Finance Account"}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {financeAccounts.map((acc) => (
                            <SelectItem key={acc.id} value={String(acc.id)}>
                              {acc.name}
                              {acc.isDefault ? " (Default)" : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-9 w-9 shrink-0"
                        title="Create new account"
                        aria-label="Create new account"
                        onClick={() =>
                          Drawer.open(
                            "finance:account",
                            { account: null },
                            {
                              title: "New Payment Account",
                              onSuccess: async (saved?: any) => {
                                await financeAccountsState.reload();
                                if (saved?.id) {
                                  setSelectedFinanceAccountId(String(saved.id));
                                }
                              },
                            },
                          )
                        }
                      >
                        <Plus className="size-4" />
                      </Button>
                    </div>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={paidText}
                      onChange={(e) => setPaidText(e.target.value)}
                      placeholder="Paid amount"
                      className="h-9 font-mono"
                    />
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Due Balance</span>
                    <span
                      className={`font-mono font-medium ${
                        dueNum > 0.01
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      {dueNum > 0.01
                        ? formatMoney(dueNum, currency)
                        : "Paid in full"}
                    </span>
                  </div>
                </div>

                {/* Note */}
                <div className="space-y-2 border-t pt-4">
                  <Label className="text-xs text-muted-foreground">
                    Order Note
                  </Label>
                  <Textarea
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Order note (optional)"
                  />
                </div>
              </div>
            </ScrollArea>

            <div className="border-t bg-card px-4 py-3.5">
              <Button type="submit" className="h-10 w-full" disabled={saving}>
                {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
                Create Order · {formatMoney(totals.grandTotal, currency)}
              </Button>
            </div>
          </form>
        )}
    </div>

    <Dialog open={quickAddOpen} onOpenChange={setQuickAddOpen}>
      <DialogContent className="sm:max-w-md shadow-none">
        <DialogHeader>
          <DialogTitle>Quick Add Customer</DialogTitle>
          <DialogDescription>
            Create a customer and select them for this order.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleQuickAddCustomer} className="space-y-3">
          <div className="space-y-1">
            <Label className="text-xs">Name *</Label>
            <Input
              value={qaName}
              onChange={(e) => setQaName(e.target.value)}
              placeholder="Customer name"
              autoFocus
              className="h-9"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Phone</Label>
            <Input
              value={qaPhone}
              onChange={(e) => setQaPhone(e.target.value)}
              placeholder="017..."
              className="h-9"
            />
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-2 space-y-1">
              <Label className="text-xs">Address</Label>
              <Input
                value={qaAddress}
                onChange={(e) => setQaAddress(e.target.value)}
                placeholder="House, road, area"
                className="h-9"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">City</Label>
              <Input
                value={qaCity}
                onChange={(e) => setQaCity(e.target.value)}
                placeholder="Dhaka"
                className="h-9"
              />
            </div>
          </div>
          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setQuickAddOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={qaSaving}>
              {qaSaving && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
              Save & Select
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </>
  );
}
