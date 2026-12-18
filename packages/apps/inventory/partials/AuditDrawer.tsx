import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircleIcon,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  ScanBarcode,
  XCircle,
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
import {
  cancelStockAudit,
  completeStockAudit,
  createStockAudit,
  saveStockAuditCounts,
} from "../lib/inventoryData";
import {
  AUDIT_STATUS_META,
  formatDateTime,
  formatMoney,
  formatQty,
  matchesVariantSearch,
  type BranchOption,
  type InventoryStockRow,
  type StockAuditItemRow,
  type StockAuditRow,
  type TrackedVariantMeta,
} from "../lib/inventoryUtils";

type ScopeOption = "all" | "low_only" | `cat:${number}`;

type LocalCountEntry = {
  itemId?: number;
  productId: number;
  variantId: number;
  expectedQty: number;
  countedText: string;
  unitCost: number;
};

export function AuditDrawer({
  open,
  orgId,
  userId,
  currency,
  defaultBranchId,
  branches,
  categories,
  variants,
  stocks,
  audit,
  auditItems,
  canAdjust,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  orgId: number;
  userId: number;
  currency: string;
  defaultBranchId: number;
  branches: readonly BranchOption[];
  categories: readonly { id: number; name: string }[];
  variants: readonly TrackedVariantMeta[];
  stocks: readonly InventoryStockRow[];
  audit: StockAuditRow | null;
  auditItems: readonly StockAuditItemRow[];
  canAdjust: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [branchId, setBranchId] = useState("");
  const [scope, setScope] = useState<ScopeOption>("all");
  const [startBlank, setStartBlank] = useState(false);
  const [note, setNote] = useState("");
  const [scanQuery, setScanQuery] = useState("");
  const [entries, setEntries] = useState<LocalCountEntry[]>([]);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const wasOpenRef = useRef(false);

  const branchMap = useMemo(
    () => new Map(branches.map((b) => [b.id, b])),
    [branches],
  );
  const variantMap = useMemo(
    () => new Map(variants.map((v) => [v.variantId, v])),
    [variants],
  );

  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (!justOpened) return;

    setError(null);
    setScanQuery("");
    if (audit) {
      setBranchId(String(audit.branchId));
      setNote(audit.note ?? "");
      setEntries(
        auditItems.map((it) => ({
          itemId: it.id,
          productId: it.productId,
          variantId: it.variantId,
          expectedQty: it.expectedQty,
          countedText:
            it.countedQty !== null && it.countedQty !== undefined
              ? String(it.countedQty)
              : "",
          unitCost: it.unitCost,
        })),
      );
    } else {
      const resolvedBranch =
        branches.find((b) => b.id === defaultBranchId)?.id ??
        branches[0]?.id ??
        0;
      setBranchId(resolvedBranch ? String(resolvedBranch) : "");
      setScope("all");
      setStartBlank(false);
      setNote("");
      setEntries([]);
    }
  }, [open, audit, auditItems, branches, defaultBranchId]);

  const branchStockMap = useMemo(() => {
    const bId = Number(branchId);
    const map = new Map<number, InventoryStockRow>();
    if (!bId) return map;
    for (const s of stocks) {
      if (s.branchId === bId) map.set(s.variantId, s);
    }
    return map;
  }, [stocks, branchId]);

  const previewNewScopeCount = useMemo(() => {
    if (audit || startBlank) return 0;
    return variants.filter((v) => {
      if (scope === "low_only") {
        const rec = branchStockMap.get(v.variantId);
        const qty = rec ? rec.quantity : 0;
        const reorder = rec ? rec.reorderPoint : 5;
        return qty <= reorder;
      }
      if (scope.startsWith("cat:")) {
        return v.categoryId === Number(scope.slice(4));
      }
      return true;
    }).length;
  }, [audit, startBlank, variants, scope, branchStockMap]);

  const filteredEntries = useMemo(() => {
    if (!scanQuery.trim()) return entries;
    return entries.filter((entry) => {
      const v = variantMap.get(entry.variantId);
      if (!v) return false;
      return matchesVariantSearch(v, scanQuery);
    });
  }, [entries, scanQuery, variantMap]);

  const summary = useMemo(() => {
    let countedCount = 0;
    let discrepancyCount = 0;
    let netVarianceCost = 0;
    for (const entry of entries) {
      const raw = entry.countedText.trim();
      if (raw === "") continue;
      const counted = Number(raw);
      if (!Number.isFinite(counted)) continue;
      countedCount += 1;
      const diff = Number((counted - entry.expectedQty).toFixed(3));
      if (diff !== 0) {
        discrepancyCount += 1;
        netVarianceCost += diff * entry.unitCost;
      }
    }
    return {
      total: entries.length,
      countedCount,
      discrepancyCount,
      netVarianceCost: Number(netVarianceCost.toFixed(2)),
    };
  }, [entries]);

  const handleScanEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter" || !audit || audit.status !== "in_progress") return;
    e.preventDefault();
    const needle = scanQuery.trim().toLowerCase();
    if (!needle) return;

    const exactVariant = variants.find(
      (v) =>
        (v.barcode ?? "").toLowerCase() === needle ||
        (v.sku ?? "").toLowerCase() === needle,
    );
    if (!exactVariant) return;

    const existingIdx = entries.findIndex(
      (en) => en.variantId === exactVariant.variantId,
    );
    if (existingIdx >= 0) {
      setEntries((prev) =>
        prev.map((en, i) => {
          if (i !== existingIdx) return en;
          const nextNum =
            (en.countedText.trim() !== "" ? Number(en.countedText) : 0) + 1;
          return { ...en, countedText: String(nextNum) };
        }),
      );
    } else {
      const rec = branchStockMap.get(exactVariant.variantId);
      setEntries((prev) => [
        {
          productId: exactVariant.productId,
          variantId: exactVariant.variantId,
          expectedQty: rec ? rec.quantity : 0,
          countedText: "1",
          unitCost: exactVariant.costPrice,
        },
        ...prev,
      ]);
    }
    toast.add({
      title: `+1 counted: ${exactVariant.productName}${exactVariant.hasVariants ? ` · ${exactVariant.variantTitle}` : ""}`,
      type: "success",
    });
    setScanQuery("");
  };

  const handleFillUncountedAsExpected = () => {
    setEntries((prev) =>
      prev.map((en) =>
        en.countedText.trim() === ""
          ? { ...en, countedText: String(en.expectedQty) }
          : en,
      ),
    );
  };

  const handleStartAudit = async () => {
    const bId = Number(branchId);
    if (!bId) {
      setError("Select a branch to audit.");
      return;
    }

    let scopeLabel = "All Tracked Items";
    if (scope === "low_only") scopeLabel = "Low & Out-of-Stock";
    else if (scope.startsWith("cat:")) {
      const cId = Number(scope.slice(4));
      scopeLabel =
        categories.find((c) => c.id === cId)?.name ?? "Category Scope";
    }
    if (startBlank) scopeLabel = `${scopeLabel} (Scan Mode)`;

    const scopedVariants = startBlank
      ? []
      : variants.filter((v) => {
          if (scope === "low_only") {
            const rec = branchStockMap.get(v.variantId);
            const qty = rec ? rec.quantity : 0;
            const reorder = rec ? rec.reorderPoint : 5;
            return qty <= reorder;
          }
          if (scope.startsWith("cat:")) {
            return v.categoryId === Number(scope.slice(4));
          }
          return true;
        });

    if (!startBlank && scopedVariants.length === 0) {
      setError("No tracked products matched this audit scope.");
      return;
    }

    setBusyAction("create");
    setError(null);
    try {
      const created = await createStockAudit({
        orgId,
        branchId: bId,
        scopeLabel,
        note,
        userId,
        items: scopedVariants.map((v) => ({
          productId: v.productId,
          variantId: v.variantId,
          expectedQty: branchStockMap.get(v.variantId)?.quantity ?? 0,
          countedQty: null,
          unitCost: v.costPrice,
        })),
      });
      toast.add({
        title: `${created.auditNumber} started.`,
        type: "success",
      });
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to start stock audit.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveProgress = async () => {
    if (!audit) return;
    for (const en of entries) {
      if (en.countedText.trim() !== "") {
        const val = Number(en.countedText);
        if (!Number.isFinite(val) || val < 0) {
          const v = variantMap.get(en.variantId);
          setError(
            `Enter a valid non-negative count for ${v?.productName ?? "item"}.`,
          );
          return;
        }
      }
    }

    setBusyAction("save");
    setError(null);
    try {
      await saveStockAuditCounts({
        orgId,
        auditId: audit.id,
        note,
        updates: entries
          .filter((e) => Boolean(e.itemId))
          .map((e) => ({
            itemId: e.itemId!,
            countedQty:
              e.countedText.trim() !== "" ? Number(e.countedText) : null,
          })),
        newItems: entries
          .filter((e) => !e.itemId)
          .map((e) => ({
            productId: e.productId,
            variantId: e.variantId,
            expectedQty: e.expectedQty,
            countedQty:
              e.countedText.trim() !== "" ? Number(e.countedText) : null,
            unitCost: e.unitCost,
          })),
      });
      toast.add({
        title: `${audit.auditNumber} progress saved.`,
        type: "success",
      });
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save audit counts.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleCompleteAudit = async () => {
    if (!audit) return;
    const countedItems: {
      itemId?: number;
      productId: number;
      variantId: number;
      expectedQty: number;
      countedQty: number;
      unitCost: number;
    }[] = [];

    for (const en of entries) {
      if (en.countedText.trim() === "") continue;
      const val = Number(en.countedText);
      const v = variantMap.get(en.variantId);
      if (!Number.isFinite(val) || val < 0) {
        setError(
          `Enter a valid non-negative count for ${v?.productName ?? "item"}.`,
        );
        return;
      }
      if (v && !v.allowDecimal && !Number.isInteger(val)) {
        setError(`${v.productName} requires a whole number count.`);
        return;
      }
      countedItems.push({
        itemId: en.itemId,
        productId: en.productId,
        variantId: en.variantId,
        expectedQty: en.expectedQty,
        countedQty: val,
        unitCost: en.unitCost,
      });
    }

    if (countedItems.length === 0) {
      setError("Count at least one item before reconciling.");
      return;
    }

    setBusyAction("complete");
    setError(null);
    try {
      const adjusted = await completeStockAudit({
        orgId,
        audit,
        userId,
        note,
        itemsToReconcile: countedItems,
      });
      toast.add({
        title: `${audit.auditNumber} completed (${adjusted} stock adjustment${adjusted === 1 ? "" : "s"} posted).`,
        type: "success",
      });
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to reconcile stock audit.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleCancelAudit = async () => {
    if (!audit) return;
    setBusyAction("cancel");
    setError(null);
    try {
      await cancelStockAudit(audit.id);
      toast.add({ title: `${audit.auditNumber} cancelled.`, type: "info" });
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to cancel audit.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const busy = busyAction !== null;
  const isEditable = audit?.status === "in_progress" && canAdjust;

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!busy) onOpenChange(next);
      }}
    >
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 p-0 sm:max-w-xl"
      >
        <SheetHeader className="border-b px-4 py-3.5 pr-12 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2 pr-8">
            <SheetTitle>
              {audit ? audit.auditNumber : "New Stock Audit"}
            </SheetTitle>
            {audit && (
              <Badge variant={AUDIT_STATUS_META[audit.status].variant}>
                {AUDIT_STATUS_META[audit.status].label}
              </Badge>
            )}
          </div>
          <SheetDescription>
            {audit
              ? "Verify physical stock quantities and reconcile variances automatically."
              : "Start a physical stock count session for a branch or product category."}
          </SheetDescription>
        </SheetHeader>

        <ScrollArea className="min-h-0 flex-1">
          <div className="flex min-w-0 flex-col gap-5 p-4 sm:p-6">
            {error && (
              <Alert variant="destructive">
                <AlertCircleIcon />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {!audit ? (
              <>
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
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label>Audit Scope</Label>
                    <Select
                      value={scope}
                      onValueChange={(v) =>
                        setScope((v as ScopeOption) ?? "all")
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>
                          {scope === "all"
                            ? "All Tracked Items"
                            : scope === "low_only"
                              ? "Low & Out-of-Stock Only"
                              : (categories.find(
                                  (c) => `cat:${c.id}` === scope,
                                )?.name ?? "Category")}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Tracked Items</SelectItem>
                        <SelectItem value="low_only">
                          Low &amp; Out-of-Stock Only
                        </SelectItem>
                        {categories.map((c) => (
                          <SelectItem key={c.id} value={`cat:${c.id}`}>
                            Category: {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setStartBlank(false)}
                    className={cn(
                      "flex flex-col gap-0.5 rounded-lg px-3 py-2.5 text-left transition-colors",
                      !startBlank
                        ? "bg-primary/12 text-primary"
                        : "bg-muted/40 text-muted-foreground hover:bg-muted/70",
                    )}
                  >
                    <span className="text-xs font-medium">
                      Pre-fill Expected Items
                    </span>
                    <span className="text-[11px] opacity-80">
                      Load all {previewNewScopeCount} matching SKUs
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStartBlank(true)}
                    className={cn(
                      "flex flex-col gap-0.5 rounded-lg px-3 py-2.5 text-left transition-colors",
                      startBlank
                        ? "bg-primary/12 text-primary"
                        : "bg-muted/40 text-muted-foreground hover:bg-muted/70",
                    )}
                  >
                    <span className="text-xs font-medium">
                      Blank Scan Mode
                    </span>
                    <span className="text-[11px] opacity-80">
                      Scan barcodes as you walk aisles
                    </span>
                  </button>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="audit-note">Audit Note</Label>
                  <Textarea
                    id="audit-note"
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="e.g. Monthly shelf recount, warehouse bay A..."
                  />
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/40 px-3.5 py-2.5 text-xs">
                  <div>
                    <span className="text-muted-foreground">Branch: </span>
                    <span className="font-medium">
                      {branchMap.get(audit.branchId)?.name ??
                        `Branch #${audit.branchId}`}
                    </span>
                    <span className="mx-2 text-muted-foreground">·</span>
                    <span className="text-muted-foreground">Scope: </span>
                    <span className="font-medium">{audit.scopeLabel}</span>
                  </div>
                  <div className="text-muted-foreground">
                    {audit.completedAt
                      ? `Completed ${formatDateTime(audit.completedAt)}`
                      : `Started ${formatDateTime(audit.createdAt)}`}
                  </div>
                </div>

                {/* Live Summary Strip */}
                <div className="grid grid-cols-3 gap-2 border-y py-2.5 text-xs">
                  <div className="flex flex-col">
                    <span className="text-[11px] text-muted-foreground">
                      Counted
                    </span>
                    <span className="font-mono font-semibold">
                      {summary.countedCount} / {summary.total}
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[11px] text-muted-foreground">
                      Variances
                    </span>
                    <span className="font-mono font-semibold">
                      {summary.discrepancyCount} SKU
                      {summary.discrepancyCount === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="text-[11px] text-muted-foreground">
                      Net Value Impact
                    </span>
                    <span
                      className={cn(
                        "font-mono font-semibold",
                        summary.netVarianceCost < 0
                          ? "text-destructive"
                          : summary.netVarianceCost > 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-foreground",
                      )}
                    >
                      {summary.netVarianceCost > 0 ? "+" : ""}
                      {formatMoney(summary.netVarianceCost, currency)}
                    </span>
                  </div>
                </div>

                {isEditable && (
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative min-w-48 flex-1">
                      <ScanBarcode className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        value={scanQuery}
                        onChange={(e) => setScanQuery(e.target.value)}
                        onKeyDown={handleScanEnter}
                        placeholder="Scan barcode (+1) or filter items..."
                        className="pl-8"
                      />
                    </div>
                    {entries.some((e) => e.countedText.trim() === "") && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleFillUncountedAsExpected}
                      >
                        Match Rest
                      </Button>
                    )}
                  </div>
                )}

                {/* Counting Rows */}
                <div className="divide-y border-y">
                  <div className="flex items-center justify-between gap-2 py-1.5 text-[11px] font-medium text-muted-foreground">
                    <span>Product / Variant</span>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="w-14 text-right">Expected</span>
                      <span className="w-20 text-right">Counted</span>
                      <span className="w-16 text-right">Var</span>
                    </div>
                  </div>

                  {filteredEntries.length === 0 ? (
                    <div className="py-6 text-center text-xs text-muted-foreground">
                      {entries.length === 0
                        ? "Scan product barcodes above to begin counting."
                        : "No audit rows matched your search."}
                    </div>
                  ) : (
                    filteredEntries.map((entry) => {
                      const v = variantMap.get(entry.variantId);
                      const dec = v?.allowDecimal ?? false;
                      const unit = v?.unitShortName ?? "pcs";
                      const raw = entry.countedText.trim();
                      const num = raw !== "" ? Number(raw) : null;
                      const valid = num !== null && Number.isFinite(num);
                      const diff = valid
                        ? Number((num - entry.expectedQty).toFixed(3))
                        : null;

                      return (
                        <div
                          key={entry.variantId}
                          className="flex items-center justify-between gap-2 py-2.5"
                        >
                          <div className="flex min-w-0 flex-1 flex-col">
                            <span className="truncate text-xs font-medium">
                              {v?.productName ?? `Product #${entry.productId}`}
                              {v?.hasVariants ? ` · ${v.variantTitle}` : ""}
                            </span>
                            <span className="truncate font-mono text-[11px] text-muted-foreground">
                              {v?.sku || v?.barcode || "No SKU"}
                            </span>
                          </div>

                          <div className="flex shrink-0 items-center gap-3">
                            <span className="w-14 text-right font-mono text-xs text-muted-foreground">
                              {formatQty(entry.expectedQty, dec)}
                            </span>

                            {isEditable ? (
                              <Input
                                type="number"
                                min="0"
                                step={dec ? "0.001" : "1"}
                                placeholder="—"
                                value={entry.countedText}
                                onChange={(e) =>
                                  setEntries((prev) =>
                                    prev.map((en) =>
                                      en.variantId === entry.variantId
                                        ? { ...en, countedText: e.target.value }
                                        : en,
                                    ),
                                  )
                                }
                                className="h-8 w-20 text-right font-mono text-xs"
                              />
                            ) : (
                              <span className="w-20 text-right font-mono text-xs font-medium">
                                {valid ? `${formatQty(num!, dec)} ${unit}` : "—"}
                              </span>
                            )}

                            <span
                              className={cn(
                                "w-16 text-right font-mono text-xs font-semibold",
                                diff === null || diff === 0
                                  ? "text-muted-foreground"
                                  : diff > 0
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-destructive",
                              )}
                            >
                              {diff === null
                                ? "—"
                                : diff === 0
                                  ? "0"
                                  : `${diff > 0 ? "+" : ""}${formatQty(diff, dec)}`}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="audit-active-note">Note</Label>
                  <Textarea
                    id="audit-active-note"
                    rows={2}
                    readOnly={!isEditable}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Optional audit remarks..."
                  />
                </div>
              </>
            )}
          </div>
        </ScrollArea>

        <SheetFooter className="flex-row flex-wrap items-center justify-between gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
          {!audit ? (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={busy || !canAdjust}
                onClick={() => void handleStartAudit()}
              >
                {busyAction === "create" && (
                  <Loader2 data-icon="inline-start" className="animate-spin" />
                )}
                <ClipboardCheck data-icon="inline-start" />
                Start Audit
              </Button>
            </>
          ) : isEditable ? (
            <>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={busy}
                onClick={() => void handleCancelAudit()}
              >
                {busyAction === "cancel" ? (
                  <Loader2 data-icon="inline-start" className="animate-spin" />
                ) : (
                  <XCircle data-icon="inline-start" />
                )}
                Cancel Audit
              </Button>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void handleSaveProgress()}
                >
                  {busyAction === "save" && (
                    <Loader2 data-icon="inline-start" className="animate-spin" />
                  )}
                  Save Progress
                </Button>
                <Button
                  type="button"
                  disabled={busy || summary.countedCount === 0}
                  onClick={() => void handleCompleteAudit()}
                >
                  {busyAction === "complete" ? (
                    <Loader2 data-icon="inline-start" className="animate-spin" />
                  ) : (
                    <CheckCircle2 data-icon="inline-start" />
                  )}
                  Complete &amp; Reconcile
                </Button>
              </div>
            </>
          ) : (
            <Button
              type="button"
              variant="outline"
              className="ml-auto"
              onClick={() => onOpenChange(false)}
            >
              Close
            </Button>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
