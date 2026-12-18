import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircleIcon,
  AlertTriangle,
  Loader2,
  Package,
  Plus,
  ScanBarcode,
  Trash2,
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
import { bulkReceiveStock } from "../lib/inventoryData";
import {
  formatMoney,
  formatQty,
  matchesVariantSearch,
  type BranchOption,
  type InventoryStockRow,
  type TrackedVariantMeta,
} from "../lib/inventoryUtils";

type ReceiveType = "stock_in" | "opening" | "return";

type ReceiveLine = {
  productId: number;
  variantId: number;
  quantity: string;
  unitCost: string;
};

export function BulkReceiveDrawer({
  open,
  orgId,
  userId,
  currency,
  defaultBranchId,
  branches,
  variants,
  stocks,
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
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [branchId, setBranchId] = useState("");
  const [receiveType, setReceiveType] = useState<ReceiveType>("stock_in");
  const [search, setSearch] = useState("");
  const [lines, setLines] = useState<ReceiveLine[]>([]);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wasOpenRef = useRef(false);

  const variantMap = useMemo(
    () => new Map(variants.map((v) => [v.variantId, v])),
    [variants],
  );

  const branchStockMap = useMemo(() => {
    const bId = Number(branchId);
    const map = new Map<number, InventoryStockRow>();
    if (!bId) return map;
    for (const s of stocks) {
      if (s.branchId === bId) map.set(s.variantId, s);
    }
    return map;
  }, [stocks, branchId]);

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
    setReceiveType("stock_in");
    setSearch("");
    setLines([]);
    setNote("");
  }, [open, defaultBranchId, branches]);

  const matchedVariants = useMemo(() => {
    const used = new Set(lines.map((l) => l.variantId));
    return variants
      .filter((v) => !used.has(v.variantId))
      .filter((v) => (search.trim() ? matchesVariantSearch(v, search) : true))
      .sort((a, b) => b.productId - a.productId)
      .slice(0, 30);
  }, [variants, lines, search]);

  const lowStockVariants = useMemo(() => {
    return variants.filter((v) => {
      const rec = branchStockMap.get(v.variantId);
      const qty = rec ? rec.quantity : 0;
      const reorder = rec ? rec.reorderPoint : 5;
      return qty <= reorder;
    });
  }, [variants, branchStockMap]);

  const addOrIncrementLine = (v: TrackedVariantMeta) => {
    setLines((prev) => {
      const idx = prev.findIndex((l) => l.variantId === v.variantId);
      if (idx >= 0) {
        return prev.map((l, i) =>
          i === idx
            ? {
                ...l,
                quantity: String(Number(l.quantity || "0") + 1),
              }
            : l,
        );
      }
      return [
        ...prev,
        {
          productId: v.productId,
          variantId: v.variantId,
          quantity: "1",
          unitCost: v.costPrice > 0 ? String(v.costPrice) : "",
        },
      ];
    });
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
      addOrIncrementLine(exact);
      setSearch("");
      return;
    }

    if (matchedVariants.length === 1) {
      addOrIncrementLine(matchedVariants[0]!);
      setSearch("");
    }
  };

  const handleLoadLowStock = () => {
    const existing = new Set(lines.map((l) => l.variantId));
    const additions: ReceiveLine[] = [];
    for (const v of lowStockVariants) {
      if (existing.has(v.variantId)) continue;
      const rec = branchStockMap.get(v.variantId);
      const qty = rec ? rec.quantity : 0;
      const reorder = rec ? rec.reorderPoint : 5;
      const suggested = Math.max(1, Math.ceil(reorder * 2 - qty));
      additions.push({
        productId: v.productId,
        variantId: v.variantId,
        quantity: String(suggested),
        unitCost: v.costPrice > 0 ? String(v.costPrice) : "",
      });
    }
    if (additions.length === 0) {
      toast.add({
        title: "All low-stock items are already in the list.",
        type: "info",
      });
      return;
    }
    setLines((prev) => [...prev, ...additions]);
    toast.add({
      title: `Added ${additions.length} low-stock item${additions.length === 1 ? "" : "s"}.`,
      type: "success",
    });
  };

  const totals = useMemo(() => {
    let totalUnits = 0;
    let totalCost = 0;
    for (const l of lines) {
      const q = Number(l.quantity);
      const c = Number(l.unitCost);
      if (Number.isFinite(q) && q > 0) {
        totalUnits += q;
        if (Number.isFinite(c) && c > 0) totalCost += q * c;
      }
    }
    return {
      totalUnits: Number(totalUnits.toFixed(3)),
      totalCost: Number(totalCost.toFixed(2)),
    };
  }, [lines]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bId = Number(branchId);
    if (!bId) {
      setError("Select a destination branch.");
      return;
    }
    if (lines.length === 0) {
      setError("Add at least one item to receive.");
      return;
    }

    const parsedItems: {
      productId: number;
      variantId: number;
      quantity: number;
      unitCost: number | null;
    }[] = [];

    for (const line of lines) {
      const v = variantMap.get(line.variantId);
      const qty = Number(line.quantity);
      if (!Number.isFinite(qty) || qty <= 0) {
        setError(
          `Enter a positive quantity for ${v?.productName ?? "item"}.`,
        );
        return;
      }
      if (v && !v.allowDecimal && !Number.isInteger(qty)) {
        setError(`${v.productName} requires a whole number quantity.`);
        return;
      }
      const cost =
        line.unitCost.trim() !== "" ? Number(line.unitCost) : null;
      if (cost !== null && (!Number.isFinite(cost) || cost < 0)) {
        setError(`Enter a valid cost for ${v?.productName ?? "item"}.`);
        return;
      }
      parsedItems.push({
        productId: line.productId,
        variantId: line.variantId,
        quantity: qty,
        unitCost: cost,
      });
    }

    setSaving(true);
    setError(null);
    try {
      await bulkReceiveStock({
        orgId,
        branchId: bId,
        userId,
        type: receiveType,
        reason: note.trim() || "Bulk stock receive",
        items: parsedItems,
      });
      toast.add({
        title: `Received ${parsedItems.length} item${parsedItems.length === 1 ? "" : "s"} (+${totals.totalUnits} units).`,
        type: "success",
      });
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to receive stock.",
      );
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
        className="flex w-full flex-col gap-0 p-0 sm:max-w-xl"
      >
        <SheetHeader className="border-b px-4 py-3.5 pr-12 sm:px-6 sm:py-4">
          <SheetTitle>Bulk Stock Receive</SheetTitle>
          <SheetDescription>
            Receive a multi-product supplier invoice or restock all low-stock
            items in one batch.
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

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label>Branch</Label>
                  <Select
                    value={branchId}
                    onValueChange={(v) => setBranchId(v ?? "")}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {branches.find((b) => String(b.id) === branchId)
                          ?.name ?? "Select branch"}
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

                <div className="flex flex-col gap-1.5">
                  <Label>Receive Type</Label>
                  <Select
                    value={receiveType}
                    onValueChange={(v) =>
                      setReceiveType((v as ReceiveType) ?? "stock_in")
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {receiveType === "stock_in"
                          ? "Purchase / Stock In"
                          : receiveType === "opening"
                            ? "Opening Stock"
                            : "Customer Return"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="stock_in">
                        Purchase / Stock In
                      </SelectItem>
                      <SelectItem value="opening">Opening Stock</SelectItem>
                      <SelectItem value="return">Customer Return</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Queued Receive Items */}
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label>Items to Receive ({lines.length})</Label>
                  {lowStockVariants.length > 0 && (
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={handleLoadLowStock}
                    >
                      <AlertTriangle data-icon="inline-start" />
                      Load Low-Stock ({lowStockVariants.length})
                    </Button>
                  )}
                </div>

                {lines.length > 0 && (
                  <div className="divide-y border-y">
                    <div className="flex items-center justify-between gap-2 py-1.5 text-[11px] font-medium text-muted-foreground">
                      <span>Product / Variant</span>
                      <div className="flex shrink-0 items-center gap-2 pr-7">
                        <span className="w-18">Qty</span>
                        <span className="w-22">Cost ({currency})</span>
                      </div>
                    </div>

                    {lines.map((line) => {
                      const v = variantMap.get(line.variantId);
                      const cur =
                        branchStockMap.get(line.variantId)?.quantity ?? 0;
                      return (
                        <div
                          key={line.variantId}
                          className="flex items-center justify-between gap-2.5 py-2.5"
                        >
                          <div className="flex min-w-0 flex-1 flex-col">
                            <span className="truncate text-xs font-medium">
                              {v?.productName ?? `Product #${line.productId}`}
                              {v?.hasVariants ? ` · ${v.variantTitle}` : ""}
                            </span>
                            <span className="truncate font-mono text-[11px] text-muted-foreground">
                              Now: {formatQty(cur, v?.allowDecimal)}{" "}
                              {v?.unitShortName ?? "pcs"}
                              {v?.sku ? ` · ${v.sku}` : ""}
                            </span>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <Input
                              type="number"
                              min={v?.allowDecimal ? "0.001" : "1"}
                              step={v?.allowDecimal ? "0.001" : "1"}
                              value={line.quantity}
                              onChange={(e) =>
                                setLines((prev) =>
                                  prev.map((l) =>
                                    l.variantId === line.variantId
                                      ? { ...l, quantity: e.target.value }
                                      : l,
                                  ),
                                )
                              }
                              className="h-8 w-18 font-mono text-xs"
                            />
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder="Cost"
                              value={line.unitCost}
                              onChange={(e) =>
                                setLines((prev) =>
                                  prev.map((l) =>
                                    l.variantId === line.variantId
                                      ? { ...l, unitCost: e.target.value }
                                      : l,
                                  ),
                                )
                              }
                              className="h-8 w-22 font-mono text-xs"
                            />
                            <Button
                              type="button"
                              size="icon-xs"
                              variant="ghost"
                              aria-label="Remove line"
                              onClick={() =>
                                setLines((prev) =>
                                  prev.filter(
                                    (l) => l.variantId !== line.variantId,
                                  ),
                                )
                              }
                              className="text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}

                    <div className="flex items-center justify-between py-2 text-xs">
                      <span className="text-muted-foreground">
                        Total receiving
                      </span>
                      <span className="font-mono font-semibold">
                        +{totals.totalUnits} units ·{" "}
                        {formatMoney(totals.totalCost, currency)}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Scan / Search Picker */}
              <div className="flex flex-col gap-2">
                <Label>Scan Barcode or Search Products</Label>
                <div className="relative">
                  <ScanBarcode className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={handleScanEnter}
                    placeholder="Scan barcode (+1) or search name, variant, SKU..."
                    className="pl-8"
                  />
                </div>
                <div className="flex max-h-52 flex-col divide-y overflow-y-auto border-y">
                  {matchedVariants.length === 0 ? (
                    <div className="py-5 text-center text-xs text-muted-foreground">
                      No matching products found.
                    </div>
                  ) : (
                    matchedVariants.map((v) => {
                      const cur = branchStockMap.get(v.variantId)?.quantity ?? 0;
                      return (
                        <button
                          key={v.variantId}
                          type="button"
                          onClick={() => addOrIncrementLine(v)}
                          className="flex items-center justify-between gap-2.5 py-2 text-left transition-colors hover:bg-muted/40"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded bg-muted/60">
                              {v.variantImage || v.thumbnail ? (
                                <img
                                  src={v.variantImage ?? v.thumbnail!}
                                  alt={v.productName}
                                  className="size-full object-cover"
                                />
                              ) : (
                                <Package className="size-3.5 text-muted-foreground" />
                              )}
                            </div>
                            <div className="flex min-w-0 flex-col">
                              <span className="truncate text-xs font-medium">
                                {v.productName}
                                {v.hasVariants ? ` · ${v.variantTitle}` : ""}
                              </span>
                              <span className="truncate font-mono text-[11px] text-muted-foreground">
                                {v.sku || v.barcode || "No SKU"}
                              </span>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <Badge
                              variant="secondary"
                              className="font-mono text-[11px]"
                            >
                              {formatQty(cur, v.allowDecimal)} {v.unitShortName}
                            </Badge>
                            <Plus className="size-3.5 text-muted-foreground" />
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="bulk-note">Supplier / Invoice Reference</Label>
                <Textarea
                  id="bulk-note"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Supplier ABC · Invoice #INV-2041"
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
            <Button type="submit" disabled={saving || lines.length === 0}>
              {saving && (
                <Loader2 data-icon="inline-start" className="animate-spin" />
              )}
              Receive {lines.length > 0 ? `(${lines.length})` : "Stock"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
