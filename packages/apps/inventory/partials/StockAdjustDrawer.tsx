import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircleIcon,
  ArrowRight,
  ChevronRight,
  Layers,
  Loader2,
  Minus,
  Package,
  Plus,
  ScanBarcode,
  SlidersHorizontal,
} from "lucide-react";
import { cn } from "cn";
import {
  Alert,
  AlertDescription,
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
import type { InventoryMovementType } from "../db";
import { adjustVariantStock } from "../lib/inventoryData";
import {
  formatQty,
  matchesVariantSearch,
  type BranchOption,
  type InventoryStockRow,
  type TrackedVariantMeta,
} from "../lib/inventoryUtils";

type AdjustMode = "add" | "subtract" | "set";

type BatchDraft = {
  qtyText: string;
  unitCostText: string;
};

type ProductGroupEntry = {
  productId: number;
  productName: string;
  thumbnail: string | null;
  hasVariants: boolean;
  unitShortName: string;
  allowDecimal: boolean;
  allVariants: TrackedVariantMeta[];
  matchedVariants: TrackedVariantMeta[];
};

const MODE_TYPES: Record<
  AdjustMode,
  { value: InventoryMovementType; label: string }[]
> = {
  add: [
    { value: "stock_in", label: "Stock In (Restock / Purchase)" },
    { value: "opening", label: "Opening Stock" },
    { value: "return", label: "Customer Return" },
    { value: "adjustment", label: "Positive Adjustment" },
  ],
  subtract: [
    { value: "adjustment", label: "Stock Deduction" },
    { value: "damage", label: "Damaged" },
    { value: "lost", label: "Lost / Missing" },
    { value: "expired", label: "Expired" },
  ],
  set: [{ value: "adjustment", label: "Audit / Physical Recount" }],
};

const QUICK_REASONS: Record<
  AdjustMode,
  { label: string; type?: InventoryMovementType }[]
> = {
  add: [
    { label: "Supplier restock", type: "stock_in" },
    { label: "Opening stock", type: "opening" },
    { label: "Customer return", type: "return" },
    { label: "Found in recount", type: "adjustment" },
  ],
  subtract: [
    { label: "Broken / Damaged", type: "damage" },
    { label: "Lost / Missing", type: "lost" },
    { label: "Expired", type: "expired" },
    { label: "Theft / Shrinkage", type: "lost" },
    { label: "Sample / Giveaway", type: "adjustment" },
    { label: "Internal use", type: "adjustment" },
  ],
  set: [
    { label: "Physical stock count", type: "adjustment" },
    { label: "Audit correction", type: "adjustment" },
  ],
};

export function StockAdjustDrawer({
  open,
  orgId,
  userId,
  currency,
  defaultBranchId,
  branches,
  variants,
  stocks,
  initialVariantId = null,
  initialMode = "add",
  initialMovementType,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  orgId: number;
  userId: number;
  currency: string;
  defaultBranchId: number;
  branches: readonly BranchOption[];
  variants: readonly TrackedVariantMeta[];
  stocks: readonly InventoryStockRow[];
  initialVariantId?: number | null;
  initialMode?: AdjustMode;
  initialMovementType?: InventoryMovementType;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [branchId, setBranchId] = useState<string>("");
  const [selectedProductId, setSelectedProductId] = useState<number | null>(
    null,
  );
  const [variantId, setVariantId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [mode, setMode] = useState<AdjustMode>("add");
  const [movementType, setMovementType] =
    useState<InventoryMovementType>("stock_in");

  // Single-variant form fields
  const [qtyText, setQtyText] = useState("10");
  const [reorderText, setReorderText] = useState("5");
  const [binLocation, setBinLocation] = useState("");
  const [unitCostText, setUnitCostText] = useState("");

  // Multi-variant batch fields keyed by variantId
  const [batchDrafts, setBatchDrafts] = useState<Record<number, BatchDraft>>(
    {},
  );
  const [fillAllQty, setFillAllQty] = useState("");

  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const wasOpenRef = useRef(false);
  const lastVariantSyncedRef = useRef<number | null>(null);

  const branchStockMap = useMemo(() => {
    const bId = Number(branchId);
    const map = new Map<number, InventoryStockRow>();
    if (!bId) return map;
    for (const s of stocks) {
      if (s.branchId === bId) map.set(s.variantId, s);
    }
    return map;
  }, [stocks, branchId]);

  const variantsByProduct = useMemo(() => {
    const map = new Map<number, TrackedVariantMeta[]>();
    for (const v of variants) {
      const list = map.get(v.productId) ?? [];
      list.push(v);
      map.set(v.productId, list);
    }
    return map;
  }, [variants]);

  const selectedVariant = useMemo(
    () => variants.find((v) => v.variantId === variantId) ?? null,
    [variants, variantId],
  );

  const activeProductId =
    selectedVariant?.productId ?? selectedProductId ?? null;

  const productVariants = useMemo(() => {
    if (!activeProductId) return [];
    return variantsByProduct.get(activeProductId) ?? [];
  }, [variantsByProduct, activeProductId]);

  const isBatchMode =
    selectedProductId !== null &&
    variantId === null &&
    productVariants.length > 1;

  const currentStockRecord = useMemo(() => {
    if (!variantId) return null;
    return branchStockMap.get(variantId) ?? null;
  }, [branchStockMap, variantId]);

  // Initialize drawer state ONLY when opening (so parent refreshes never clear search/inputs)
  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (!justOpened) return;

    setError(null);
    const resolvedBranch =
      branches.find((b) => b.id === defaultBranchId)?.id ??
      branches[0]?.id ??
      0;
    setBranchId(resolvedBranch ? String(resolvedBranch) : "");
    setSearch("");
    setMode(initialMode);
    setMovementType(
      initialMovementType ?? MODE_TYPES[initialMode][0]!.value,
    );
    setReason("");
    setBatchDrafts({});
    setFillAllQty("");

    if (initialVariantId) {
      const v = variants.find((item) => item.variantId === initialVariantId);
      setSelectedProductId(v?.productId ?? null);
      setVariantId(initialVariantId);
      setQtyText(initialMode === "subtract" ? "1" : "10");
      setUnitCostText(v && v.costPrice > 0 ? String(v.costPrice) : "");
      lastVariantSyncedRef.current = initialVariantId;
    } else {
      setSelectedProductId(null);
      setVariantId(null);
      setQtyText("");
      setUnitCostText("");
      lastVariantSyncedRef.current = null;
    }
  }, [
    open,
    defaultBranchId,
    branches,
    initialVariantId,
    initialMode,
    initialMovementType,
    variants,
  ]);

  // Fallback if branches finish loading right after drawer opens
  useEffect(() => {
    if (!open || branchId || branches.length === 0) return;
    const resolvedBranch =
      branches.find((b) => b.id === defaultBranchId)?.id ?? branches[0]?.id ?? 0;
    if (resolvedBranch) setBranchId(String(resolvedBranch));
  }, [open, branchId, branches, defaultBranchId]);

  // Sync reorder/bin/default cost when the active single variant or branch changes
  useEffect(() => {
    if (!open || !selectedVariant) return;
    const rec = branchStockMap.get(selectedVariant.variantId);
    setReorderText(rec ? String(rec.reorderPoint) : "5");
    setBinLocation(rec?.binLocation ?? "");
    if (lastVariantSyncedRef.current !== selectedVariant.variantId) {
      lastVariantSyncedRef.current = selectedVariant.variantId;
      setUnitCostText(
        selectedVariant.costPrice > 0 ? String(selectedVariant.costPrice) : "",
      );
    }
  }, [open, selectedVariant, branchStockMap]);

  const initBatchForProduct = (productId: number, prefillQty = "") => {
    const pVars = variantsByProduct.get(productId) ?? [];
    const nextDrafts: Record<number, BatchDraft> = {};
    for (const v of pVars) {
      nextDrafts[v.variantId] = {
        qtyText: prefillQty,
        unitCostText: v.costPrice > 0 ? String(v.costPrice) : "",
      };
    }
    setBatchDrafts(nextDrafts);
    setFillAllQty("");
    setSelectedProductId(productId);
    setVariantId(null);
    setReorderText("5");
    setBinLocation("");
  };

  const selectSingleVariant = (v: TrackedVariantMeta) => {
    setSelectedProductId(v.productId);
    setVariantId(v.variantId);
    lastVariantSyncedRef.current = v.variantId;
    setUnitCostText(v.costPrice > 0 ? String(v.costPrice) : "");
    if (!qtyText) {
      setQtyText(mode === "subtract" ? "1" : "10");
    }
  };

  const filteredProductGroups = useMemo<ProductGroupEntry[]>(() => {
    const grouped: ProductGroupEntry[] = [];
    const sortedProductIds = Array.from(variantsByProduct.keys()).sort(
      (a, b) => b - a,
    );

    for (const productId of sortedProductIds) {
      const allVars = variantsByProduct.get(productId) ?? [];
      if (allVars.length === 0) continue;
      const first = allVars[0]!;
      const matched = search.trim()
        ? allVars.filter((v) => matchesVariantSearch(v, search))
        : allVars;
      if (matched.length === 0) continue;

      grouped.push({
        productId,
        productName: first.productName,
        thumbnail: first.thumbnail,
        hasVariants: first.hasVariants || allVars.length > 1,
        unitShortName: first.unitShortName,
        allowDecimal: first.allowDecimal,
        allVariants: allVars,
        matchedVariants: matched,
      });
    }

    return grouped.slice(0, 40);
  }, [variantsByProduct, search]);

  const currentQty = currentStockRecord ? currentStockRecord.quantity : 0;
  const parsedQty = Number(qtyText);
  const validQty = qtyText.trim() !== "" && Number.isFinite(parsedQty) && parsedQty >= 0;

  const previewNextQty = (() => {
    if (!validQty) return currentQty;
    if (mode === "add") return Number((currentQty + parsedQty).toFixed(3));
    if (mode === "subtract") return Number((currentQty - parsedQty).toFixed(3));
    return Number(parsedQty.toFixed(3));
  })();

  // Batch summary & validation preview
  const batchQueuedRows = useMemo(() => {
    if (!isBatchMode) return [];
    const list: Array<{
      variant: TrackedVariantMeta;
      currentQty: number;
      inputQty: number;
      nextQty: number;
      unitCost: number | null;
      invalidReason: string | null;
    }> = [];

    for (const v of productVariants) {
      const draft = batchDrafts[v.variantId];
      const raw = draft?.qtyText.trim() ?? "";
      if (!raw) continue;

      const qty = Number(raw);
      const cur = branchStockMap.get(v.variantId)?.quantity ?? 0;
      let invalidReason: string | null = null;
      if (!Number.isFinite(qty) || qty < 0) {
        invalidReason = `Enter a valid quantity for ${v.variantTitle}.`;
      } else if (!v.allowDecimal && !Number.isInteger(qty)) {
        invalidReason = `${v.productName} · ${v.variantTitle} requires a whole number (${v.unitShortName}).`;
      } else if (mode !== "set" && qty === 0 && branchStockMap.has(v.variantId)) {
        invalidReason = `Quantity for ${v.variantTitle} must be greater than 0 (or leave blank to skip).`;
      }

      const nextQty =
        invalidReason !== null
          ? cur
          : mode === "add"
            ? Number((cur + qty).toFixed(3))
            : mode === "subtract"
              ? Number((cur - qty).toFixed(3))
              : Number(qty.toFixed(3));

      if (invalidReason === null && nextQty < 0) {
        invalidReason = `${v.variantTitle} cannot drop below 0 (current ${formatQty(cur, v.allowDecimal)}).`;
      }

      const costRaw = draft?.unitCostText.trim() ?? "";
      const unitCost = costRaw !== "" ? Number(costRaw) : null;
      if (
        invalidReason === null &&
        unitCost !== null &&
        (!Number.isFinite(unitCost) || unitCost < 0)
      ) {
        invalidReason = `Unit cost for ${v.variantTitle} must be 0 or greater.`;
      }

      list.push({
        variant: v,
        currentQty: cur,
        inputQty: qty,
        nextQty,
        unitCost,
        invalidReason,
      });
    }
    return list;
  }, [isBatchMode, productVariants, batchDrafts, branchStockMap, mode]);

  const handleModeChange = (nextMode: AdjustMode) => {
    setMode(nextMode);
    setMovementType(MODE_TYPES[nextMode][0]!.value);
    if (nextMode === "set" && selectedVariant) {
      setQtyText(String(currentQty));
    }
  };

  const handleScanEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const needle = search.trim().toLowerCase();
    if (!needle) return;

    const exact = variants.find(
      (v) =>
        (v.barcode ?? "").toLowerCase() === needle ||
        (v.sku ?? "").toLowerCase() === needle,
    );
    if (exact) {
      selectSingleVariant(exact);
      setSearch("");
      return;
    }

    if (filteredProductGroups.length === 1) {
      const onlyGroup = filteredProductGroups[0]!;
      if (onlyGroup.hasVariants && onlyGroup.allVariants.length > 1) {
        if (onlyGroup.matchedVariants.length === 1) {
          selectSingleVariant(onlyGroup.matchedVariants[0]!);
        } else {
          initBatchForProduct(onlyGroup.productId);
        }
      } else {
        selectSingleVariant(onlyGroup.allVariants[0]!);
      }
      setSearch("");
    }
  };

  const handleApplyFillAll = () => {
    const val = fillAllQty.trim();
    if (!val) return;
    setBatchDrafts((prev) => {
      const next = { ...prev };
      for (const v of productVariants) {
        next[v.variantId] = {
          qtyText: val,
          unitCostText:
            prev[v.variantId]?.unitCostText ??
            (v.costPrice > 0 ? String(v.costPrice) : ""),
        };
      }
      return next;
    });
  };

  const handleClearBatchQty = () => {
    setFillAllQty("");
    setBatchDrafts((prev) => {
      const next = { ...prev };
      for (const v of productVariants) {
        next[v.variantId] = {
          qtyText: "",
          unitCostText: prev[v.variantId]?.unitCostText ?? "",
        };
      }
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bId = Number(branchId);
    if (!bId) {
      setError("Select a branch.");
      return;
    }

    const parsedReorder = Number(reorderText || "5");
    if (!Number.isFinite(parsedReorder) || parsedReorder < 0) {
      setError("Reorder point must be 0 or greater.");
      return;
    }

    // Batch multi-variant submission
    if (isBatchMode) {
      if (batchQueuedRows.length === 0) {
        setError("Enter quantity for at least one variant to update.");
        return;
      }
      const firstInvalid = batchQueuedRows.find((r) => r.invalidReason);
      if (firstInvalid?.invalidReason) {
        setError(firstInvalid.invalidReason);
        return;
      }

      setSaving(true);
      setError(null);
      try {
        for (const item of batchQueuedRows) {
          await adjustVariantStock({
            orgId,
            branchId: bId,
            productId: item.variant.productId,
            variantId: item.variant.variantId,
            userId,
            mode,
            type: movementType,
            quantityInput: item.inputQty,
            reorderPoint: parsedReorder,
            binLocation,
            unitCost: item.unitCost,
            reason,
          });
        }
        const productName = productVariants[0]?.productName ?? "Product";
        toast.add({
          title: `Updated stock for ${batchQueuedRows.length} variant${batchQueuedRows.length === 1 ? "" : "s"} of ${productName}.`,
          type: "success",
        });
        onSaved();
        onOpenChange(false);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to update variant stock.",
        );
      } finally {
        setSaving(false);
      }
      return;
    }

    // Single variant submission
    if (!selectedVariant) {
      setError("Select a product or scan a SKU / barcode.");
      return;
    }
    if (!validQty) {
      setError("Enter a valid non-negative quantity.");
      return;
    }
    if (!selectedVariant.allowDecimal && !Number.isInteger(parsedQty)) {
      setError(
        `${selectedVariant.productName} uses "${selectedVariant.unitShortName}" which requires a whole number quantity.`,
      );
      return;
    }
    if (mode !== "set" && parsedQty === 0 && currentStockRecord) {
      setError("Quantity must be greater than 0 for stock addition or deduction.");
      return;
    }

    const parsedUnitCost =
      unitCostText.trim() !== "" ? Number(unitCostText) : null;
    if (
      parsedUnitCost !== null &&
      (!Number.isFinite(parsedUnitCost) || parsedUnitCost < 0)
    ) {
      setError("Unit cost must be a valid non-negative number.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const updated = await adjustVariantStock({
        orgId,
        branchId: bId,
        productId: selectedVariant.productId,
        variantId: selectedVariant.variantId,
        userId,
        mode,
        type: movementType,
        quantityInput: parsedQty,
        reorderPoint: parsedReorder,
        binLocation,
        unitCost: parsedUnitCost,
        reason,
      });

      const label = selectedVariant.hasVariants
        ? `${selectedVariant.productName} · ${selectedVariant.variantTitle}`
        : selectedVariant.productName;
      toast.add({
        title: `${label} stock updated to ${formatQty(updated.quantity, selectedVariant.allowDecimal)} ${selectedVariant.unitShortName}.`,
        type: "success",
      });
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update stock.");
    } finally {
      setSaving(false);
    }
  };

  const batchHasInvalid = batchQueuedRows.some((r) => r.invalidReason !== null);
  const submitDisabled =
    saving ||
    (isBatchMode
      ? batchQueuedRows.length === 0 || batchHasInvalid
      : !selectedVariant || !validQty || previewNextQty < 0);

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!saving) onOpenChange(next);
      }}
    >
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 p-0 sm:max-w-lg"
      >
        <SheetHeader className="border-b px-4 py-3.5 pr-12 sm:px-6 sm:py-4">
          <SheetTitle>Adjust Stock</SheetTitle>
          <SheetDescription>
            Record stock in, deductions, audit counts, or multi-variant restocks
            per branch.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <ScrollArea className="min-h-0 flex-1">
            <fieldset
              disabled={saving}
              className="flex min-w-0 flex-col gap-5 p-4 sm:p-6"
            >
              {error && (
                <Alert variant="destructive">
                  <AlertCircleIcon />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {/* Branch Select */}
              <div className="flex flex-col gap-1.5">
                <Label>Branch</Label>
                <Select
                  value={branchId}
                  onValueChange={(v) => setBranchId(v ?? "")}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      {branches.find((b) => String(b.id) === branchId)?.name ??
                        "Select branch"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {branches.map((b) => (
                      <SelectItem key={b.id} value={String(b.id)}>
                        {b.name}
                        {b.isMain ? " (Main)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Step 1: Product / Variant Picker OR Active Selection */}
              {isBatchMode ? (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted/60">
                        {productVariants[0]?.thumbnail ? (
                          <img
                            src={productVariants[0].thumbnail}
                            alt={productVariants[0].productName}
                            className="size-full object-cover"
                          />
                        ) : (
                          <Layers className="size-4 text-muted-foreground" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">
                          {productVariants[0]?.productName}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {productVariants.length} variants
                        </div>
                      </div>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 shrink-0 px-2 text-xs"
                      onClick={() => {
                        setSelectedProductId(null);
                        setVariantId(null);
                      }}
                    >
                      Change
                    </Button>
                  </div>

                  {/* Inline Quick Fill All */}
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min="0"
                      step={productVariants[0]?.allowDecimal ? "0.001" : "1"}
                      value={fillAllQty}
                      onChange={(e) => setFillAllQty(e.target.value)}
                      placeholder="Set qty for all..."
                      className="h-8 flex-1 text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={handleApplyFillAll}
                      disabled={!fillAllQty.trim()}
                    >
                      Apply All
                    </Button>
                    {batchQueuedRows.length > 0 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={handleClearBatchQty}
                      >
                        Clear
                      </Button>
                    )}
                  </div>

                  {/* Flat 1-line-per-variant list */}
                  <div className="divide-y border-y">
                    <div className="flex items-center justify-between gap-2 py-1.5 text-[11px] font-medium text-muted-foreground">
                      <span>Variant</span>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="w-[76px]">Qty</span>
                        <span className="w-[88px]">Cost ({currency})</span>
                      </div>
                    </div>

                    {productVariants.map((v) => {
                      const cur = branchStockMap.get(v.variantId)?.quantity ?? 0;
                      const draft = batchDrafts[v.variantId] ?? {
                        qtyText: "",
                        unitCostText:
                          v.costPrice > 0 ? String(v.costPrice) : "",
                      };
                      const rawQty = draft.qtyText.trim();
                      const qNum = Number(rawQty);
                      const hasNum =
                        rawQty !== "" && Number.isFinite(qNum) && qNum >= 0;
                      const nextQty = hasNum
                        ? mode === "add"
                          ? Number((cur + qNum).toFixed(3))
                          : mode === "subtract"
                            ? Number((cur - qNum).toFixed(3))
                            : Number(qNum.toFixed(3))
                        : cur;

                      return (
                        <div
                          key={v.variantId}
                          className="flex items-center justify-between gap-3 py-2.5"
                        >
                          <button
                            type="button"
                            onClick={() => selectSingleVariant(v)}
                            className="flex min-w-0 flex-1 flex-col text-left hover:opacity-80"
                            title="Focus this variant only"
                          >
                            <span className="truncate text-xs font-medium text-foreground">
                              {v.variantTitle}
                            </span>
                            <span className="mt-0.5 flex items-center gap-1.5 truncate font-mono text-[11px] text-muted-foreground">
                              <span>
                                {formatQty(cur, v.allowDecimal)}{" "}
                                {v.unitShortName}
                              </span>
                              {hasNum ? (
                                <>
                                  <ArrowRight className="size-3 shrink-0" />
                                  <span
                                    className={cn(
                                      "font-semibold",
                                      nextQty < 0
                                        ? "text-destructive"
                                        : "text-emerald-600 dark:text-emerald-400",
                                    )}
                                  >
                                    {formatQty(nextQty, v.allowDecimal)}{" "}
                                    {v.unitShortName}
                                  </span>
                                </>
                              ) : (
                                v.sku && (
                                  <span className="truncate">· {v.sku}</span>
                                )
                              )}
                            </span>
                          </button>

                          <div className="flex shrink-0 items-center gap-2">
                            <Input
                              type="number"
                              min="0"
                              step={v.allowDecimal ? "0.001" : "1"}
                              placeholder="0"
                              value={draft.qtyText}
                              onChange={(e) =>
                                setBatchDrafts((prev) => ({
                                  ...prev,
                                  [v.variantId]: {
                                    qtyText: e.target.value,
                                    unitCostText:
                                      prev[v.variantId]?.unitCostText ??
                                      (v.costPrice > 0
                                        ? String(v.costPrice)
                                        : ""),
                                  },
                                }))
                              }
                              className="h-8 w-[76px] font-mono text-xs"
                            />
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder="Cost"
                              value={draft.unitCostText}
                              onChange={(e) =>
                                setBatchDrafts((prev) => ({
                                  ...prev,
                                  [v.variantId]: {
                                    qtyText: prev[v.variantId]?.qtyText ?? "",
                                    unitCostText: e.target.value,
                                  },
                                }))
                              }
                              className="h-8 w-[88px] font-mono text-xs"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : selectedVariant ? (
                <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/40 px-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted/70">
                      {selectedVariant.variantImage ||
                      selectedVariant.thumbnail ? (
                        <img
                          src={
                            selectedVariant.variantImage ??
                            selectedVariant.thumbnail!
                          }
                          alt={selectedVariant.productName}
                          className="size-full object-cover"
                        />
                      ) : (
                        <Package className="size-4 text-muted-foreground" />
                      )}
                    </div>
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate text-sm font-medium">
                        {selectedVariant.productName}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">
                        {selectedVariant.hasVariants
                          ? selectedVariant.variantTitle
                          : "Single product"}
                        {selectedVariant.sku
                          ? ` · ${selectedVariant.sku}`
                          : ""}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {productVariants.length > 1 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs"
                        onClick={() =>
                          initBatchForProduct(
                            selectedVariant.productId,
                            qtyText,
                          )
                        }
                      >
                        <Layers data-icon="inline-start" className="size-3" />
                        All ({productVariants.length})
                      </Button>
                    )}
                    {!initialVariantId && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs"
                        onClick={() => {
                          setSelectedProductId(null);
                          setVariantId(null);
                        }}
                      >
                        Change
                      </Button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <Label>Product / Variant / Barcode Scan</Label>
                  <div className="relative">
                    <ScanBarcode className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      onKeyDown={handleScanEnter}
                      placeholder="Scan barcode or search product name, variant, SKU..."
                      className="pl-8"
                      autoFocus
                    />
                  </div>
                  <div className="flex max-h-64 flex-col divide-y overflow-y-auto border-y">
                    {filteredProductGroups.length === 0 ? (
                      <div className="py-6 text-center text-xs text-muted-foreground">
                        {variants.length === 0
                          ? "No tracked products found. Enable inventory tracking on physical products to stock them."
                          : "No tracked products matched your search."}
                      </div>
                    ) : (
                      filteredProductGroups.map((group) => {
                        const totalBranchQty = group.allVariants.reduce(
                          (sum, v) =>
                            sum +
                            (branchStockMap.get(v.variantId)?.quantity ?? 0),
                          0,
                        );
                        const isMulti =
                          group.hasVariants && group.allVariants.length > 1;

                        return (
                          <div
                            key={group.productId}
                            className="flex flex-col gap-1.5 py-2.5 transition-colors"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                if (isMulti) {
                                  initBatchForProduct(group.productId);
                                } else {
                                  selectSingleVariant(group.allVariants[0]!);
                                }
                              }}
                              className="flex w-full items-center justify-between gap-2 text-left hover:opacity-85"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted/60">
                                  {group.thumbnail ? (
                                    <img
                                      src={group.thumbnail}
                                      alt={group.productName}
                                      className="size-full object-cover"
                                    />
                                  ) : (
                                    <Package className="size-3.5 text-muted-foreground" />
                                  )}
                                </div>
                                <div className="flex min-w-0 flex-col">
                                  <span className="truncate text-xs font-medium text-foreground">
                                    {group.productName}
                                  </span>
                                  <span className="truncate font-mono text-[11px] text-muted-foreground">
                                    {isMulti
                                      ? `${group.allVariants.length} variants`
                                      : group.allVariants[0]?.sku ||
                                        group.allVariants[0]?.barcode ||
                                        "Single product"}
                                  </span>
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-1.5">
                                <Badge
                                  variant="secondary"
                                  className="font-mono text-[11px]"
                                >
                                  {formatQty(totalBranchQty, group.allowDecimal)}{" "}
                                  {group.unitShortName}
                                </Badge>
                                {isMulti && (
                                  <ChevronRight className="size-3.5 text-muted-foreground" />
                                )}
                              </div>
                            </button>

                            {isMulti && (
                              <div className="flex flex-wrap gap-1.5 pl-10">
                                {(search.trim()
                                  ? group.matchedVariants
                                  : group.allVariants.slice(0, 6)
                                ).map((v) => {
                                  const qty =
                                    branchStockMap.get(v.variantId)?.quantity ??
                                    0;
                                  return (
                                    <button
                                      key={v.variantId}
                                      type="button"
                                      onClick={() => selectSingleVariant(v)}
                                      className="inline-flex items-center gap-1 rounded-md bg-muted/60 px-2 py-0.5 text-[11px] transition-colors hover:bg-muted"
                                    >
                                      <span className="max-w-[120px] truncate font-medium">
                                        {v.variantTitle}
                                      </span>
                                      <span className="font-mono text-[10px] text-muted-foreground">
                                        {formatQty(qty, v.allowDecimal)}
                                      </span>
                                    </button>
                                  );
                                })}
                                {!search.trim() &&
                                  group.allVariants.length > 6 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        initBatchForProduct(group.productId)
                                      }
                                      className="rounded-md px-1.5 py-0.5 text-[11px] font-medium text-primary hover:underline"
                                    >
                                      +{group.allVariants.length - 6} more
                                    </button>
                                  )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* Operation Mode */}
              <div className="flex flex-col gap-2">
                <Label>Adjustment Action</Label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { key: "add", label: "Stock In", icon: Plus },
                    { key: "subtract", label: "Deduct", icon: Minus },
                    { key: "set", label: "Set Count", icon: SlidersHorizontal },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    const active = mode === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => handleModeChange(opt.key as AdjustMode)}
                        className={cn(
                          "flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors",
                          active
                            ? "border-primary bg-primary/10 text-primary"
                            : "bg-card text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <Icon className="size-3.5" />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Single-variant Quantity & Movement Type OR Batch Movement Type */}
              {!isBatchMode ? (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="inv-qty">
                        {mode === "set" ? "New On-Hand Qty" : "Quantity"}
                        {selectedVariant
                          ? ` (${selectedVariant.unitShortName})`
                          : ""}
                      </Label>
                      <Input
                        id="inv-qty"
                        type="number"
                        min="0"
                        step={selectedVariant?.allowDecimal ? "0.001" : "1"}
                        value={qtyText}
                        onChange={(e) => setQtyText(e.target.value)}
                        placeholder="0"
                        required
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label>Movement Type</Label>
                      <Select
                        value={movementType}
                        onValueChange={(v) =>
                          setMovementType(
                            (v as InventoryMovementType) ?? "stock_in",
                          )
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue>
                            {MODE_TYPES[mode].find(
                              (t) => t.value === movementType,
                            )?.label ?? movementType}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {MODE_TYPES[mode].map((t) => (
                            <SelectItem key={t.value} value={t.value}>
                              {t.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* Stock Preview */}
                  {selectedVariant && (
                    <div className="flex items-center justify-between rounded-lg bg-muted/40 px-3.5 py-2.5 text-xs">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-muted-foreground">Current</span>
                        <span className="font-mono text-sm font-semibold">
                          {formatQty(currentQty, selectedVariant.allowDecimal)}{" "}
                          {selectedVariant.unitShortName}
                        </span>
                      </div>
                      <ArrowRight className="size-4 text-muted-foreground" />
                      <div className="flex flex-col items-end gap-0.5">
                        <span className="text-muted-foreground">
                          After update
                        </span>
                        <span
                          className={cn(
                            "font-mono text-sm font-semibold",
                            previewNextQty < 0
                              ? "text-destructive"
                              : previewNextQty <= Number(reorderText || 5)
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-emerald-600 dark:text-emerald-400",
                          )}
                        >
                          {formatQty(
                            previewNextQty,
                            selectedVariant.allowDecimal,
                          )}{" "}
                          {selectedVariant.unitShortName}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="inv-reorder">Reorder Alert At</Label>
                      <Input
                        id="inv-reorder"
                        type="number"
                        min="0"
                        step={selectedVariant?.allowDecimal ? "0.001" : "1"}
                        value={reorderText}
                        onChange={(e) => setReorderText(e.target.value)}
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="inv-cost">Unit Cost ({currency})</Label>
                      <Input
                        id="inv-cost"
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="Optional"
                        value={unitCostText}
                        onChange={(e) => setUnitCostText(e.target.value)}
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="inv-bin">Bin / Shelf</Label>
                      <Input
                        id="inv-bin"
                        placeholder="e.g. A-12"
                        value={binLocation}
                        onChange={(e) => setBinLocation(e.target.value)}
                      />
                    </div>
                  </div>
                </>
              ) : (
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="flex flex-col gap-1.5">
                    <Label>Movement Type</Label>
                    <Select
                      value={movementType}
                      onValueChange={(v) =>
                        setMovementType(
                          (v as InventoryMovementType) ?? "stock_in",
                        )
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>
                          {MODE_TYPES[mode].find((t) => t.value === movementType)
                            ?.label ?? movementType}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {MODE_TYPES[mode].map((t) => (
                          <SelectItem key={t.value} value={t.value}>
                            {t.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="inv-reorder-batch">Reorder Alert At</Label>
                    <Input
                      id="inv-reorder-batch"
                      type="number"
                      min="0"
                      step={productVariants[0]?.allowDecimal ? "0.001" : "1"}
                      value={reorderText}
                      onChange={(e) => setReorderText(e.target.value)}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="inv-bin-batch">Bin / Shelf</Label>
                    <Input
                      id="inv-bin-batch"
                      placeholder="e.g. A-12"
                      value={binLocation}
                      onChange={(e) => setBinLocation(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-2">
                <Label htmlFor="inv-reason">Reason / Reference Note</Label>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_REASONS[mode].map((preset) => {
                    const active = reason.trim() === preset.label;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setReason(preset.label);
                          if (preset.type) setMovementType(preset.type);
                        }}
                        className={cn(
                          "rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors",
                          active
                            ? "bg-primary/15 text-primary"
                            : "bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground",
                        )}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
                <Textarea
                  id="inv-reason"
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Optional invoice #, supplier delivery, or recount note..."
                />
              </div>
            </fieldset>
          </ScrollArea>

          <SheetFooter className="flex-row flex-wrap items-center justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitDisabled}>
              {saving && (
                <Loader2 data-icon="inline-start" className="animate-spin" />
              )}
              {isBatchMode && batchQueuedRows.length > 0
                ? `Save ${batchQueuedRows.length} Variant${batchQueuedRows.length === 1 ? "" : "s"}`
                : "Save Stock Update"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
