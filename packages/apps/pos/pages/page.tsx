import { useEffect, useMemo, useRef, useState } from "react";
import {
  Banknote,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Minus,
  Package,
  Plus,
  ScanBarcode,
  ShoppingCart,
  Smartphone,
  Trash2,
  User,
  Wallet,
  X,
} from "lucide-react";
import { useSync } from "xansync";
import { Auth } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Input,
  ScrollArea,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  Skeleton,
  toast,
} from "xanos/ui";
import type {
  PosDiscountType,
  PosPaymentEntry,
  PosPaymentMethod,
} from "../db";
import {
  completePosSale,
  EMPTY_POS_CATALOG,
  fetchPosCatalog,
} from "../lib/posData";
import {
  formatMoney,
  formatQty,
  matchesCatalogSearch,
  type PosCartLine,
  type PosCatalogItem,
  type PosSaleItemRow,
  type PosSaleRow,
} from "../lib/posUtils";
import { useDebouncedValue } from "../lib/useDebouncedValue";
import { CheckoutPanel } from "../partials/CheckoutPanel";
import { CustomerPicker } from "../partials/CustomerPicker";
import { ReceiptDialog } from "../partials/ReceiptDialog";
import { ShiftDialog } from "../partials/ShiftDialog";
import { posPermission } from "../permission";

export default function PosRegisterPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? 0;

  const canSell = posPermission.has("create");
  const canDiscount = posPermission.has("discount");
  const canManageShifts = posPermission.has("shifts");

  const searchRef = useRef<HTMLInputElement | null>(null);
  const categoryScrollRef = useRef<HTMLDivElement | null>(null);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 120);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [inStockOnly, setInStockOnly] = useState(false);

  const [cart, setCart] = useState<PosCartLine[]>([]);
  const [customerId, setCustomerId] = useState<string>("walk_in");
  const [discountType, setDiscountType] = useState<PosDiscountType>("flat");
  const [discountText, setDiscountText] = useState("");
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const [cartStep, setCartStep] = useState<"cart" | "payment">("cart");
  const [checkoutMethod, setCheckoutMethod] =
    useState<PosPaymentMethod>("cash");
  const [checkingOut, setCheckingOut] = useState(false);

  const [shiftDialogOpen, setShiftDialogOpen] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [lastSale, setLastSale] = useState<PosSaleRow | null>(null);
  const [lastSaleItems, setLastSaleItems] = useState<PosSaleItemRow[]>([]);

  const {
    data: catalogRaw,
    isLoading,
    reload: reloadCatalog,
  } = useSync(() => fetchPosCatalog(orgId, branchId), [orgId, branchId]);

  const catalog = catalogRaw ?? EMPTY_POS_CATALOG;
  const currency = workspace?.org.currency ?? "USD";

  const selectedCustomer = useMemo(() => {
    if (customerId === "walk_in") return null;
    return catalog.customers.find((c) => String(c.id) === customerId) ?? null;
  }, [catalog.customers, customerId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const categoryCounts = useMemo(() => {
    const map = new Map<number, number>();
    for (const it of catalog.items) {
      if (it.categoryId) {
        map.set(it.categoryId, (map.get(it.categoryId) ?? 0) + 1);
      }
    }
    return map;
  }, [catalog.items]);

  const filteredItems = useMemo(() => {
    return catalog.items.filter((it) => {
      if (inStockOnly && it.trackInventory && it.availableStock <= 0) {
        return false;
      }
      if (
        categoryFilter !== "all" &&
        String(it.categoryId ?? "") !== categoryFilter
      ) {
        return false;
      }
      if (!debouncedSearch.trim()) return true;
      return matchesCatalogSearch(it, debouncedSearch);
    });
  }, [catalog.items, categoryFilter, inStockOnly, debouncedSearch]);

  const addToCart = (item: PosCatalogItem) => {
    if (!canSell) return;
    if (item.trackInventory && item.availableStock <= 0) {
      toast.add({
        title: `${item.productName} is out of stock in this branch.`,
        type: "error",
      });
      return;
    }

    setCart((prev) => {
      const key = String(item.variantId);
      const existing = prev.find((l) => l.key === key);
      if (existing) {
        const nextQty = Number((existing.quantity + 1).toFixed(3));
        if (item.trackInventory && nextQty > item.availableStock) {
          toast.add({
            title: `Only ${item.availableStock} ${item.unitShortName} available.`,
            type: "error",
          });
          return prev;
        }
        return prev.map((l) =>
          l.key === key ? { ...l, quantity: nextQty } : l,
        );
      }
      return [...prev, { key, item, quantity: 1 }];
    });
  };

  const updateCartQty = (key: string, nextQty: number) => {
    if (!Number.isFinite(nextQty) || nextQty <= 0) {
      setCart((prev) => prev.filter((l) => l.key !== key));
      return;
    }
    setCart((prev) =>
      prev.map((l) => {
        if (l.key !== key) return l;
        const clamped = l.item.trackInventory
          ? Math.min(nextQty, l.item.availableStock)
          : nextQty;
        return { ...l, quantity: Number(clamped.toFixed(3)) };
      }),
    );
  };

  const removeLine = (key: string) => {
    setCart((prev) => prev.filter((l) => l.key !== key));
  };

  const clearCart = () => {
    setCart([]);
    setDiscountText("");
    setCustomerId("walk_in");
    setCartStep("cart");
  };

  const handleScanEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const needle = search.trim().toLowerCase();
    if (!needle) return;

    const exact = catalog.items.find(
      (it) =>
        (it.barcode ?? "").toLowerCase() === needle ||
        (it.sku ?? "").toLowerCase() === needle,
    );
    const match = exact ?? (filteredItems.length === 1 ? filteredItems[0] : null);
    if (match) {
      addToCart(match);
      setSearch("");
      toast.add({
        title: `Added ${match.productName}${match.hasVariants ? ` · ${match.variantTitle}` : ""}`,
        type: "success",
      });
    } else {
      toast.add({
        title: `No exact barcode/SKU match for "${search.trim()}"`,
        type: "info",
      });
    }
  };

  // Totals calculation
  const totals = useMemo(() => {
    let subtotal = 0;
    let rawTax = 0;
    let itemCount = 0;

    for (const line of cart) {
      const lineSub = line.item.sellingPrice * line.quantity;
      subtotal += lineSub;
      if (line.item.taxRate > 0) {
        rawTax += lineSub * (line.item.taxRate / 100);
      }
      itemCount += line.quantity;
    }

    const parsedDisc = Number(discountText || "0");
    const safeDisc = Number.isFinite(parsedDisc) ? Math.max(0, parsedDisc) : 0;
    const discountAmount =
      canDiscount && safeDisc > 0
        ? discountType === "percent"
          ? Math.min(subtotal, (subtotal * Math.min(100, safeDisc)) / 100)
          : Math.min(subtotal, safeDisc)
        : 0;

    const taxRatio = subtotal > 0 ? Math.max(0, (subtotal - discountAmount) / subtotal) : 1;
    const taxAmount = Number((rawTax * taxRatio).toFixed(2));
    const grandTotal = Number(
      Math.max(0, subtotal - discountAmount + taxAmount).toFixed(2),
    );

    return {
      subtotal: Number(subtotal.toFixed(2)),
      discountAmount: Number(discountAmount.toFixed(2)),
      discountValue: safeDisc,
      taxAmount,
      grandTotal,
      itemCount: Number(itemCount.toFixed(3)),
    };
  }, [cart, discountText, discountType, canDiscount]);

  const openCheckout = (method: PosPaymentMethod) => {
    if (cart.length === 0) return;
    setCheckoutMethod(method);
    setCartStep("payment");
  };

  const handleConfirmSale = async (payload: {
    paymentMethod: PosPaymentMethod;
    payments: PosPaymentEntry[];
    paidAmount: number;
    dueAmount: number;
    changeAmount: number;
    note: string;
  }) => {
    setCheckingOut(true);
    try {
      const res = await completePosSale({
        orgId,
        branchId,
        shiftId: catalog.activeShift?.id ?? null,
        userId: user.id,
        customer: selectedCustomer,
        cart,
        subtotal: totals.subtotal,
        discountType,
        discountValue: totals.discountValue,
        discountAmount: totals.discountAmount,
        taxAmount: totals.taxAmount,
        grandTotal: totals.grandTotal,
        paidAmount: payload.paidAmount,
        dueAmount: payload.dueAmount,
        changeAmount: payload.changeAmount,
        paymentMethod: payload.paymentMethod,
        payments: payload.payments,
        note: payload.note,
      });

      setLastSale(res.sale);
      setLastSaleItems(res.items);
      setMobileCartOpen(false);
      setReceiptOpen(true);
      clearCart();
      void reloadCatalog();
      setTimeout(() => searchRef.current?.focus(), 100);
    } finally {
      setCheckingOut(false);
    }
  };

  if (!workspace) return null;
  const { org, branch } = workspace;

  const renderCartContent = () =>
    cartStep === "payment" && cart.length > 0 ? (
      <CheckoutPanel
        currency={currency}
        grandTotal={totals.grandTotal}
        itemCount={totals.itemCount}
        customer={selectedCustomer}
        busy={checkingOut}
        initialMethod={checkoutMethod}
        onBack={() => setCartStep("cart")}
        onConfirm={handleConfirmSale}
      />
    ) : (
      <div className="flex h-full min-h-0 flex-col">
      {/* Customer picker */}
      <div className="flex flex-col gap-2 border-b px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <User className="size-3.5" />
            Customer
          </span>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={clearCart}
              className="text-xs text-muted-foreground transition-colors hover:text-destructive"
            >
              Clear cart
            </button>
          )}
        </div>
        <CustomerPicker
          customers={catalog.customers}
          value={customerId}
          currency={currency}
          orgId={orgId}
          branchId={branchId}
          userId={user.id}
          onChange={setCustomerId}
          onCustomerCreated={() => {
            void reloadCatalog();
          }}
        />
      </div>

      {/* Cart items list */}
      <ScrollArea className="min-h-0 flex-1">
        {cart.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center text-muted-foreground">
            <ShoppingCart className="size-8 opacity-40" />
            <p className="text-sm font-medium text-foreground">Cart is empty</p>
            <p className="text-xs">
              Click any product card or scan a barcode to start a sale.
            </p>
          </div>
        ) : (
          <div className="divide-y px-4">
            {cart.map((line) => (
              <div
                key={line.key}
                className="flex items-start justify-between gap-2.5 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">
                    {line.item.productName}
                  </div>
                  <div className="font-mono text-[11px] text-muted-foreground">
                    {line.item.hasVariants ? `${line.item.variantTitle} · ` : ""}
                    {formatMoney(line.item.sellingPrice, currency)}
                  </div>
                  <div className="mt-1.5 flex items-center gap-1">
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="outline"
                      onClick={() => updateCartQty(line.key, line.quantity - 1)}
                    >
                      <Minus className="size-3" />
                    </Button>
                    <Input
                      type="number"
                      step={line.item.allowDecimal ? "0.001" : "1"}
                      min="0"
                      value={line.quantity}
                      onChange={(e) =>
                        updateCartQty(line.key, Number(e.target.value))
                      }
                      className="h-6 w-14 px-1.5 text-center font-mono text-xs"
                    />
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="outline"
                      onClick={() => updateCartQty(line.key, line.quantity + 1)}
                    >
                      <Plus className="size-3" />
                    </Button>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <span className="font-mono text-sm font-semibold">
                    {formatMoney(
                      line.item.sellingPrice * line.quantity,
                      currency,
                    )}
                  </span>
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() => removeLine(line.key)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>

      {/* Summary & Payment Actions */}
      <div className="flex flex-col gap-3 border-t bg-card px-4 py-3.5">
        <div className="flex flex-col gap-1.5 text-xs">
          <div className="flex justify-between text-muted-foreground">
            <span>Subtotal ({totals.itemCount})</span>
            <span className="font-mono">
              {formatMoney(totals.subtotal, currency)}
            </span>
          </div>

          {canDiscount && (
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
                  variant={discountType === "percent" ? "secondary" : "ghost"}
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
          )}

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

        {/* Quick Payment Row */}
        <div className="grid grid-cols-4 gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={cart.length === 0 || !canSell}
            onClick={() => openCheckout("cash")}
            className="h-8 gap-1 px-1.5 text-[11px]"
          >
            <Banknote className="size-3" />
            Cash
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={cart.length === 0 || !canSell}
            onClick={() => openCheckout("card")}
            className="h-8 gap-1 px-1.5 text-[11px]"
          >
            <CreditCard className="size-3" />
            Card
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={cart.length === 0 || !canSell}
            onClick={() => openCheckout("mobile_banking")}
            className="h-8 gap-1 px-1.5 text-[11px]"
          >
            <Smartphone className="size-3" />
            MFS
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={cart.length === 0 || !canSell}
            onClick={() => openCheckout("due")}
            className="h-8 gap-1 px-1.5 text-[11px]"
          >
            <Wallet className="size-3" />
            Due
          </Button>
        </div>

        <Button
          type="button"
          className="w-full"
          disabled={cart.length === 0 || !canSell}
          onClick={() => openCheckout("cash")}
        >
          Pay {formatMoney(totals.grandTotal, currency)}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 overflow-hidden">
      {/* Left: Fixed Top Bar (Search + Category Pills) & Scrollable Product Grid */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <div className="flex shrink-0 flex-col gap-3 border-b bg-background px-4 pt-3.5 pb-3 md:px-5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <ScanBarcode className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                ref={searchRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleScanEnter}
                placeholder="Scan barcode or search name, SKU..."
                className="h-10 rounded-lg bg-card pr-14 pl-9 text-sm"
                autoFocus
              />
              {search ? (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearch("");
                    searchRef.current?.focus();
                  }}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              ) : (
                <kbd className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 rounded border bg-muted/60 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline-block">
                  /
                </kbd>
              )}
            </div>

            <Button
              type="button"
              size="sm"
              variant={inStockOnly ? "secondary" : "outline"}
              className="h-10 shrink-0 px-3 text-xs"
              onClick={() => setInStockOnly((v) => !v)}
            >
              <span
                className={`size-1.5 rounded-full ${
                  inStockOnly ? "bg-emerald-500" : "bg-muted-foreground/50"
                }`}
              />
              In Stock
            </Button>

            {canManageShifts && (
              <Button
                type="button"
                size="sm"
                variant={catalog.activeShift ? "outline" : "default"}
                className="h-10 shrink-0 gap-1.5 px-3 text-xs"
                title={
                  catalog.activeShift
                    ? "Manage active register shift"
                    : "Open register shift"
                }
                onClick={() => setShiftDialogOpen(true)}
              >
                {catalog.activeShift ? (
                  <span className="size-1.5 rounded-full bg-emerald-500" />
                ) : (
                  <Clock className="size-3.5" />
                )}
                <span className="hidden font-mono sm:inline">
                  {catalog.activeShift
                    ? formatMoney(catalog.activeShift.expectedCash, currency)
                    : "Open Shift"}
                </span>
              </Button>
            )}
          </div>

          {/* One-Click Horizontal Category Pills with Arrow Buttons & Wheel Scroll */}
          {catalog.categories.length > 0 && (
            <div className="flex w-full min-w-0 items-center gap-1.5">
              <button
                type="button"
                aria-label="Scroll categories left"
                onClick={() =>
                  categoryScrollRef.current?.scrollBy({
                    left: -220,
                    behavior: "smooth",
                  })
                }
                className="hidden size-7 shrink-0 items-center justify-center rounded-full border bg-card text-muted-foreground transition-colors hover:text-foreground sm:inline-flex"
              >
                <ChevronLeft className="size-3.5" />
              </button>

              <div
                ref={categoryScrollRef}
                onWheel={(e) => {
                  if (e.deltaY !== 0 && Math.abs(e.deltaX) < Math.abs(e.deltaY)) {
                    e.currentTarget.scrollLeft += e.deltaY;
                  }
                }}
                className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto scroll-smooth py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
              <button
                type="button"
                onClick={() => setCategoryFilter("all")}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                  categoryFilter === "all"
                    ? "bg-foreground text-background"
                    : "bg-card text-muted-foreground ring-1 ring-border hover:text-foreground"
                }`}
              >
                All
                <span
                  className={`font-mono text-[10px] ${
                    categoryFilter === "all"
                      ? "opacity-75"
                      : "text-muted-foreground/75"
                  }`}
                >
                  {catalog.items.length}
                </span>
              </button>
              {catalog.categories.map((c) => {
                const active = categoryFilter === String(c.id);
                const count = categoryCounts.get(c.id) ?? 0;
                if (count === 0) return null;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategoryFilter(String(c.id))}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? "bg-foreground text-background"
                        : "bg-card text-muted-foreground ring-1 ring-border hover:text-foreground"
                    }`}
                  >
                    {c.name}
                    <span
                      className={`font-mono text-[10px] ${
                        active ? "opacity-75" : "text-muted-foreground/75"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
              </div>

              <button
                type="button"
                aria-label="Scroll categories right"
                onClick={() =>
                  categoryScrollRef.current?.scrollBy({
                    left: 220,
                    behavior: "smooth",
                  })
                }
                className="hidden size-7 shrink-0 items-center justify-center rounded-full border bg-card text-muted-foreground transition-colors hover:text-foreground sm:inline-flex"
              >
                <ChevronRight className="size-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Scrollable Products Grid Area Only */}
        <ScrollArea className="min-h-0 flex-1">
          <div className="p-4 pb-24 md:p-5 lg:pb-5">
            {isLoading ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 8 }, (_, i) => (
                  <Skeleton key={i} className="h-44 rounded-xl" />
                ))}
              </div>
            ) : filteredItems.length === 0 ? (
              <Empty className="border bg-card py-14">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Package />
                  </EmptyMedia>
                  <EmptyTitle>No matching products</EmptyTitle>
                  <EmptyDescription>
                    Try clearing your search, toggling &quot;In Stock&quot;, or
                    picking another category.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {filteredItems.map((it) => {
                  const isOut = it.trackInventory && it.availableStock <= 0;
                  const isLow =
                    it.trackInventory &&
                    it.availableStock > 0 &&
                    it.availableStock <= it.reorderPoint;
                  const inCart = cart.find(
                    (l) => l.item.variantId === it.variantId,
                  );
                  return (
                    <button
                      key={it.variantId}
                      type="button"
                      disabled={isOut || !canSell}
                      onClick={() => addToCart(it)}
                      className={`group flex flex-col overflow-hidden rounded-xl border bg-card text-left transition-all ${
                        isOut
                          ? "cursor-not-allowed opacity-55"
                          : inCart
                            ? "border-primary ring-1 ring-primary/35"
                            : "hover:border-foreground/30 hover:shadow-xs"
                      }`}
                    >
                      <div className="relative flex aspect-[5/4] w-full items-center justify-center overflow-hidden bg-muted/35">
                        {it.thumbnail ? (
                          <img
                            src={it.thumbnail}
                            alt={it.productName}
                            className="size-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <Package className="size-6 text-muted-foreground/50" />
                        )}
                        {inCart && (
                          <Badge className="absolute top-2 right-2 font-mono text-[10px]">
                            ×{inCart.quantity}
                          </Badge>
                        )}
                        {isOut && (
                          <Badge
                            variant="destructive"
                            className="absolute bottom-2 left-2 text-[10px]"
                          >
                            Out of stock
                          </Badge>
                        )}
                      </div>

                      <div className="flex flex-1 flex-col justify-between gap-2 p-2.5">
                        <div className="min-w-0">
                          <div className="line-clamp-1 text-xs font-medium text-foreground">
                            {it.productName}
                          </div>
                          <div className="truncate text-[11px] text-muted-foreground">
                            {it.hasVariants
                              ? it.variantTitle
                              : it.sku || it.categoryName || "Single"}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-1 pt-0.5">
                          <span className="font-mono text-xs font-semibold text-foreground">
                            {formatMoney(it.sellingPrice, currency)}
                          </span>
                          {it.trackInventory ? (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-muted-foreground">
                              <span
                                className={`size-1.5 rounded-full ${
                                  isOut
                                    ? "bg-destructive"
                                    : isLow
                                      ? "bg-amber-500"
                                      : "bg-emerald-500"
                                }`}
                              />
                              {isOut
                                ? "0"
                                : formatQty(it.availableStock, it.allowDecimal)}
                            </span>
                          ) : (
                            <span className="text-[10px] text-muted-foreground">
                              Service
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </ScrollArea>
      </div>

      {/* Right: Full-Height Fixed Cart Sidebar (top nav to bottom edge) */}
      <aside className="hidden h-full w-[360px] shrink-0 flex-col overflow-hidden border-l bg-card lg:flex xl:w-[380px]">
        {renderCartContent()}
      </aside>

      {/* Mobile Bottom Cart Bar */}
      <div className="fixed inset-x-0 bottom-16 z-20 px-4 lg:hidden">
        <Button
          type="button"
          className="h-11 w-full justify-between shadow-lg"
          onClick={() => setMobileCartOpen(true)}
        >
          <span className="flex items-center gap-2">
            <ShoppingCart className="size-4" />
            Cart ({totals.itemCount})
          </span>
          <span className="font-mono font-semibold">
            {formatMoney(totals.grandTotal, currency)}
          </span>
        </Button>
      </div>

      <Sheet open={mobileCartOpen} onOpenChange={setMobileCartOpen}>
        <SheetContent
          side="right"
          className="flex w-full flex-col gap-0 p-0 sm:max-w-md lg:hidden"
        >
          <SheetHeader className="border-b px-4 py-3.5">
            <SheetTitle>Current Cart ({totals.itemCount})</SheetTitle>
          </SheetHeader>
          <div className="min-h-0 flex-1">{renderCartContent()}</div>
        </SheetContent>
      </Sheet>

      <ReceiptDialog
        open={receiptOpen}
        orgName={org.name}
        branchName={branch.name}
        branchPhone={branch.phone}
        branchAddress={branch.address}
        currency={currency}
        cashierName={user.name}
        sale={lastSale}
        items={lastSaleItems}
        onOpenChange={setReceiptOpen}
      />

      <ShiftDialog
        open={shiftDialogOpen}
        orgId={orgId}
        branchId={branchId}
        branchName={branch.name}
        userId={user.id}
        currency={currency}
        activeShift={catalog.activeShift}
        onOpenChange={setShiftDialogOpen}
        onSaved={() => void reloadCatalog()}
      />
    </div>
  );
}
