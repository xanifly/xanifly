import { useEffect, useMemo, useState } from "react";
import {
  AlertCircleIcon,
  ArrowRight,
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
  type BranchOption,
  type InventoryStockRow,
  type TrackedVariantMeta,
} from "../lib/inventoryUtils";

type AdjustMode = "add" | "subtract" | "set";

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
  const [variantId, setVariantId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [mode, setMode] = useState<AdjustMode>("add");
  const [movementType, setMovementType] =
    useState<InventoryMovementType>("stock_in");
  const [qtyText, setQtyText] = useState("10");
  const [reorderText, setReorderText] = useState("5");
  const [binLocation, setBinLocation] = useState("");
  const [unitCostText, setUnitCostText] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedVariant = useMemo(
    () => variants.find((v) => v.variantId === variantId) ?? null,
    [variants, variantId],
  );

  const currentStockRecord = useMemo(() => {
    const bId = Number(branchId);
    if (!bId || !variantId) return null;
    return (
      stocks.find((s) => s.branchId === bId && s.variantId === variantId) ??
      null
    );
  }, [stocks, branchId, variantId]);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const resolvedBranch =
      branches.find((b) => b.id === defaultBranchId)?.id ??
      branches[0]?.id ??
      0;
    setBranchId(resolvedBranch ? String(resolvedBranch) : "");
    setVariantId(initialVariantId ?? null);
    setSearch("");
    setMode(initialMode);
    setMovementType(
      initialMovementType ?? MODE_TYPES[initialMode][0]!.value,
    );
    setQtyText(initialVariantId ? (initialMode === "subtract" ? "1" : "10") : "");
    setReason("");

    if (initialVariantId) {
      const v = variants.find((item) => item.variantId === initialVariantId);
      setUnitCostText(
        v && v.costPrice > 0 ? String(v.costPrice) : "",
      );
    } else {
      setUnitCostText("");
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

  useEffect(() => {
    if (!open) return;
    setReorderText(
      currentStockRecord ? String(currentStockRecord.reorderPoint) : "5",
    );
    setBinLocation(currentStockRecord?.binLocation ?? "");
    if (selectedVariant && unitCostText === "" && selectedVariant.costPrice > 0) {
      setUnitCostText(String(selectedVariant.costPrice));
    }
  }, [open, currentStockRecord, selectedVariant, unitCostText]);

  const filteredVariants = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const list = needle
      ? variants.filter(
          (v) =>
            v.productName.toLowerCase().includes(needle) ||
            v.variantTitle.toLowerCase().includes(needle) ||
            (v.sku ?? "").toLowerCase().includes(needle) ||
            (v.barcode ?? "").toLowerCase().includes(needle),
        )
      : variants;
    return list.slice(0, 12);
  }, [variants, search]);

  const currentQty = currentStockRecord ? currentStockRecord.quantity : 0;
  const parsedQty = Number(qtyText);
  const validQty = Number.isFinite(parsedQty) && parsedQty >= 0;

  const previewNextQty = (() => {
    if (!validQty) return currentQty;
    if (mode === "add") return Number((currentQty + parsedQty).toFixed(3));
    if (mode === "subtract") return Number((currentQty - parsedQty).toFixed(3));
    return Number(parsedQty.toFixed(3));
  })();

  const handleModeChange = (nextMode: AdjustMode) => {
    setMode(nextMode);
    setMovementType(MODE_TYPES[nextMode][0]!.value);
    if (nextMode === "set") {
      setQtyText(String(currentQty));
    }
  };

  const handleScanEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const needle = search.trim().toLowerCase();
    if (!needle) return;
    const exact =
      variants.find(
        (v) =>
          (v.barcode ?? "").toLowerCase() === needle ||
          (v.sku ?? "").toLowerCase() === needle,
      ) ?? filteredVariants[0];
    if (exact) {
      setVariantId(exact.variantId);
      setUnitCostText(exact.costPrice > 0 ? String(exact.costPrice) : "");
      setSearch("");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bId = Number(branchId);
    if (!bId) {
      setError("Select a branch.");
      return;
    }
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

    const parsedReorder = Number(reorderText || "5");
    if (!Number.isFinite(parsedReorder) || parsedReorder < 0) {
      setError("Reorder point must be 0 or greater.");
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

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!saving) onOpenChange(next);
      }}
    >
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 p-0 sm:max-w-lg data-[side=right]:sm:max-w-lg"
      >
        <SheetHeader className="border-b px-6 py-4">
          <SheetTitle>Adjust Stock</SheetTitle>
          <SheetDescription>
            Record stock in, write-offs, audit counts, or reorder levels per
            branch.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <ScrollArea className="min-h-0 flex-1">
            <fieldset disabled={saving} className="flex flex-col gap-5 p-6">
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

              {/* Variant Picker / Selected Item */}
              {selectedVariant ? (
                <div className="flex items-center justify-between gap-3 rounded-xl border bg-card p-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted/40">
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
                        {selectedVariant.sku ? ` · ${selectedVariant.sku}` : ""}
                      </span>
                    </div>
                  </div>
                  {!initialVariantId && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 shrink-0 px-2 text-xs"
                      onClick={() => setVariantId(null)}
                    >
                      Change
                    </Button>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <Label>Product / Barcode Scan</Label>
                  <div className="relative">
                    <ScanBarcode className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      onKeyDown={handleScanEnter}
                      placeholder="Scan barcode or search name / SKU..."
                      className="pl-8"
                      autoFocus
                    />
                  </div>
                  <div className="flex max-h-48 flex-col divide-y overflow-y-auto rounded-xl border bg-card">
                    {filteredVariants.length === 0 ? (
                      <div className="p-4 text-center text-xs text-muted-foreground">
                        No tracked products matched.
                      </div>
                    ) : (
                      filteredVariants.map((v) => {
                        const rec = stocks.find(
                          (s) =>
                            s.branchId === Number(branchId) &&
                            s.variantId === v.variantId,
                        );
                        const qty = rec ? rec.quantity : 0;
                        return (
                          <button
                            key={v.variantId}
                            type="button"
                            onClick={() => {
                              setVariantId(v.variantId);
                              setUnitCostText(
                                v.costPrice > 0 ? String(v.costPrice) : "",
                              );
                            }}
                            className="flex items-center justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-muted/50"
                          >
                            <div className="flex min-w-0 flex-col">
                              <span className="truncate text-xs font-medium">
                                {v.productName}
                                {v.hasVariants ? ` · ${v.variantTitle}` : ""}
                              </span>
                              <span className="truncate font-mono text-[11px] text-muted-foreground">
                                {v.sku || v.barcode || "No SKU"}
                              </span>
                            </div>
                            <Badge variant="secondary" className="shrink-0 font-mono text-[11px]">
                              {formatQty(qty, v.allowDecimal)} {v.unitShortName}
                            </Badge>
                          </button>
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

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="inv-qty">
                    {mode === "set" ? "New On-Hand Qty" : "Quantity"}
                    {selectedVariant ? ` (${selectedVariant.unitShortName})` : ""}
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
                      setMovementType((v as InventoryMovementType) ?? "stock_in")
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
              </div>

              {/* Stock Preview */}
              {selectedVariant && (
                <div className="flex items-center justify-between rounded-xl border bg-muted/30 px-4 py-3 text-xs">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-muted-foreground">Current</span>
                    <span className="font-mono text-sm font-semibold">
                      {formatQty(currentQty, selectedVariant.allowDecimal)}{" "}
                      {selectedVariant.unitShortName}
                    </span>
                  </div>
                  <ArrowRight className="size-4 text-muted-foreground" />
                  <div className="flex flex-col items-end gap-0.5">
                    <span className="text-muted-foreground">After update</span>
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
                      {formatQty(previewNextQty, selectedVariant.allowDecimal)}{" "}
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
                          "rounded-md border px-2 py-1 text-[11px] font-medium transition-colors",
                          active
                            ? "border-primary bg-primary/10 text-primary"
                            : "bg-card text-muted-foreground hover:text-foreground",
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

          <SheetFooter className="flex-row items-center justify-end gap-2 border-t px-6 py-4">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving || previewNextQty < 0}>
              {saving && (
                <Loader2 data-icon="inline-start" className="animate-spin" />
              )}
              Save Stock Update
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
