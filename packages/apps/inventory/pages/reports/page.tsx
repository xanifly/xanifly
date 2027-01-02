import { useMemo, useState } from "react";
import { Download, Printer } from "lucide-react";
import { useSync } from "xansync";
import { useUserBranchWorkspace } from "xanos/hooks";
import { productsPermission } from "@xanos/products/permission";
import {
  Button,
  Card,
  CardContent,
  SectionPageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
} from "xanos/ui";
import {
  EMPTY_INVENTORY_META,
  fetchInventoryMeta,
  fetchInventoryStocks,
  fetchMovementsInRange,
  getLocalMovementYmd,
} from "../../lib/inventoryData";
import { formatMoney, formatQty } from "../../lib/inventoryUtils";
import {
  DateRangeFilter,
  formatDateRangeLabel,
  makeDateRangePreset,
  type DateRangeValue,
} from "../../partials/DateRangeFilter";

type InvReportTab =
  | "movements"
  | "valuation"
  | "damage"
  | "low_stock"
  | "dead_stock";
type GroupMode = "daily" | "weekly" | "monthly";

function toLocalYmd(value: Date): string {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

function daysBetweenYmd(from: string, to: string): number {
  const [y1, m1, d1] = from.split("-").map(Number);
  const [y2, m2, d2] = to.split("-").map(Number);
  const a = new Date(y1 || 2026, (m1 || 1) - 1, d1 || 1).getTime();
  const b = new Date(y2 || 2026, (m2 || 1) - 1, d2 || 1).getTime();
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

function getBucketKeyAndLabel(
  ymd: string,
  mode: GroupMode,
): { key: string; label: string } {
  if (mode === "daily") return { key: ymd, label: ymd };
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1);
  if (mode === "monthly") {
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
    const label = dt.toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
    });
    return { key, label };
  }
  const day = dt.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diff);
  return {
    key: toLocalYmd(dt),
    label: `Week of ${dt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`,
  };
}

function downloadCsv(
  filename: string,
  headers: string[],
  rows: (string | number)[][],
) {
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [
    headers.map(esc).join(","),
    ...rows.map((r) => r.map(esc).join(",")),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function InventoryReportsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const activeBranchId = workspace?.branch.id ?? 0;
  const currency = workspace?.org.currency || "BDT";
  const canViewCost = productsPermission.has("view_cost");

  const isOwner = Boolean(workspace?.org.isOwner);
  const allowedBranches = useMemo(
    () =>
      isOwner
        ? (workspace?.branches ?? [])
        : (workspace?.branches ?? []).filter((b) => b.id === activeBranchId),
    [isOwner, workspace?.branches, activeBranchId],
  );
  const canSwitchBranch = isOwner || allowedBranches.length > 1;

  const [branchFilter, setBranchFilter] = useState<string>(() =>
    isOwner ? "all" : activeBranchId ? String(activeBranchId) : "all",
  );
  const effectiveBranchFilter = canSwitchBranch
    ? branchFilter
    : activeBranchId
      ? String(activeBranchId)
      : "all";
  const selectedBranchId =
    effectiveBranchFilter !== "all" ? Number(effectiveBranchFilter) : null;

  const [dateRange, setDateRange] = useState<DateRangeValue>(() =>
    makeDateRangePreset("month"),
  );
  const [tab, setTab] = useState<InvReportTab>("movements");

  const metaState = useSync(
    () => (orgId ? fetchInventoryMeta(orgId) : Promise.resolve(EMPTY_INVENTORY_META)),
    [orgId],
  );
  const stocksState = useSync(
    () => (orgId ? fetchInventoryStocks(orgId) : Promise.resolve([])),
    [orgId],
  );
  const movementsState = useSync(
    () =>
      orgId
        ? fetchMovementsInRange({
            orgId,
            branchId: selectedBranchId,
            from: dateRange.from || undefined,
            to: dateRange.to || undefined,
          })
        : Promise.resolve([]),
    [orgId, selectedBranchId, dateRange.from, dateRange.to],
  );

  const meta = metaState.data ?? EMPTY_INVENTORY_META;
  const rawStocks = stocksState.data ?? [];
  const rawMovements = movementsState.data ?? [];

  const selectableBranches = isOwner ? meta.branches : allowedBranches;
  const allowedIdSet = useMemo(
    () => (isOwner ? null : new Set(allowedBranches.map((b) => b.id))),
    [isOwner, allowedBranches],
  );

  const stocks = useMemo(() => {
    const permitted = allowedIdSet
      ? rawStocks.filter((s) => allowedIdSet.has(s.branchId))
      : rawStocks;
    return selectedBranchId
      ? permitted.filter((s) => s.branchId === selectedBranchId)
      : permitted;
  }, [rawStocks, allowedIdSet, selectedBranchId]);

  const movements = useMemo(
    () =>
      allowedIdSet
        ? rawMovements.filter((m) => allowedIdSet.has(m.branchId))
        : rawMovements,
    [rawMovements, allowedIdSet],
  );

  const variantMap = useMemo(
    () => new Map(meta.variants.map((v) => [v.variantId, v])),
    [meta.variants],
  );
  const branchNameMap = useMemo(
    () => new Map(meta.branches.map((b) => [b.id, b.name])),
    [meta.branches],
  );

  const groupMode: GroupMode = useMemo(() => {
    if (!dateRange.from && !dateRange.to) {
      if (movements.length === 0) return "monthly";
      const dates = movements
        .map((m) => getLocalMovementYmd(m.createdAt))
        .filter(Boolean)
        .sort();
      const span =
        dates.length >= 2
          ? daysBetweenYmd(dates[0]!, dates[dates.length - 1]!)
          : 0;
      if (span > 90) return "monthly";
      if (span > 31) return "weekly";
      return "daily";
    }
    const today = toLocalYmd(new Date());
    const span = daysBetweenYmd(dateRange.from || today, dateRange.to || today);
    if (span > 90) return "monthly";
    if (span > 31) return "weekly";
    return "daily";
  }, [dateRange.from, dateRange.to, movements]);

  const periodHeader =
    groupMode === "monthly" ? "Month" : groupMode === "weekly" ? "Week" : "Date";
  const rangeLabel = formatDateRangeLabel(dateRange);
  const activeBranchLabel =
    effectiveBranchFilter === "all"
      ? "All Branches"
      : (branchNameMap.get(Number(effectiveBranchFilter)) ?? "Branch");

  // 1. Movement Summary
  const movementRows = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        label: string;
        stockIn: number;
        salesOut: number;
        returns: number;
        adjustments: number;
        damage: number;
        netQty: number;
      }
    >();
    for (const m of movements) {
      const ymd = getLocalMovementYmd(m.createdAt);
      if (!ymd) continue;
      const { key, label } = getBucketKeyAndLabel(ymd, groupMode);
      const cur = map.get(key) ?? {
        key,
        label,
        stockIn: 0,
        salesOut: 0,
        returns: 0,
        adjustments: 0,
        damage: 0,
        netQty: 0,
      };
      const delta = Number(m.quantityChange ?? 0);
      if (m.type === "opening" || m.type === "stock_in" || m.type === "transfer_in") {
        cur.stockIn += Math.max(0, delta);
      } else if (m.type === "sale" || m.type === "transfer_out") {
        cur.salesOut += Math.abs(delta);
      } else if (m.type === "return") {
        cur.returns += Math.max(0, delta);
      } else if (m.type === "damage") {
        cur.damage += Math.abs(delta);
      } else {
        cur.adjustments += delta;
      }
      cur.netQty += delta;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.key.localeCompare(a.key));
  }, [movements, groupMode]);

  const movementTotals = useMemo(
    () =>
      movementRows.reduce(
        (acc, r) => ({
          stockIn: acc.stockIn + r.stockIn,
          salesOut: acc.salesOut + r.salesOut,
          returns: acc.returns + r.returns,
          adjustments: acc.adjustments + r.adjustments,
          damage: acc.damage + r.damage,
          netQty: acc.netQty + r.netQty,
        }),
        { stockIn: 0, salesOut: 0, returns: 0, adjustments: 0, damage: 0, netQty: 0 },
      ),
    [movementRows],
  );

  // 2. Stock Valuation by Branch
  const valuationRows = useMemo(() => {
    const map = new Map<
      number,
      {
        name: string;
        skus: number;
        onHand: number;
        reserved: number;
        available: number;
        lowStock: number;
        outOfStock: number;
        costValue: number;
        retailValue: number;
      }
    >();
    for (const b of selectableBranches) {
      if (selectedBranchId && b.id !== selectedBranchId) continue;
      map.set(b.id, {
        name: b.name,
        skus: 0,
        onHand: 0,
        reserved: 0,
        available: 0,
        lowStock: 0,
        outOfStock: 0,
        costValue: 0,
        retailValue: 0,
      });
    }
    for (const s of stocks) {
      const cur = map.get(s.branchId) ?? {
        name: branchNameMap.get(s.branchId) ?? "Branch",
        skus: 0,
        onHand: 0,
        reserved: 0,
        available: 0,
        lowStock: 0,
        outOfStock: 0,
        costValue: 0,
        retailValue: 0,
      };
      const v = variantMap.get(s.variantId);
      const qty = Number(s.quantity ?? 0);
      const res = Number(s.reserved ?? 0);
      const avail = Math.max(0, qty - res);
      cur.skus += 1;
      cur.onHand += qty;
      cur.reserved += res;
      cur.available += avail;
      if (avail <= 0) cur.outOfStock += 1;
      else if (avail <= Number(s.reorderPoint ?? 5)) cur.lowStock += 1;
      cur.costValue += qty * Number(v?.costPrice ?? 0);
      cur.retailValue += qty * Number(v?.sellingPrice ?? 0);
      map.set(s.branchId, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.retailValue - a.retailValue);
  }, [stocks, selectableBranches, selectedBranchId, variantMap, branchNameMap]);

  const valuationTotals = useMemo(
    () =>
      valuationRows.reduce(
        (acc, r) => ({
          skus: acc.skus + r.skus,
          onHand: acc.onHand + r.onHand,
          reserved: acc.reserved + r.reserved,
          available: acc.available + r.available,
          lowStock: acc.lowStock + r.lowStock,
          outOfStock: acc.outOfStock + r.outOfStock,
          costValue: acc.costValue + r.costValue,
          retailValue: acc.retailValue + r.retailValue,
        }),
        {
          skus: 0,
          onHand: 0,
          reserved: 0,
          available: 0,
          lowStock: 0,
          outOfStock: 0,
          costValue: 0,
          retailValue: 0,
        },
      ),
    [valuationRows],
  );

  // 3. Damage & Loss Report
  const damageRows = useMemo(() => {
    const map = new Map<
      number,
      {
        label: string;
        sku: string;
        unit: string;
        qty: number;
        incidents: number;
        lossValue: number;
      }
    >();
    for (const m of movements) {
      if (m.type !== "damage") continue;
      const v = variantMap.get(m.variantId);
      const qty = Math.abs(Number(m.quantityChange ?? 0));
      const unitCost =
        m.unitCost !== null && m.unitCost > 0
          ? m.unitCost
          : Number(v?.costPrice ?? 0);
      const label = v
        ? v.hasVariants
          ? `${v.productName} · ${v.variantTitle}`
          : v.productName
        : `Variant #${m.variantId}`;
      const cur = map.get(m.variantId) ?? {
        label,
        sku: v?.sku ?? "—",
        unit: v?.unitShortName ?? "pcs",
        qty: 0,
        incidents: 0,
        lossValue: 0,
      };
      cur.qty += qty;
      cur.incidents += 1;
      cur.lossValue += qty * unitCost;
      map.set(m.variantId, cur);
    }
    return Array.from(map.values()).sort(
      (a, b) => b.lossValue - a.lossValue || b.qty - a.qty,
    );
  }, [movements, variantMap]);

  const damageTotals = useMemo(
    () =>
      damageRows.reduce(
        (acc, r) => ({
          qty: acc.qty + r.qty,
          incidents: acc.incidents + r.incidents,
          lossValue: acc.lossValue + r.lossValue,
        }),
        { qty: 0, incidents: 0, lossValue: 0 },
      ),
    [damageRows],
  );

  // 4. Low Stock / Restock Need Report
  const lowStockRows = useMemo(() => {
    const out: {
      key: string;
      label: string;
      sku: string;
      branch: string;
      unit: string;
      available: number;
      reorderPoint: number;
      orderQty: number;
      estCost: number;
    }[] = [];
    for (const s of stocks) {
      const avail = Math.max(0, Number(s.quantity ?? 0) - Number(s.reserved ?? 0));
      const reorder = Number(s.reorderPoint ?? 5);
      if (avail > reorder) continue;
      const v = variantMap.get(s.variantId);
      const label = v
        ? v.hasVariants
          ? `${v.productName} · ${v.variantTitle}`
          : v.productName
        : `Variant #${s.variantId}`;
      const target = Math.max(reorder * 2, reorder + 5);
      const orderQty = Math.max(1, Math.ceil(target - avail));
      out.push({
        key: `${s.branchId}-${s.variantId}`,
        label,
        sku: v?.sku ?? "—",
        branch: branchNameMap.get(s.branchId) ?? "Branch",
        unit: v?.unitShortName ?? "pcs",
        available: avail,
        reorderPoint: reorder,
        orderQty,
        estCost: orderQty * Number(v?.costPrice ?? 0),
      });
    }
    return out.sort((a, b) => a.available - b.available);
  }, [stocks, variantMap, branchNameMap]);

  const lowStockTotals = useMemo(
    () =>
      lowStockRows.reduce(
        (acc, r) => ({
          orderQty: acc.orderQty + r.orderQty,
          estCost: acc.estCost + r.estCost,
        }),
        { orderQty: 0, estCost: 0 },
      ),
    [lowStockRows],
  );

  const deadStockRows = useMemo(() => {
    const soldVariantIds = new Set<number>();
    for (const m of movements) {
      if (m.type === "sale" || m.quantityChange < 0) {
        if (m.variantId > 0) soldVariantIds.add(m.variantId);
      }
    }
    return stocks
      .filter((s) => s.quantity > 0 && !soldVariantIds.has(s.variantId))
      .map((s) => {
        const v = variantMap.get(s.variantId);
        const label = v
          ? v.hasVariants
            ? `${v.productName} — ${v.variantTitle}`
            : v.productName
          : `Variant #${s.variantId}`;
        const costValue = Number((s.quantity * (v?.costPrice ?? 0)).toFixed(2));
        const retailValue = Number(
          (s.quantity * (v?.sellingPrice ?? 0)).toFixed(2),
        );
        return {
          key: `${s.branchId}-${s.variantId}`,
          label,
          sku: v?.sku ?? "—",
          branch: branchNameMap.get(s.branchId) ?? "Branch",
          unit: v?.unitShortName ?? "pcs",
          quantity: s.quantity,
          costValue,
          retailValue,
        };
      })
      .sort(
        (a, b) =>
          (canViewCost ? b.costValue - a.costValue : 0) ||
          b.retailValue - a.retailValue,
      );
  }, [stocks, movements, variantMap, branchNameMap, canViewCost]);

  const deadStockTotals = useMemo(
    () =>
      deadStockRows.reduce(
        (acc, r) => ({
          quantity: acc.quantity + r.quantity,
          costValue: acc.costValue + r.costValue,
          retailValue: acc.retailValue + r.retailValue,
        }),
        { quantity: 0, costValue: 0, retailValue: 0 },
      ),
    [deadStockRows],
  );

  const handleExport = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    if (tab === "movements") {
      downloadCsv(
        `inventory-movements-${stamp}.csv`,
        ["Period", "Stock In", "Out / Sales", "Returns", "Adjustments", "Damage/Lost", "Net Change"],
        movementRows.map((r) => [r.label, r.stockIn, r.salesOut, r.returns, r.adjustments, r.damage, r.netQty]),
      );
    } else if (tab === "valuation") {
      downloadCsv(
        `inventory-valuation-${stamp}.csv`,
        canViewCost
          ? ["Branch", "SKUs", "On Hand", "Reserved", "Available", "Low Stock", "Out of Stock", "Cost Value", "Retail Value"]
          : ["Branch", "SKUs", "On Hand", "Reserved", "Available", "Low Stock", "Out of Stock", "Retail Value"],
        valuationRows.map((r) =>
          canViewCost
            ? [r.name, r.skus, r.onHand, r.reserved, r.available, r.lowStock, r.outOfStock, r.costValue.toFixed(2), r.retailValue.toFixed(2)]
            : [r.name, r.skus, r.onHand, r.reserved, r.available, r.lowStock, r.outOfStock, r.retailValue.toFixed(2)],
        ),
      );
    } else if (tab === "damage") {
      downloadCsv(
        `inventory-damage-${stamp}.csv`,
        canViewCost ? ["Product", "SKU", "Qty Lost", "Incidents", "Cost Loss"] : ["Product", "SKU", "Qty Lost", "Incidents"],
        damageRows.map((r) =>
          canViewCost ? [r.label, r.sku, r.qty, r.incidents, r.lossValue.toFixed(2)] : [r.label, r.sku, r.qty, r.incidents],
        ),
      );
    } else if (tab === "low_stock") {
      downloadCsv(
        `inventory-low-stock-${stamp}.csv`,
        canViewCost
          ? ["Product", "SKU", "Branch", "Available", "Alert At", "Suggested Qty", "Est. Cost"]
          : ["Product", "SKU", "Branch", "Available", "Alert At", "Suggested Qty"],
        lowStockRows.map((r) =>
          canViewCost
            ? [r.label, r.sku, r.branch, r.available, r.reorderPoint, r.orderQty, r.estCost.toFixed(2)]
            : [r.label, r.sku, r.branch, r.available, r.reorderPoint, r.orderQty],
        ),
      );
    } else {
      downloadCsv(
        `inventory-dead-stock-${stamp}.csv`,
        canViewCost
          ? ["Product", "SKU", "Branch", "On Hand", "Cost Value", "Retail Value"]
          : ["Product", "SKU", "Branch", "On Hand", "Retail Value"],
        deadStockRows.map((r) =>
          canViewCost
            ? [r.label, r.sku, r.branch, r.quantity, r.costValue.toFixed(2), r.retailValue.toFixed(2)]
            : [r.label, r.sku, r.branch, r.quantity, r.retailValue.toFixed(2)],
        ),
      );
    }
  };

  const isLoading =
    (metaState.isLoading || stocksState.isLoading || movementsState.isLoading) &&
    stocks.length === 0 &&
    movements.length === 0;

  return (
    <div className="space-y-5 pb-8">
      <SectionPageHeader
        title="Inventory Reports"
        description={`${activeBranchLabel} · ${rangeLabel} · Grouped ${groupMode}`}
        actions={
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {canSwitchBranch && (
              <Select
                value={effectiveBranchFilter}
                onValueChange={(v) => v && setBranchFilter(v)}
              >
                <SelectTrigger size="sm" className="w-36 bg-card">
                  <SelectValue>{activeBranchLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Branches</SelectItem>
                  {selectableBranches.map((b) => (
                    <SelectItem key={b.id} value={String(b.id)}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <DateRangeFilter value={dateRange} onChange={setDateRange} />

            <Button
              size="sm"
              variant="outline"
              onClick={handleExport}
              responsiveIcon
              title="Export CSV"
              aria-label="Export CSV"
            >
              <Download data-icon="inline-start" />
              <span className="hidden sm:inline">Export CSV</span>
            </Button>

            <Button
              size="sm"
              variant="outline"
              onClick={() => window.print()}
              responsiveIcon
              title="Print Report"
              aria-label="Print Report"
            >
              <Printer data-icon="inline-start" />
              <span className="hidden sm:inline">Print</span>
            </Button>
          </div>
        }
      />

      <Tabs value={tab} onValueChange={(v) => setTab(v as InvReportTab)}>
        <TabsList variant="line" className="print:hidden">
          <TabsTrigger value="movements">Movement Summary</TabsTrigger>
          <TabsTrigger value="valuation">Stock Valuation</TabsTrigger>
          <TabsTrigger value="damage">Damage & Loss</TabsTrigger>
          <TabsTrigger value="low_stock">Low Stock</TabsTrigger>
          <TabsTrigger value="dead_stock">
            Dead Stock ({deadStockRows.length})
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <Card className="gap-0 overflow-hidden py-0">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full rounded-md" />
              ))}
            </div>
          ) : tab === "movements" ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{periodHeader}</TableHead>
                    <TableHead className="text-right">Stock In</TableHead>
                    <TableHead className="text-right">Out / Sales</TableHead>
                    <TableHead className="text-right">Returns</TableHead>
                    <TableHead className="text-right">Adjustments</TableHead>
                    <TableHead className="text-right">Damage / Lost</TableHead>
                    <TableHead className="text-right">Net Change</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {movementRows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className="py-10 text-center text-xs text-muted-foreground"
                      >
                        No stock movements in {rangeLabel}.
                      </TableCell>
                    </TableRow>
                  ) : (
                    movementRows.map((r) => (
                      <TableRow key={r.key} className="font-mono text-xs">
                        <TableCell className="font-sans font-medium whitespace-nowrap">
                          {r.label}
                        </TableCell>
                        <TableCell className="text-right text-emerald-600 dark:text-emerald-400">
                          +{formatQty(r.stockIn, true)}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          -{formatQty(r.salesOut, true)}
                        </TableCell>
                        <TableCell className="text-right text-sky-600 dark:text-sky-400">
                          +{formatQty(r.returns, true)}
                        </TableCell>
                        <TableCell className="text-right text-amber-600 dark:text-amber-400">
                          {r.adjustments >= 0 ? "+" : ""}
                          {formatQty(r.adjustments, true)}
                        </TableCell>
                        <TableCell className="text-right text-rose-600 dark:text-rose-400">
                          -{formatQty(r.damage, true)}
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          {r.netQty >= 0 ? "+" : ""}
                          {formatQty(r.netQty, true)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
                {movementRows.length > 0 && (
                  <TableFooter className="border-t-2 border-border bg-muted/70">
                    <TableRow className="font-mono text-xs font-semibold hover:bg-muted/70">
                      <TableCell className="font-sans text-foreground">
                        Total
                      </TableCell>
                      <TableCell className="text-right text-emerald-600 dark:text-emerald-400">
                        +{formatQty(movementTotals.stockIn, true)}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        -{formatQty(movementTotals.salesOut, true)}
                      </TableCell>
                      <TableCell className="text-right text-sky-600 dark:text-sky-400">
                        +{formatQty(movementTotals.returns, true)}
                      </TableCell>
                      <TableCell className="text-right text-amber-600 dark:text-amber-400">
                        {movementTotals.adjustments >= 0 ? "+" : ""}
                        {formatQty(movementTotals.adjustments, true)}
                      </TableCell>
                      <TableCell className="text-right text-rose-600 dark:text-rose-400">
                        -{formatQty(movementTotals.damage, true)}
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {movementTotals.netQty >= 0 ? "+" : ""}
                        {formatQty(movementTotals.netQty, true)}
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                )}
              </Table>
            </div>
          ) : tab === "valuation" ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Branch</TableHead>
                    <TableHead className="text-right">SKUs</TableHead>
                    <TableHead className="text-right">On Hand</TableHead>
                    <TableHead className="text-right">Reserved</TableHead>
                    <TableHead className="text-right">Available</TableHead>
                    <TableHead className="text-right">Low</TableHead>
                    <TableHead className="text-right">Out</TableHead>
                    {canViewCost && (
                      <TableHead className="text-right">Cost Value</TableHead>
                    )}
                    <TableHead className="text-right">Retail Value</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {valuationRows.map((r) => (
                    <TableRow key={r.name} className="font-mono text-xs">
                      <TableCell className="font-sans font-medium">
                        {r.name}
                      </TableCell>
                      <TableCell className="text-right">{r.skus}</TableCell>
                      <TableCell className="text-right">
                        {formatQty(r.onHand, true)}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {formatQty(r.reserved, true)}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatQty(r.available, true)}
                      </TableCell>
                      <TableCell className="text-right text-amber-600 dark:text-amber-400">
                        {r.lowStock}
                      </TableCell>
                      <TableCell className="text-right text-rose-600 dark:text-rose-400">
                        {r.outOfStock}
                      </TableCell>
                      {canViewCost && (
                        <TableCell className="text-right text-muted-foreground">
                          {formatMoney(r.costValue, currency)}
                        </TableCell>
                      )}
                      <TableCell className="text-right font-semibold">
                        {formatMoney(r.retailValue, currency)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                {valuationRows.length > 0 && (
                  <TableFooter className="border-t-2 border-border bg-muted/70">
                    <TableRow className="font-mono text-xs font-semibold hover:bg-muted/70">
                      <TableCell className="font-sans text-foreground">
                        Total
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {valuationTotals.skus}
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {formatQty(valuationTotals.onHand, true)}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {formatQty(valuationTotals.reserved, true)}
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {formatQty(valuationTotals.available, true)}
                      </TableCell>
                      <TableCell className="text-right text-amber-600 dark:text-amber-400">
                        {valuationTotals.lowStock}
                      </TableCell>
                      <TableCell className="text-right text-rose-600 dark:text-rose-400">
                        {valuationTotals.outOfStock}
                      </TableCell>
                      {canViewCost && (
                        <TableCell className="text-right text-muted-foreground">
                          {formatMoney(valuationTotals.costValue, currency)}
                        </TableCell>
                      )}
                      <TableCell className="text-right text-foreground">
                        {formatMoney(valuationTotals.retailValue, currency)}
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                )}
              </Table>
            </div>
          ) : tab === "damage" ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead className="text-right">Incidents</TableHead>
                    <TableHead className="text-right">Qty Lost</TableHead>
                    {canViewCost && (
                      <TableHead className="text-right">Cost Loss</TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {damageRows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={canViewCost ? 5 : 4}
                        className="py-10 text-center text-xs text-muted-foreground"
                      >
                        No damage or loss recorded in {rangeLabel}.
                      </TableCell>
                    </TableRow>
                  ) : (
                    damageRows.map((r) => (
                      <TableRow key={`${r.label}-${r.sku}`} className="font-mono text-xs">
                        <TableCell className="font-sans font-medium">
                          {r.label}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {r.sku}
                        </TableCell>
                        <TableCell className="text-right">{r.incidents}</TableCell>
                        <TableCell className="text-right text-rose-600 dark:text-rose-400">
                          -{formatQty(r.qty, true)} {r.unit}
                        </TableCell>
                        {canViewCost && (
                          <TableCell className="text-right font-semibold text-destructive">
                            {formatMoney(r.lossValue, currency)}
                          </TableCell>
                        )}
                      </TableRow>
                    ))
                  )}
                </TableBody>
                {damageRows.length > 0 && (
                  <TableFooter className="border-t-2 border-border bg-muted/70">
                    <TableRow className="font-mono text-xs font-semibold hover:bg-muted/70">
                      <TableCell colSpan={2} className="font-sans text-foreground">
                        Total
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {damageTotals.incidents}
                      </TableCell>
                      <TableCell className="text-right text-rose-600 dark:text-rose-400">
                        -{formatQty(damageTotals.qty, true)}
                      </TableCell>
                      {canViewCost && (
                        <TableCell className="text-right text-destructive">
                          {formatMoney(damageTotals.lossValue, currency)}
                        </TableCell>
                      )}
                    </TableRow>
                  </TableFooter>
                )}
              </Table>
            </div>
          ) : tab === "dead_stock" ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead>Branch</TableHead>
                    <TableHead className="text-right">On Hand</TableHead>
                    {canViewCost && (
                      <TableHead className="text-right">Cost Value</TableHead>
                    )}
                    <TableHead className="text-right">Retail Value</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {deadStockRows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={canViewCost ? 6 : 5}
                        className="h-24 text-center text-muted-foreground"
                      >
                        No dead stock found — every stocked item moved in this period.
                      </TableCell>
                    </TableRow>
                  ) : (
                    deadStockRows.map((r) => (
                      <TableRow key={r.key} className="font-mono text-xs">
                        <TableCell className="font-sans font-medium">
                          {r.label}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {r.sku}
                        </TableCell>
                        <TableCell className="font-sans text-muted-foreground">
                          {r.branch}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatQty(r.quantity, true)} {r.unit}
                        </TableCell>
                        {canViewCost && (
                          <TableCell className="text-right text-muted-foreground">
                            {formatMoney(r.costValue, currency)}
                          </TableCell>
                        )}
                        <TableCell className="text-right font-semibold">
                          {formatMoney(r.retailValue, currency)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
                {deadStockRows.length > 0 && (
                  <TableFooter className="border-t-2 border-border bg-muted/70">
                    <TableRow className="font-mono text-xs font-semibold hover:bg-muted/70">
                      <TableCell colSpan={3} className="font-sans text-foreground">
                        Total ({deadStockRows.length} items)
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {formatQty(deadStockTotals.quantity, true)}
                      </TableCell>
                      {canViewCost && (
                        <TableCell className="text-right text-foreground">
                          {formatMoney(deadStockTotals.costValue, currency)}
                        </TableCell>
                      )}
                      <TableCell className="text-right text-foreground">
                        {formatMoney(deadStockTotals.retailValue, currency)}
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                )}
              </Table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead>Branch</TableHead>
                    <TableHead className="text-right">Available</TableHead>
                    <TableHead className="text-right">Alert At</TableHead>
                    <TableHead className="text-right">Suggested Qty</TableHead>
                    {canViewCost && (
                      <TableHead className="text-right">Est. Cost</TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lowStockRows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={canViewCost ? 7 : 6}
                        className="py-10 text-center text-xs text-muted-foreground"
                      >
                        All items are above their alert threshold.
                      </TableCell>
                    </TableRow>
                  ) : (
                    lowStockRows.map((r) => (
                      <TableRow key={r.key} className="font-mono text-xs">
                        <TableCell className="font-sans font-medium">
                          {r.label}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {r.sku}
                        </TableCell>
                        <TableCell className="font-sans text-muted-foreground">
                          {r.branch}
                        </TableCell>
                        <TableCell
                          className={`text-right font-semibold ${
                            r.available <= 0
                              ? "text-destructive"
                              : "text-amber-600 dark:text-amber-400"
                          }`}
                        >
                          {formatQty(r.available, true)} {r.unit}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {formatQty(r.reorderPoint, true)}
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          {r.orderQty}
                        </TableCell>
                        {canViewCost && (
                          <TableCell className="text-right text-muted-foreground">
                            {formatMoney(r.estCost, currency)}
                          </TableCell>
                        )}
                      </TableRow>
                    ))
                  )}
                </TableBody>
                {lowStockRows.length > 0 && (
                  <TableFooter className="border-t-2 border-border bg-muted/70">
                    <TableRow className="font-mono text-xs font-semibold hover:bg-muted/70">
                      <TableCell colSpan={5} className="font-sans text-foreground">
                        Total ({lowStockRows.length} items)
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {lowStockTotals.orderQty}
                      </TableCell>
                      {canViewCost && (
                        <TableCell className="text-right text-foreground">
                          {formatMoney(lowStockTotals.estCost, currency)}
                        </TableCell>
                      )}
                    </TableRow>
                  </TableFooter>
                )}
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
