import { useMemo } from "react";
import { AlertTriangle, Boxes } from "lucide-react";
import { useSync } from "xansync";
import type { AppWidgetConfig, AppWidgetContext } from "xanos";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Skeleton,
} from "xanos/ui";
import { fetchInventoryMeta, fetchInventoryStocks } from "./lib/inventoryData";
import { formatMoney } from "./lib/inventoryUtils";

function LowStockWidget({ context }: { context: AppWidgetContext }) {
  const state = useSync(
    () => (context.orgId ? fetchInventoryStocks(context.orgId) : Promise.resolve([])),
    [context.orgId],
  );

  const counts = useMemo(() => {
    const allowedSet = context.allowedBranchIds
      ? new Set(context.allowedBranchIds)
      : null;
    let low = 0;
    let out = 0;
    for (const s of state.data ?? []) {
      if (allowedSet && !allowedSet.has(s.branchId)) continue;
      if (context.branchId && s.branchId !== context.branchId) continue;
      const avail = Math.max(0, s.quantity - s.reserved);
      if (avail <= 0) out += 1;
      else if (avail <= s.reorderPoint) low += 1;
    }
    return { low, out };
  }, [state.data, context.branchId, context.allowedBranchIds]);

  return (
    <Card className="h-full gap-1.5 [--card-spacing:--spacing(4)]">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
        <CardTitle className="text-xs font-medium text-muted-foreground">
          Stock Alerts
        </CardTitle>
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-500/12 text-amber-600 dark:text-amber-400">
          <AlertTriangle className="size-3.5" />
        </span>
      </CardHeader>
      <CardContent>
        {state.isLoading && !(state.data?.length) ? (
          <Skeleton className="h-7 w-14" />
        ) : (
          <div className="font-mono text-xl font-semibold">
            {counts.low + counts.out}
          </div>
        )}
        <p className="mt-1 text-xs text-muted-foreground">
          {counts.low} low · {counts.out} out of stock
        </p>
      </CardContent>
    </Card>
  );
}

function StockValueWidget({ context }: { context: AppWidgetContext }) {
  const metaState = useSync(
    () => (context.orgId ? fetchInventoryMeta(context.orgId) : Promise.resolve(null)),
    [context.orgId],
  );
  const stocksState = useSync(
    () => (context.orgId ? fetchInventoryStocks(context.orgId) : Promise.resolve([])),
    [context.orgId],
  );

  const retailValue = useMemo(() => {
    const allowedSet = context.allowedBranchIds
      ? new Set(context.allowedBranchIds)
      : null;
    const vMap = new Map(
      (metaState.data?.variants ?? []).map((v) => [v.variantId, v.sellingPrice]),
    );
    let total = 0;
    for (const s of stocksState.data ?? []) {
      if (allowedSet && !allowedSet.has(s.branchId)) continue;
      if (context.branchId && s.branchId !== context.branchId) continue;
      total += s.quantity * (vMap.get(s.variantId) ?? 0);
    }
    return total;
  }, [metaState.data, stocksState.data, context.branchId, context.allowedBranchIds]);

  return (
    <Card className="h-full gap-1.5 [--card-spacing:--spacing(4)]">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
        <CardTitle className="text-xs font-medium text-muted-foreground">
          Stock Retail Value
        </CardTitle>
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sky-500/12 text-sky-600 dark:text-sky-400">
          <Boxes className="size-3.5" />
        </span>
      </CardHeader>
      <CardContent>
        {stocksState.isLoading && !(stocksState.data?.length) ? (
          <Skeleton className="h-7 w-24" />
        ) : (
          <div className="font-mono text-xl font-semibold tracking-tight">
            {formatMoney(retailValue, context.currency)}
          </div>
        )}
        <p className="mt-1 text-xs text-muted-foreground">
          Current on-hand inventory
        </p>
      </CardContent>
    </Card>
  );
}

export const inventoryWidgets: readonly AppWidgetConfig[] = [
  {
    id: "stock_alerts_kpi",
    title: "Stock Alerts",
    description: "Low-stock and out-of-stock SKU count",
    category: "alert",
    size: "1/4",
    defaultEnabled: true,
    order: 30,
    permission: "view",
    component: LowStockWidget,
  },
  {
    id: "stock_value_kpi",
    title: "Stock Retail Value",
    description: "Total selling value of current inventory",
    category: "kpi",
    size: "1/4",
    defaultEnabled: false,
    order: 35,
    permission: "view",
    component: StockValueWidget,
  },
];
