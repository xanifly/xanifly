import { PackagePlus } from "lucide-react";
import { useSync } from "xansync";
import type { AppWidgetConfig, AppWidgetContext } from "xanos";
import { Card, CardContent, Skeleton } from "xanos/ui";
import { fetchPurchases } from "./lib/purchaseData";
import { formatMoney } from "./lib/purchaseUtils";

function OpenPurchasesWidget({ context }: { context: AppWidgetContext }) {
  const state = useSync(
    () =>
      fetchPurchases({
        orgId: context.orgId,
        branchId: context.branchId,
        status: "ordered",
      }),
    [context.orgId, context.branchId],
  );
  const rows = state.data ?? [];
  const total = rows.reduce((s, r) => s + r.totalAmount, 0);

  return (
    <Card className="h-full py-0">
      <CardContent className="flex h-full flex-col justify-between gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            Open Purchases
          </span>
          <span className="flex size-7 items-center justify-center rounded-full bg-indigo-500/10 text-indigo-500">
            <PackagePlus className="size-3.5" />
          </span>
        </div>
        {state.isLoading ? (
          <Skeleton className="h-7 w-28" />
        ) : (
          <div>
            <div className="font-mono text-xl font-bold">
              {formatMoney(total, context.currency)}
            </div>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {rows.length} awaiting receipt
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export const purchaseWidgets: readonly AppWidgetConfig[] = [
  {
    id: "open_purchases_kpi",
    title: "Open Purchase Orders",
    description: "Total value of POs awaiting stock receipt",
    category: "kpi",
    size: "1/4",
    order: 47,
    component: OpenPurchasesWidget,
  },
];
