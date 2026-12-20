import { useEffect, useMemo, useRef, useState } from "react";
import {
  Banknote,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  LayoutGrid,
  List,
  Minus,
  Package,
  PauseCircle,
  Play,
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
import { UserProfileModel } from "xanos/db";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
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
import { usePosFilters } from "../lib/posFilterContext";
import { CheckoutPanel } from "../partials/CheckoutPanel";
import { CustomerPicker } from "../partials/CustomerPicker";
import { ReceiptDialog } from "../partials/ReceiptDialog";
import { ShiftDialog } from "../partials/ShiftDialog";
import { posPermission } from "../permission";

type HeldCart = {
  id: string;
  label: string;
  customerId: string;
  customerName: string;
  cart: PosCartLine[];
  discountType: PosDiscountType;
  discountText: string;
  total: number;
  itemCount: number;
  heldAt: string;
};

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
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const debouncedSearch = useDebouncedValue(search, 120);

  const profileState = useSync(async () => {
    if (!user?.id) return null;
    try {
      return await UserProfileModel.findOne({ where: { user: user.id } });
    } catch {
      return null;
    }
  }, [user?.id]);

  const parsedPrefs = useMemo(() => {
    const raw = profileState.data?.preferences;
    if (!raw) return {} as Record<string, any>;
    if (typeof raw === "string") {
      try {
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === "object" ? parsed : {};
      } catch {
        return {};
      }
    }
    return typeof raw === "object" ? (raw as Record<string, any>) : {};
  }, [profileState.data?.preferences]);

  useEffect(() => {
    const saved = parsedPrefs?.pos?.viewMode;
    if (saved === "grid" || saved === "list") {
      setViewMode(saved);
    }
  }, [parsedPrefs]);

  const handleSetViewMode = (mode: "grid" | "list") => {
    setViewMode(mode);
    if (!user?.id) return;
    const nextPrefs = {
      ...parsedPrefs,
      pos: {
        ...(parsedPrefs.pos && typeof parsedPrefs.pos === "object"
          ? parsedPrefs.pos
          : {}),
        viewMode: mode,
      },
    };
    void (async () => {
      try {
        if (profileState.data?.id) {
          await UserProfileModel.update({
            where: { id: Number(profileState.data.id) },
            data: { preferences: nextPrefs },
          });
        } else {
          await UserProfileModel.create({
            data: { user: user.id, preferences: nextPrefs },
          });
        }
        await profileState.reload();
      } catch {
        // Keep optimistic UI view mode even if saving fails
      }
    })();
  };
  const {
    categoryFilter,
    setCategoryFilter,
    inStockOnly,
    setInStockOnly,
    setMeta,
  } = usePosFilters();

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
  const [heldDialogOpen, setHeldDialogOpen] = useState(false);
  const [heldCarts, setHeldCarts] = useState<HeldCart[]>([]);
  const [editingQty, setEditingQty] = useState<{
    key: string;
    value: string;
  } | null>(null);
  const [lastSale, setLastSale] = useState<PosSaleRow | null>(null);
  const [lastSaleItems, setLastSaleItems] = useState<PosSaleItemRow[]>([]);

  const heldStorageKey = `xanos_pos_held_${orgId}_${branchId}`;

  useEffect(() => {
    if (!orgId || !branchId) return;
    try {
      const raw = sessionStorage.getItem(heldStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setHeldCarts(parsed);
      }
    } catch {
      // Ignore storage read errors
    }
  }, [orgId, branchId, heldStorageKey]);

  const saveHeldCarts = (next: HeldCart[]) => {
    setHeldCarts(next);
    try {
      sessionStorage.setItem(heldStorageKey, JSON.stringify(next));
    } catch {
      // Ignore storage write errors
    }
  };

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

  const inStockCount = useMemo(
    () =>
      catalog.items.filter(
        (it) => !it.trackInventory || it.availableStock > 0,
      ).length,
    [catalog.items],
  );

  useEffect(() => {
    const categoriesWithCounts = catalog.categories
      .map((c) => ({
        id: c.id,
        name: c.name,
        image: c.image,
        count: categoryCounts.get(c.id) ?? 0,
      }))
      .filter((c) => c.count > 0);
    setMeta({
      categories: categoriesWithCounts,
      totalCount: catalog.items.length,
      inStockCount,
    });
  }, [catalog.categories, catalog.items.length, categoryCounts, inStockCount, setMeta]);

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

  const holdCurrentCart = () => {
    if (cart.length === 0) return;
    const customerName = selectedCustomer?.name ?? "Walk-in";
    const entry: HeldCart = {
      id: `hold_${Date.now()}`,
      label: `Order #${heldCarts.length + 1}`,
      customerId,
      customerName,
      cart,
      discountType,
      discountText,
      total: totals.grandTotal,
      itemCount: totals.itemCount,
      heldAt: new Date().toISOString(),
    };
    saveHeldCarts([entry, ...heldCarts]);
    clearCart();
    setCartStep("cart");
    toast.add({
      title: `Cart held for ${customerName}.`,
      type: "info",
    });
  };

  const resumeHeldCart = (entry: HeldCart) => {
    let remaining = heldCarts.filter((h) => h.id !== entry.id);
    if (cart.length > 0) {
      const currentName = selectedCustomer?.name ?? "Walk-in";
      remaining = [
        {
          id: `hold_${Date.now()}`,
          label: `Order #${remaining.length + 1}`,
          customerId,
          customerName: currentName,
          cart,
          discountType,
          discountText,
          total: totals.grandTotal,
          itemCount: totals.itemCount,
          heldAt: new Date().toISOString(),
        },
        ...remaining,
      ];
    }
    setCart(entry.cart);
    setCustomerId(entry.customerId || "walk_in");
    setDiscountType(entry.discountType || "flat");
    setDiscountText(entry.discountText || "");
    setCartStep("cart");
    saveHeldCarts(remaining);
    setHeldDialogOpen(false);
    toast.add({
      title: `Resumed cart for ${entry.customerName}.`,
      type: "success",
    });
  };

  const deleteHeldCart = (id: string) => {
    saveHeldCarts(heldCarts.filter((h) => h.id !== id));
  };

  useEffect(() => {
    const onShortcut = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        if (cart.length > 0 && canSell) {
          e.preventDefault();
          openCheckout("cash");
        }
        return;
      }
      if (e.key === "F4") {
        if (cart.length > 0) {
          e.preventDefault();
          holdCurrentCart();
        }
        return;
      }
      if (e.key === "F8") {
        e.preventDefault();
        setHeldDialogOpen((prev) => !prev);
        return;
      }
      if (e.key === "Escape") {
        if (cartStep === "payment") {
          setCartStep("cart");
        } else if (search) {
          setSearch("");
        }
      }
    };
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  });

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
            <div className="flex items-center gap-3">
              <button
                type="button"
                title="Hold cart (F4)"
                onClick={holdCurrentCart}
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
              >
                <PauseCircle className="size-3.5" />
                Hold
              </button>
              <button
                type="button"
                onClick={clearCart}
                className="text-xs text-muted-foreground transition-colors hover:text-destructive"
              >
                Clear cart
              </button>
            </div>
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
              Click any product or scan a barcode to start a sale.
            </p>
          </div>
        ) : (
          <div className="divide-y">
            {cart.map((line) => (
              <div
                key={line.key}
                className="group flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-muted/30"
              >
                <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted/40">
                  {line.item.thumbnail ? (
                    <img
                      src={line.item.thumbnail}
                      alt={line.item.productName}
                      className="size-full object-cover"
                    />
                  ) : (
                    <Package className="size-4 text-muted-foreground/50" />
                  )}
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium leading-tight text-foreground">
                        {line.item.productName}
                      </div>
                      <div className="mt-0.5 truncate font-mono text-xs text-muted-foreground">
                        {line.item.hasVariants
                          ? `${line.item.variantTitle} · `
                          : ""}
                        {formatMoney(line.item.sellingPrice, currency)}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${line.item.productName}`}
                      onClick={() => removeLine(line.key)}
                      className="-mr-1 rounded-md p-1 text-muted-foreground/60 transition-colors hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center rounded-lg border bg-background p-0.5 shadow-xs">
                      <button
                        type="button"
                        aria-label={`Decrease ${line.item.productName}`}
                        onClick={() =>
                          updateCartQty(
                            line.key,
                            Number((line.quantity - 1).toFixed(3)),
                          )
                        }
                        className="inline-flex size-6 items-center justify-center rounded-md text-foreground transition-colors hover:bg-muted"
                      >
                        <Minus className="size-3" />
                      </button>
                      <input
                        type="text"
                        inputMode={line.item.allowDecimal ? "decimal" : "numeric"}
                        aria-label={`${line.item.productName} quantity`}
                        value={
                          editingQty?.key === line.key
                            ? editingQty.value
                            : String(line.quantity)
                        }
                        onFocus={(e) => {
                          setEditingQty({
                            key: line.key,
                            value: String(line.quantity),
                          });
                          e.currentTarget.select();
                        }}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/[^\d.]/g, "");
                          setEditingQty({ key: line.key, value: raw });
                          if (raw) {
                            const num = Number(raw);
                            if (Number.isFinite(num) && num > 0) {
                              updateCartQty(line.key, num);
                            }
                          }
                        }}
                        onBlur={() => {
                          if (editingQty?.key === line.key) {
                            const num = Number(editingQty.value);
                            if (
                              editingQty.value.trim() &&
                              Number.isFinite(num) &&
                              num > 0
                            ) {
                              updateCartQty(line.key, num);
                            }
                          }
                          setEditingQty(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") e.currentTarget.blur();
                        }}
                        className="h-6 w-10 bg-transparent p-0 text-center font-mono text-xs leading-6 font-semibold tabular-nums outline-none"
                      />
                      <button
                        type="button"
                        aria-label={`Increase ${line.item.productName}`}
                        onClick={() =>
                          updateCartQty(
                            line.key,
                            Number((line.quantity + 1).toFixed(3)),
                          )
                        }
                        className="inline-flex size-6 items-center justify-center rounded-md text-foreground transition-colors hover:bg-muted"
                      >
                        <Plus className="size-3" />
                      </button>
                    </div>

                    <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
                      {formatMoney(
                        line.item.sellingPrice * line.quantity,
                        currency,
                      )}
                    </span>
                  </div>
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
          title="Pay (F2)"
          disabled={cart.length === 0 || !canSell}
          onClick={() => openCheckout("cash")}
        >
          Pay {formatMoney(totals.grandTotal, currency)}
          <kbd className="ml-2 hidden rounded bg-primary-foreground/20 px-1.5 py-0.5 font-mono text-[10px] font-normal sm:inline">
            F2
          </kbd>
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

            <div
              className="inline-flex h-10 shrink-0 items-center rounded-lg border bg-card p-1"
              role="group"
              aria-label="Product view mode"
            >
              <button
                type="button"
                aria-label="Grid view"
                title="Grid view"
                onClick={() => handleSetViewMode("grid")}
                className={`flex size-8 items-center justify-center rounded-md transition-colors ${
                  viewMode === "grid"
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <LayoutGrid className="size-4" />
              </button>
              <button
                type="button"
                aria-label="List view"
                title="List view"
                onClick={() => handleSetViewMode("list")}
                className={`flex size-8 items-center justify-center rounded-md transition-colors ${
                  viewMode === "list"
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <List className="size-4" />
              </button>
            </div>

            <Button
              type="button"
              size="sm"
              variant={inStockOnly ? "secondary" : "outline"}
              className="h-10 shrink-0 px-3 text-xs md:hidden"
              onClick={() => setInStockOnly((v) => !v)}
            >
              <span
                className={`size-1.5 rounded-full ${
                  inStockOnly ? "bg-emerald-500" : "bg-muted-foreground/50"
                }`}
              />
              In Stock
            </Button>

            {heldCarts.length > 0 && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-10 shrink-0 gap-1.5 px-3 text-xs"
                title="View held carts (F8)"
                onClick={() => setHeldDialogOpen(true)}
              >
                <PauseCircle className="size-3.5 text-amber-500" />
                <span>Held</span>
                <Badge
                  variant="secondary"
                  className="h-5 min-w-5 justify-center px-1 font-mono text-[10px]"
                >
                  {heldCarts.length}
                </Badge>
              </Button>
            )}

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

          {/* Mobile-only Horizontal Category Pills (Desktop uses left sidebar) */}
          {catalog.categories.length > 0 && (
            <div className="flex w-full min-w-0 items-center gap-1.5 md:hidden">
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
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full py-1 pr-2.5 pl-1.5 text-xs font-medium transition-colors ${
                      active
                        ? "bg-foreground text-background"
                        : "bg-card text-muted-foreground ring-1 ring-border hover:text-foreground"
                    }`}
                  >
                    {c.image ? (
                      <img
                        src={c.image}
                        alt={c.name}
                        className="size-4 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <span
                        className={`flex size-4 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold uppercase ${
                          active
                            ? "bg-background/20 text-background"
                            : "bg-muted text-foreground/70"
                        }`}
                      >
                        {c.name.slice(0, 1)}
                      </span>
                    )}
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
              viewMode === "list" ? (
                <div className="overflow-hidden rounded-xl border bg-card">
                  {Array.from({ length: 8 }, (_, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-3 border-b px-3.5 py-2.5 last:border-b-0"
                    >
                      <Skeleton className="size-10 shrink-0 rounded-lg" />
                      <div className="flex-1 space-y-1.5">
                        <Skeleton className="h-3.5 w-40" />
                        <Skeleton className="h-3 w-24" />
                      </div>
                      <Skeleton className="h-4 w-16" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                  {Array.from({ length: 8 }, (_, i) => (
                    <Skeleton key={i} className="h-44 rounded-xl" />
                  ))}
                </div>
              )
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
            ) : viewMode === "list" ? (
              <div className="overflow-hidden rounded-xl border bg-card">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40 text-xs font-medium text-muted-foreground">
                      <th className="px-4 py-3">Product</th>
                      <th className="hidden px-3 py-3 sm:table-cell">
                        Category
                      </th>
                      <th className="w-24 px-3 py-3 text-right">Stock</th>
                      <th className="w-32 px-3 py-3 text-right">Price</th>
                      <th className="w-36 px-4 py-3 text-right">Qty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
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
                        <tr
                          key={it.variantId}
                          onClick={() => {
                            if (!isOut && canSell) addToCart(it);
                          }}
                          className={`transition-colors ${
                            isOut || !canSell
                              ? "cursor-not-allowed opacity-55"
                              : inCart
                                ? "cursor-pointer bg-primary/5 hover:bg-primary/10"
                                : "cursor-pointer hover:bg-muted/40"
                          }`}
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3.5">
                              <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted/40">
                                {it.thumbnail ? (
                                  <img
                                    src={it.thumbnail}
                                    alt={it.productName}
                                    className="size-full object-cover"
                                  />
                                ) : (
                                  <Package className="size-4 text-muted-foreground/50" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="truncate text-sm font-medium text-foreground">
                                  {it.productName}
                                </div>
                                <div className="mt-0.5 truncate font-mono text-xs text-muted-foreground">
                                  {it.hasVariants
                                    ? `${it.variantTitle}${it.sku ? ` · ${it.sku}` : ""}`
                                    : it.sku || "Single"}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="hidden px-3 py-3 text-xs text-muted-foreground sm:table-cell">
                            {it.categoryName || "—"}
                          </td>
                          <td className="px-3 py-3 text-right font-mono text-xs">
                            {it.trackInventory ? (
                              <span className="inline-flex items-center justify-end gap-1.5">
                                <span
                                  className={`size-2 rounded-full ${
                                    isOut
                                      ? "bg-destructive"
                                      : isLow
                                        ? "bg-amber-500"
                                        : "bg-emerald-500"
                                  }`}
                                />
                                {isOut
                                  ? "Out"
                                  : formatQty(
                                      it.availableStock,
                                      it.allowDecimal,
                                    )}
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                Service
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-right font-mono text-sm font-semibold whitespace-nowrap text-foreground">
                            {formatMoney(it.sellingPrice, currency)}
                          </td>
                          <td
                            className="px-4 py-3 text-right"
                            onClick={(e) => {
                              if (inCart) e.stopPropagation();
                            }}
                          >
                            {inCart ? (
                              <div className="inline-flex items-center rounded-lg border bg-background p-0.5 shadow-xs">
                                <button
                                  type="button"
                                  aria-label={`Decrease ${it.productName}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    updateCartQty(
                                      inCart.key,
                                      Number((inCart.quantity - 1).toFixed(3)),
                                    );
                                  }}
                                  className="inline-flex size-7 items-center justify-center rounded-md text-foreground transition-colors hover:bg-muted"
                                >
                                  <Minus className="size-3.5" />
                                </button>
                                <span className="min-w-8 px-1 text-center font-mono text-xs font-semibold tabular-nums">
                                  {inCart.quantity}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Increase ${it.productName}`}
                                  disabled={isOut || !canSell}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    addToCart(it);
                                  }}
                                  className="inline-flex size-7 items-center justify-center rounded-md text-foreground transition-colors hover:bg-muted disabled:opacity-40"
                                >
                                  <Plus className="size-3.5" />
                                </button>
                              </div>
                            ) : (
                              <span
                                className={`inline-flex size-8 items-center justify-center rounded-lg border text-muted-foreground transition-colors ${
                                  isOut || !canSell
                                    ? "opacity-40"
                                    : "bg-background hover:border-foreground/30 hover:text-foreground"
                                }`}
                              >
                                <Plus className="size-4" />
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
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

      <Dialog open={heldDialogOpen} onOpenChange={setHeldDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <PauseCircle className="size-4 text-amber-500" />
              Held Carts ({heldCarts.length})
            </DialogTitle>
            <DialogDescription>
              Resume a parked sale or remove carts you no longer need.
            </DialogDescription>
          </DialogHeader>

          {heldCarts.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              No held carts right now. Press <kbd className="rounded border px-1.5 py-0.5 font-mono text-xs">F4</kbd> to hold the current cart.
            </div>
          ) : (
            <ScrollArea className="max-h-80 pr-1">
              <div className="divide-y rounded-xl border bg-card">
                {heldCarts.map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium">
                          {h.customerName}
                        </span>
                        <Badge
                          variant="secondary"
                          className="h-5 px-1.5 font-mono text-[10px]"
                        >
                          {h.itemCount} item{h.itemCount === 1 ? "" : "s"}
                        </Badge>
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 font-mono text-xs text-muted-foreground">
                        <span className="font-semibold text-foreground">
                          {formatMoney(h.total, currency)}
                        </span>
                        <span>·</span>
                        <span>
                          {new Date(h.heldAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        className="h-8 gap-1 px-2.5 text-xs"
                        onClick={() => resumeHeldCart(h)}
                      >
                        <Play className="size-3" />
                        Resume
                      </Button>
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        className="text-muted-foreground hover:text-destructive"
                        aria-label={`Delete held cart for ${h.customerName}`}
                        onClick={() => deleteHeldCart(h.id)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
