import { useEffect, useMemo, useRef, useState } from "react";
import {
  Banknote,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Grid2x2,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Minus,
  Package,
  PauseCircle,
  Pencil,
  Play,
  Plus,
  ScanBarcode,
  Settings,
  ShoppingCart,
  Smartphone,
  Trash2,
  User,
  Wallet,
  X,
} from "lucide-react";
import { useSync } from "xansync";
import { Auth, Drawer, Print } from "xanos";
import { UserProfileModel } from "xanos/db";
import { useUserBranchWorkspace } from "xanos/hooks";
import { Finance } from "@xanos/finance/ledger";
import {
  Badge,
  Button,
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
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
  Skeleton,
  Textarea,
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
  POS_PAYMENT_LABELS,
  type PosCartLine,
  type PosCatalogItem,
  type PosSaleItemRow,
  type PosSaleRow,
} from "../lib/posUtils";
import { useDebouncedValue } from "../lib/useDebouncedValue";
import { usePosFilters } from "../lib/posFilterContext";
import { getPosShortcutPrefs, isPosShortcutEnabled } from "../lib/posShortcuts";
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
  const [viewMode, setViewMode] = useState<"grid" | "overlay" | "tiles" | "list">("grid");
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
    if (
      saved === "grid" ||
      saved === "overlay" ||
      saved === "tiles" ||
      saved === "list"
    ) {
      setViewMode(saved);
    }
  }, [parsedPrefs]);

  const handleSetViewMode = (mode: "grid" | "overlay" | "tiles" | "list") => {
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
  const [optionsLineKey, setOptionsLineKey] = useState<string | null>(null);
  const [optDiscountType, setOptDiscountType] = useState<"flat" | "percent">(
    "flat",
  );
  const [optDiscountValue, setOptDiscountValue] = useState("");
  const [optSerials, setOptSerials] = useState<string[]>([]);
  const [optNote, setOptNote] = useState("");
  const [customerId, setCustomerId] = useState<string>("walk_in");
  const [discountType, setDiscountType] = useState<PosDiscountType>("flat");
  const [discountText, setDiscountText] = useState("");
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const [cartStep, setCartStep] = useState<"cart" | "payment">("cart");
  const [checkoutMethod, setCheckoutMethod] =
    useState<PosPaymentMethod>("cash");
  const [checkingOut, setCheckingOut] = useState(false);

  // Single-screen inline payment state backed by active Finance accounts
  const financeAccountsState = useSync(
    () => (orgId ? Finance.listActiveAccounts(orgId) : Promise.resolve([])),
    [orgId],
  );
  const financeAccounts = financeAccountsState.data ?? [];
  const [selectedFinanceAccountId, setSelectedFinanceAccountId] = useState<string>("");
  const [paidText, setPaidText] = useState("");
  const [paidTouched, setPaidTouched] = useState(false);
  const [editingDiscount, setEditingDiscount] = useState(false);
  const [editingReceived, setEditingReceived] = useState(false);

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
      const effectivePrice = Math.max(
        0,
        line.item.sellingPrice - Math.max(0, line.itemDiscount ?? 0),
      );
      const lineSub = effectivePrice * line.quantity;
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

  // Keep paid amount synced to cart total until cashier edits it manually
  useEffect(() => {
    if (!paidTouched) {
      setPaidText(totals.grandTotal > 0 ? String(totals.grandTotal) : "");
    }
  }, [totals.grandTotal, paidTouched]);

  const parsedPaidNum = Number(paidText || "0");
  const safePaidAmount = Number.isFinite(parsedPaidNum)
    ? Math.max(0, Number(parsedPaidNum.toFixed(2)))
    : 0;
  const inlineChangeAmount =
    safePaidAmount > totals.grandTotal
      ? Number((safePaidAmount - totals.grandTotal).toFixed(2))
      : 0;
  const inlineDueAmount =
    safePaidAmount < totals.grandTotal
      ? Number((totals.grandTotal - safePaidAmount).toFixed(2))
      : 0;
  const inlineMethod: PosPaymentMethod =
    safePaidAmount <= 0 && totals.grandTotal > 0
      ? "due"
      : selectedFinanceAccount?.type === "bank"
        ? "card"
        : selectedFinanceAccount?.type === "mfs"
          ? "mobile_banking"
          : "cash";

  const openCheckout = (_method: PosPaymentMethod = "cash") => {
    if (cart.length === 0 || !canSell || checkingOut) return;
    const isRegistered = Boolean(selectedCustomer);
    const effectivePaid = isRegistered ? safePaidAmount : totals.grandTotal;
    const effectiveDue = isRegistered
      ? inlineDueAmount
      : 0;
    const effectiveChange = isRegistered
      ? inlineChangeAmount
      : 0;
    const effectiveMethod: PosPaymentMethod =
      effectivePaid <= 0 && totals.grandTotal > 0
        ? "due"
        : selectedFinanceAccount?.type === "bank"
          ? "card"
          : selectedFinanceAccount?.type === "mfs"
            ? "mobile_banking"
            : "cash";

    if (effectiveDue > 0 && !selectedCustomer) {
      toast.add({
        title: "Select a customer to leave a due balance.",
        type: "error",
      });
      return;
    }
    if (selectedCustomer?.status === "blocked" && effectiveDue > 0) {
      toast.add({
        title: "This customer account is blocked from credit/due sales.",
        type: "error",
      });
      return;
    }

    const entryMethod: "cash" | "card" | "mobile_banking" =
      effectiveMethod === "card" || effectiveMethod === "mobile_banking"
        ? effectiveMethod
        : "cash";
    const payments: PosPaymentEntry[] =
      effectiveMethod !== "due" && effectivePaid > 0
        ? [{ method: entryMethod, amount: effectivePaid }]
        : [];

    void handleConfirmSale({
      paymentMethod: effectiveMethod,
      financeAccountId:
        effectiveMethod === "due" ? null : (selectedFinanceAccount?.id ?? null),
      payments,
      paidAmount: effectivePaid,
      dueAmount: effectiveDue,
      changeAmount: effectiveChange,
      note: "",
    });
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
      const prefs = getPosShortcutPrefs();
      const target = e.target as HTMLElement | null;
      const isTyping = Boolean(
        target &&
          (target.tagName === "INPUT" ||
            target.tagName === "TEXTAREA" ||
            target.tagName === "SELECT" ||
            target.isContentEditable),
      );

      if (e.key === "F2") {
        if (isPosShortcutEnabled("complete_sale", prefs) && cart.length > 0 && canSell) {
          e.preventDefault();
          openCheckout("cash");
        }
        return;
      }
      if (e.key === "F4") {
        if (isPosShortcutEnabled("hold_cart", prefs) && cart.length > 0) {
          e.preventDefault();
          holdCurrentCart();
        }
        return;
      }
      if (e.key === "F5") {
        if (isPosShortcutEnabled("edit_discount", prefs) && canDiscount) {
          e.preventDefault();
          setEditingDiscount(true);
        }
        return;
      }
      if (e.key === "F6") {
        if (
          isPosShortcutEnabled("edit_received", prefs) &&
          selectedCustomer &&
          cart.length > 0
        ) {
          e.preventDefault();
          setEditingReceived(true);
        }
        return;
      }
      if (e.key === "F7") {
        if (isPosShortcutEnabled("open_shift", prefs)) {
          e.preventDefault();
          setShiftDialogOpen((prev) => !prev);
        }
        return;
      }
      if (e.key === "F8") {
        if (isPosShortcutEnabled("toggle_held", prefs)) {
          e.preventDefault();
          setHeldDialogOpen((prev) => !prev);
        }
        return;
      }
      if (e.key === "F9") {
        if (isPosShortcutEnabled("clear_cart", prefs) && cart.length > 0) {
          e.preventDefault();
          clearCart();
          setPaidTouched(false);
          setPaidText("");
          setEditingDiscount(false);
          setEditingReceived(false);
        }
        return;
      }
      if (e.key === "F10") {
        if (isPosShortcutEnabled("reprint_last", prefs) && lastSale) {
          e.preventDefault();
          void Print.receipt({
            orgName: workspace?.org.name || "",
            branchName: workspace?.branch.name || null,
            branchPhone: workspace?.branch.phone || null,
            branchAddress: workspace?.branch.address || null,
            currency,
            receiptNumber: lastSale.receiptNumber,
            date: lastSale.createdAt ?? undefined,
            customerName: lastSale.customerName,
            cashierName: user.name,
            paymentMethod: POS_PAYMENT_LABELS[lastSale.paymentMethod],
            items: lastSaleItems.map((it) => ({
              name: it.productName,
              variant: it.variantTitle,
              quantity: it.quantity,
              unit: it.unitShortName,
              unitPrice: it.unitPrice,
              lineTotal: it.lineTotal,
            })),
            subtotal: lastSale.subtotal,
            discountAmount: lastSale.discountAmount,
            taxAmount: lastSale.taxAmount,
            grandTotal: lastSale.grandTotal,
            paidAmount: lastSale.paidAmount,
            changeAmount: lastSale.changeAmount,
            dueAmount: lastSale.dueAmount,
          });
        }
        return;
      }
      if (e.altKey && e.key.toLowerCase() === "n") {
        if (isPosShortcutEnabled("new_customer", prefs)) {
          e.preventDefault();
          Drawer.open(
            "customers:create",
            {},
            {
              title: "New Customer",
              onSuccess: (saved?: any) => {
                const id = Number(saved?.id ?? 0);
                if (!id) return;
                void reloadCatalog();
                setCustomerId(String(id));
              },
            },
          );
        }
        return;
      }
      if (e.altKey && /^[1-9]$/.test(e.key)) {
        if (isPosShortcutEnabled("switch_account", prefs)) {
          const idx = Number(e.key) - 1;
          const acc = financeAccounts[idx];
          if (acc) {
            e.preventDefault();
            setSelectedFinanceAccountId(String(acc.id));
            if (
              selectedCustomer &&
              safePaidAmount === 0 &&
              totals.grandTotal > 0
            ) {
              setPaidTouched(false);
              setPaidText(String(totals.grandTotal));
            }
          }
        }
        return;
      }
      if (e.key === "Escape") {
        if (!isPosShortcutEnabled("escape", prefs)) return;
        if (editingDiscount) {
          setEditingDiscount(false);
        } else if (editingReceived) {
          setEditingReceived(false);
        } else if (cartStep === "payment") {
          setCartStep("cart");
        } else if (search) {
          setSearch("");
        }
        return;
      }

      if (isTyping) return;

      if (e.key === "/") {
        if (isPosShortcutEnabled("focus_search", prefs)) {
          e.preventDefault();
          searchRef.current?.focus();
        }
        return;
      }
      if ((e.key === "+" || e.key === "=") && cart.length > 0) {
        if (isPosShortcutEnabled("qty_plus", prefs)) {
          e.preventDefault();
          const last = cart[cart.length - 1];
          if (last) updateCartQty(last.key, last.quantity + 1);
        }
        return;
      }
      if (e.key === "-" && cart.length > 0) {
        if (isPosShortcutEnabled("qty_minus", prefs)) {
          e.preventDefault();
          const last = cart[cart.length - 1];
          if (last) updateCartQty(last.key, last.quantity - 1);
        }
        return;
      }
      if (e.key === "Delete" && cart.length > 0) {
        if (isPosShortcutEnabled("remove_last", prefs)) {
          e.preventDefault();
          const last = cart[cart.length - 1];
          if (last) removeLine(last.key);
        }
      }
    };
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  });

  const handleConfirmSale = async (payload: {
    paymentMethod: PosPaymentMethod;
    financeAccountId?: number | null;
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
        financeAccountId: payload.financeAccountId ?? null,
        payments: payload.payments,
        note: payload.note,
      });

      setLastSale(res.sale);
      setLastSaleItems(res.items);
      setMobileCartOpen(false);
      clearCart();
      setPaidTouched(false);
      setPaidText("");
      setEditingDiscount(false);
      setEditingReceived(false);
      void reloadCatalog();

      const printSettings = Print.getSettings();
      if (printSettings.autoPrint) {
        const printRes = await Print.receipt({
          orgName: workspace?.org.name || "",
          branchName: workspace?.branch.name || null,
          branchPhone: workspace?.branch.phone || null,
          branchAddress: workspace?.branch.address || null,
          currency,
          receiptNumber: res.sale.receiptNumber,
          date: res.sale.createdAt ?? undefined,
          customerName: res.sale.customerName,
          cashierName: user.name,
          paymentMethod: POS_PAYMENT_LABELS[res.sale.paymentMethod],
          items: res.items.map((it) => ({
            name: it.productName,
            variant: it.variantTitle,
            quantity: it.quantity,
            unit: it.unitShortName,
            unitPrice: it.unitPrice,
            lineTotal: it.lineTotal,
          })),
          subtotal: res.sale.subtotal,
          discountAmount: res.sale.discountAmount,
          taxAmount: res.sale.taxAmount,
          grandTotal: res.sale.grandTotal,
          paidAmount: res.sale.paidAmount,
          changeAmount: res.sale.changeAmount,
          dueAmount: res.sale.dueAmount,
        });
        toast.add({
          title: printRes.ok
            ? `Sale ${res.sale.receiptNumber} completed`
            : `Sale ${res.sale.receiptNumber} saved (${printRes.error || "Print failed"})`,
          type: printRes.ok ? "success" : "info",
        });
      } else {
        setReceiptOpen(true);
      }

      setTimeout(() => searchRef.current?.focus(), 100);
    } finally {
      setCheckingOut(false);
    }
  };

  if (!workspace) return null;
  const { org, branch } = workspace;

  const renderCartContent = () => (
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
                        {formatMoney(
                          Math.max(
                            0,
                            line.item.sellingPrice - (line.itemDiscount ?? 0),
                          ),
                          currency,
                        )}
                      </div>
                      {((line.serialNumbers?.length ?? 0) > 0 ||
                        (line.itemDiscount ?? 0) > 0 ||
                        line.itemNote?.trim()) && (
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          {(line.itemDiscount ?? 0) > 0 && (
                            <Badge
                              variant="secondary"
                              className="h-4 px-1.5 font-mono text-[10px] text-emerald-700 dark:text-emerald-400"
                            >
                              -{formatMoney(line.itemDiscount ?? 0, currency)}
                            </Badge>
                          )}
                          {(line.serialNumbers ?? []).map((sn, idx) => (
                            <Badge
                              key={`${sn}-${idx}`}
                              variant="outline"
                              className="h-4 px-1.5 font-mono text-[10px]"
                            >
                              SN: {sn}
                            </Badge>
                          ))}
                          {line.itemNote?.trim() && (
                            <Badge
                              variant="outline"
                              className="h-4 max-w-[140px] truncate px-1.5 text-[10px]"
                            >
                              {line.itemNote.trim()}
                            </Badge>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="-mr-1 flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        aria-label={`Options for ${line.item.productName}`}
                        title="Item options"
                        onClick={() => {
                          setOptionsLineKey(line.key);
                          setOptDiscountType("flat");
                          setOptDiscountValue(
                            (line.itemDiscount ?? 0) > 0
                              ? String(line.itemDiscount)
                              : "",
                          );
                          const count = Math.max(
                            1,
                            Math.round(Number(line.quantity) || 1),
                          );
                          const existing = line.serialNumbers ?? [];
                          setOptSerials(
                            Array.from(
                              { length: count },
                              (_, i) => existing[i] ?? "",
                            ),
                          );
                          setOptNote(line.itemNote ?? "");
                        }}
                        className="rounded-md p-1 text-muted-foreground/60 transition-colors hover:bg-muted hover:text-foreground"
                      >
                        <Settings className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${line.item.productName}`}
                        onClick={() => removeLine(line.key)}
                        className="rounded-md p-1 text-muted-foreground/60 transition-colors hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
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

          {totals.taxAmount > 0 && (
            <div className="flex justify-between text-muted-foreground">
              <span>Tax / VAT</span>
              <span className="font-mono">
                +{formatMoney(totals.taxAmount, currency)}
              </span>
            </div>
          )}

          {canDiscount && (
            <div className="group flex min-h-8 items-center justify-between gap-2">
              <span className="text-muted-foreground">Discount</span>
              {editingDiscount ? (
                <div className="flex h-8 w-36 items-center overflow-hidden rounded-md border border-input bg-card transition-shadow focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/20">
                  <div className="grid h-full shrink-0 grid-cols-2 items-center gap-0.5 border-r border-border/60 bg-muted p-0.5">
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setDiscountType("flat")}
                      className={`flex h-full min-w-[30px] cursor-pointer items-center justify-center rounded-sm px-1 font-mono text-[10px] transition-colors ${
                        discountType === "flat"
                          ? "bg-primary font-semibold text-primary-foreground shadow-2xs"
                          : "font-medium text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {currency}
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setDiscountType("percent")}
                      className={`flex h-full min-w-[30px] cursor-pointer items-center justify-center rounded-sm px-1 font-mono text-[10px] transition-colors ${
                        discountType === "percent"
                          ? "bg-primary font-semibold text-primary-foreground shadow-2xs"
                          : "font-medium text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      %
                    </button>
                  </div>
                  <input
                    autoFocus
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0"
                    value={discountText}
                    onChange={(e) => setDiscountText(e.target.value)}
                    onBlur={() => setEditingDiscount(false)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === "Escape") {
                        e.preventDefault();
                        setEditingDiscount(false);
                      }
                    }}
                    className="h-full min-w-0 flex-1 bg-transparent px-2 text-right font-mono text-xs font-semibold text-foreground outline-none placeholder:text-muted-foreground/60 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingDiscount(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-0.5 font-mono text-xs text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
                  title="Edit discount"
                >
                  <Pencil className="size-3 opacity-0 transition-opacity group-hover:opacity-70" />
                  <span className={totals.discountAmount > 0 ? "font-medium text-foreground" : ""}>
                    {totals.discountAmount > 0
                      ? `-${formatMoney(totals.discountAmount, currency)}`
                      : formatMoney(0, currency)}
                  </span>
                </button>
              )}
            </div>
          )}

          <div className="flex justify-between border-t pt-2 text-base font-semibold">
            <span>Total</span>
            <span className="font-mono">
              {formatMoney(totals.grandTotal, currency)}
            </span>
          </div>
        </div>

        {/* Registered customer: hover-to-edit Received amount with inline Due/Change */}
        {selectedCustomer && (
          <div className="group flex min-h-8 items-center justify-between gap-2 border-t pt-2.5 text-xs">
            <Label className="shrink-0 text-xs font-medium text-muted-foreground">
              Received
            </Label>
            {editingReceived ? (
              <div className="flex h-8 w-36 items-center overflow-hidden rounded-md border border-input bg-card transition-shadow focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/20">
                <span className="shrink-0 pl-2 font-mono text-[10px] font-medium text-muted-foreground">
                  {currency}
                </span>
                <input
                  autoFocus
                  type="number"
                  min="0"
                  step="0.01"
                  value={paidText}
                  onChange={(e) => {
                    setPaidTouched(true);
                    setPaidText(e.target.value);
                  }}
                  onBlur={() => setEditingReceived(false)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === "Escape") {
                      e.preventDefault();
                      setEditingReceived(false);
                    }
                  }}
                  placeholder="0.00"
                  disabled={cart.length === 0}
                  className="h-full min-w-0 flex-1 bg-transparent px-1.5 text-right font-mono text-xs font-semibold text-foreground outline-none placeholder:text-muted-foreground/60 disabled:cursor-not-allowed disabled:opacity-50 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                {cart.length > 0 && (inlineDueAmount > 0 || inlineChangeAmount > 0) && (
                  <span
                    className={`flex h-full shrink-0 items-center border-l border-border/60 bg-muted/40 px-1.5 font-mono text-[10px] font-semibold leading-none ${
                      inlineDueAmount > 0
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-emerald-600 dark:text-emerald-400"
                    }`}
                  >
                    {inlineDueAmount > 0
                      ? `Due ${inlineDueAmount.toFixed(0)}`
                      : `Chg ${inlineChangeAmount.toFixed(0)}`}
                  </span>
                )}
              </div>
            ) : (
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={() => setEditingReceived(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-0.5 font-mono text-xs font-semibold text-foreground transition-colors hover:bg-muted/60 disabled:cursor-not-allowed disabled:opacity-50"
                title="Edit received amount (for partial / due)"
              >
                <Pencil className="size-3 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-70" />
                {cart.length > 0 && inlineDueAmount > 0 && (
                  <span className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                    Due {inlineDueAmount.toFixed(0)} ·
                  </span>
                )}
                {cart.length > 0 && inlineChangeAmount > 0 && (
                  <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                    Chg {inlineChangeAmount.toFixed(0)} ·
                  </span>
                )}
                <span>{formatMoney(safePaidAmount, currency)}</span>
              </button>
            )}
          </div>
        )}

        {/* Finance Account Cards above Pay button */}
        <div className="flex flex-col gap-1.5 border-t pt-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-muted-foreground">
              Deposit to
            </span>
            <button
              type="button"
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
              className="inline-flex cursor-pointer items-center gap-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <Plus className="size-3" />
              Add account
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {financeAccounts.map((acc) => {
              const active =
                (!selectedCustomer || safePaidAmount > 0) &&
                selectedFinanceAccount?.id === acc.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  disabled={cart.length === 0}
                  onClick={() => {
                    setSelectedFinanceAccountId(String(acc.id));
                    if (
                      selectedCustomer &&
                      safePaidAmount === 0 &&
                      totals.grandTotal > 0
                    ) {
                      setPaidTouched(false);
                      setPaidText(String(totals.grandTotal));
                    }
                  }}
                  className={`inline-flex h-8 cursor-pointer items-center justify-center rounded-lg border bg-card px-3 text-xs font-medium transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
                    active
                      ? "border-ring text-foreground ring-[3px] ring-ring/25"
                      : "border-input text-muted-foreground hover:border-foreground/25 hover:text-foreground"
                  }`}
                >
                  <span className="max-w-[120px] truncate">{acc.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <Button
          type="button"
          className="h-10 w-full"
          title="Complete Sale (F2)"
          disabled={cart.length === 0 || !canSell || checkingOut}
          onClick={() => openCheckout("cash")}
        >
          {checkingOut
            ? "Completing..."
            : `Complete Sale · ${formatMoney(totals.grandTotal, currency)}`}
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
                aria-label="Overlay view"
                title="Overlay photo view"
                onClick={() => handleSetViewMode("overlay")}
                className={`flex size-8 items-center justify-center rounded-md transition-colors ${
                  viewMode === "overlay"
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <ImageIcon className="size-4" />
              </button>
              <button
                type="button"
                aria-label="Tiles view"
                title="Fast text tiles view"
                onClick={() => handleSetViewMode("tiles")}
                className={`flex size-8 items-center justify-center rounded-md transition-colors ${
                  viewMode === "tiles"
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Grid2x2 className="size-4" />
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
              className="h-10 shrink-0 gap-1.5 px-3 text-xs"
              title={inStockOnly ? "Showing in-stock only" : "Filter in-stock items"}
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

          {/* shadcn Carousel for Categories below Search Input */}
          {catalog.categories.length > 0 && (
            <Carousel
              opts={{ align: "start", dragFree: true }}
              className="flex w-full items-center gap-2"
            >
              <CarouselPrevious className="static size-8 shrink-0 translate-x-0 translate-y-0 rounded-lg border-input bg-card shadow-2xs" />
              <div className="min-w-0 flex-1 overflow-hidden">
                <CarouselContent className="-ml-2 py-1">
                  <CarouselItem className="basis-auto pl-2">
                    <button
                      type="button"
                      onClick={() => setCategoryFilter("all")}
                      className={`flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-xl border bg-card pr-3 pl-2 text-left text-xs font-medium transition-all ${
                        categoryFilter === "all"
                          ? "border-ring text-foreground ring-[3px] ring-ring/25"
                          : "border-input text-muted-foreground hover:border-foreground/25 hover:text-foreground"
                      }`}
                    >
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground/80">
                        <LayoutGrid className="size-3.5" />
                      </span>
                      <span className="whitespace-nowrap">All</span>
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {catalog.items.length}
                      </span>
                    </button>
                  </CarouselItem>
                  {catalog.categories.map((c) => {
                    const active = categoryFilter === String(c.id);
                    const count = categoryCounts.get(c.id) ?? 0;
                    if (count === 0) return null;
                    return (
                      <CarouselItem key={c.id} className="basis-auto pl-2">
                        <button
                          type="button"
                          onClick={() => setCategoryFilter(String(c.id))}
                          className={`flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-xl border bg-card pr-3 pl-2 text-left text-xs font-medium transition-all ${
                            active
                              ? "border-ring text-foreground ring-[3px] ring-ring/25"
                              : "border-input text-muted-foreground hover:border-foreground/25 hover:text-foreground"
                          }`}
                        >
                          {c.image ? (
                            <img
                              src={c.image}
                              alt={c.name}
                              className="size-6 shrink-0 rounded-lg object-cover"
                            />
                          ) : (
                            <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-muted text-[11px] font-semibold uppercase text-foreground/75">
                              {c.name.slice(0, 1)}
                            </span>
                          )}
                          <span className="max-w-[130px] truncate whitespace-nowrap">
                            {c.name}
                          </span>
                          <span className="font-mono text-[10px] text-muted-foreground">
                            {count}
                          </span>
                        </button>
                      </CarouselItem>
                    );
                  })}
                </CarouselContent>
              </div>
              <CarouselNext className="static size-8 shrink-0 translate-x-0 translate-y-0 rounded-lg border-input bg-card shadow-2xs" />
            </Carousel>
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
            ) : viewMode === "overlay" ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {filteredItems.map((it) => {
                  const isOut = it.trackInventory && it.availableStock <= 0;
                  const inCart = cart.find(
                    (l) => l.item.variantId === it.variantId,
                  );
                  return (
                    <button
                      key={it.variantId}
                      type="button"
                      disabled={isOut || !canSell}
                      onClick={() => addToCart(it)}
                      className={`group relative flex aspect-[4/3] w-full flex-col justify-end overflow-hidden rounded-xl border bg-muted/40 text-left transition-all ${
                        isOut
                          ? "cursor-not-allowed opacity-55"
                          : inCart
                            ? "border-ring ring-[3px] ring-ring/25"
                            : "hover:border-foreground/30 hover:shadow-sm"
                      }`}
                    >
                      {it.thumbnail ? (
                        <img
                          src={it.thumbnail}
                          alt={it.productName}
                          className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <Package className="absolute top-1/2 left-1/2 size-8 -translate-x-1/2 -translate-y-1/2 text-muted-foreground/40" />
                      )}
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                      {inCart && (
                        <Badge className="absolute top-2 right-2 font-mono text-[10px]">
                          ×{inCart.quantity}
                        </Badge>
                      )}
                      {isOut && (
                        <Badge
                          variant="destructive"
                          className="absolute top-2 left-2 text-[10px]"
                        >
                          Out
                        </Badge>
                      )}
                      <div className="relative flex flex-col gap-0.5 p-3 text-white">
                        <span className="line-clamp-2 text-xs font-semibold leading-snug">
                          {it.productName}
                        </span>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-white/85">
                          <span className="font-mono font-semibold text-white">
                            {formatMoney(it.sellingPrice, currency)}
                          </span>
                          {it.trackInventory && !isOut && (
                            <span className="font-mono text-[10px] text-white/75">
                              {formatQty(it.availableStock, it.allowDecimal)} left
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : viewMode === "tiles" ? (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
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
                      className={`group relative flex min-h-[84px] flex-col justify-between gap-2 rounded-xl border bg-card p-3 text-left transition-all ${
                        isOut
                          ? "cursor-not-allowed opacity-55"
                          : inCart
                            ? "border-ring ring-[3px] ring-ring/25"
                            : "hover:border-foreground/30 hover:shadow-xs"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <span className="line-clamp-2 text-xs font-semibold leading-snug text-foreground">
                          {it.productName}
                        </span>
                        {inCart && (
                          <Badge className="h-4 shrink-0 px-1.5 font-mono text-[10px]">
                            ×{inCart.quantity}
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-mono text-xs font-bold text-foreground">
                          {formatMoney(it.sellingPrice, currency)}
                        </span>
                        {it.trackInventory ? (
                          <span
                            className={`size-2 shrink-0 rounded-full ${
                              isOut
                                ? "bg-destructive"
                                : isLow
                                  ? "bg-amber-500"
                                  : "bg-emerald-500"
                            }`}
                            title={
                              isOut
                                ? "Out of stock"
                                : `${formatQty(it.availableStock, it.allowDecimal)} in stock`
                            }
                          />
                        ) : null}
                      </div>
                    </button>
                  );
                })}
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

      <Sheet open={heldDialogOpen} onOpenChange={setHeldDialogOpen}>
        <SheetContent
          side="right"
          className="flex h-full w-full max-w-md flex-col gap-0 p-0"
        >
          <SheetHeader className="border-b px-5 py-4">
            <SheetTitle className="flex items-center gap-2 text-base">
              <PauseCircle className="size-4 text-amber-500" />
              Held Carts ({heldCarts.length})
            </SheetTitle>
            <p className="text-xs text-muted-foreground">
              Resume a parked sale or remove carts you no longer need.
            </p>
          </SheetHeader>

          {heldCarts.length === 0 ? (
            <div className="flex flex-1 items-center justify-center p-6 text-center text-sm text-muted-foreground">
              <div>
                No held carts right now.
                <br />
                Press{" "}
                <kbd className="rounded border px-1.5 py-0.5 font-mono text-xs">
                  F4
                </kbd>{" "}
                to hold the current cart.
              </div>
            </div>
          ) : (
            <ScrollArea className="min-h-0 flex-1">
              <div className="divide-y">
                {heldCarts.map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between gap-3 px-5 py-3.5"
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
        </SheetContent>
      </Sheet>

      {/* Per-Item Options Drawer */}
      {(() => {
        const optLine = optionsLineKey
          ? cart.find((l) => l.key === optionsLineKey) ?? null
          : null;
        const basePrice = optLine ? optLine.item.sellingPrice : 0;
        const rawDisc = Math.max(0, Number(optDiscountValue) || 0);
        const computedDiscount =
          optDiscountType === "percent"
            ? Math.min(basePrice, Number(((basePrice * rawDisc) / 100).toFixed(2)))
            : Math.min(basePrice, rawDisc);
        const finalUnitPrice = Number(
          Math.max(0, basePrice - computedDiscount).toFixed(2),
        );

        return (
          <Sheet
            open={Boolean(optLine)}
            onOpenChange={(open) => {
              if (!open) setOptionsLineKey(null);
            }}
          >
            <SheetContent
              side="right"
              className="flex w-full flex-col sm:max-w-[420px]"
            >
              <SheetHeader className="border-b pb-4">
                <SheetTitle className="text-base">
                  {optLine?.item.productName ?? "Item Options"}
                </SheetTitle>
                <SheetDescription className="font-mono text-xs">
                  Base Price: {formatMoney(basePrice, currency)} · Qty:{" "}
                  {optLine ? optLine.quantity : 0}
                </SheetDescription>
              </SheetHeader>

              <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-medium">Item Discount</Label>
                    <div className="inline-flex rounded-md border p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setOptDiscountType("flat")}
                        className={`cursor-pointer rounded px-2 py-0.5 font-medium transition-colors ${
                          optDiscountType === "flat"
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground"
                        }`}
                      >
                        {currency}
                      </button>
                      <button
                        type="button"
                        onClick={() => setOptDiscountType("percent")}
                        className={`cursor-pointer rounded px-2 py-0.5 font-medium transition-colors ${
                          optDiscountType === "percent"
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground"
                        }`}
                      >
                        %
                      </button>
                    </div>
                  </div>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={optDiscountValue}
                    onChange={(e) => setOptDiscountValue(e.target.value)}
                    placeholder={
                      optDiscountType === "percent" ? "e.g. 10" : "e.g. 50"
                    }
                    className="h-9 font-mono"
                  />
                  {computedDiscount > 0 && (
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                      Unit price after discount:{" "}
                      <strong className="font-mono">
                        {formatMoney(finalUnitPrice, currency)}
                      </strong>{" "}
                      (−{formatMoney(computedDiscount, currency)} each)
                    </p>
                  )}
                </div>

                <div className="space-y-2 border-t pt-4">
                  <Label className="text-xs font-medium">
                    Serial / IMEI
                    {optSerials.length > 1
                      ? ` (${optSerials.length} units)`
                      : ""}
                  </Label>
                  <div className="space-y-2">
                    {optSerials.map((val, idx) => (
                      <Input
                        key={idx}
                        id={
                          idx === 0
                            ? "pos-item-opt-serial"
                            : `pos-item-opt-serial-${idx}`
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
                    htmlFor="pos-item-opt-note"
                    className="text-xs font-medium"
                  >
                    Item Note
                  </Label>
                  <Textarea
                    id="pos-item-opt-note"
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
                  onClick={() => setOptionsLineKey(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    if (!optLine) return;
                    setCart((prev) =>
                      prev.map((l) =>
                        l.key === optLine.key
                          ? {
                              ...l,
                              itemDiscount: computedDiscount,
                              serialNumbers: optSerials
                                .map((s) => s.trim())
                                .filter(Boolean),
                              itemNote: optNote.trim() || undefined,
                            }
                          : l,
                      ),
                    );
                    setOptionsLineKey(null);
                  }}
                >
                  Apply
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        );
      })()}
    </div>
  );
}
