import { useMemo } from "react";
import { Building2 } from "lucide-react";
import { useSync } from "xansync";
import type { AppWidgetConfig, AppWidgetContext } from "xanos";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Skeleton,
} from "xanos/ui";
import { fetchAllOrgSuppliersSummary } from "./lib/supplierData";
import { formatMoney } from "./lib/supplierUtils";

function SupplierPayableWidget({ context }: { context: AppWidgetContext }) {
  const state = useSync(
    () =>
      context.orgId ? fetchAllOrgSuppliersSummary(context.orgId) : Promise.resolve([]),
    [context.orgId],
  );

  const summary = useMemo(() => {
    const rows = state.data ?? [];
    const dueSuppliers = rows.filter((s) => s.payableBalance > 0.01);
    return {
      totalPayable: dueSuppliers.reduce((sum, s) => sum + s.payableBalance, 0),
      count: dueSuppliers.length,
    };
  }, [state.data]);

  return (
    <Card className="h-full gap-1.5 [--card-spacing:--spacing(4)]">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
        <CardTitle className="text-xs font-medium text-muted-foreground">
          Supplier Payable
        </CardTitle>
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-teal-500/12 text-teal-600 dark:text-teal-400">
          <Building2 className="size-3.5" />
        </span>
      </CardHeader>
      <CardContent>
        {state.isLoading && !(state.data?.length) ? (
          <Skeleton className="h-7 w-24" />
        ) : (
          <div className="font-mono text-xl font-semibold tracking-tight">
            {formatMoney(summary.totalPayable, context.currency)}
          </div>
        )}
        <p className="mt-1 text-xs text-muted-foreground">
          {summary.count} vendor{summary.count === 1 ? "" : "s"} pending
        </p>
      </CardContent>
    </Card>
  );
}

export const supplierWidgets: readonly AppWidgetConfig[] = [
  {
    id: "supplier_payable_kpi",
    title: "Supplier Payable",
    description: "Total unpaid bills owed to suppliers",
    category: "kpi",
    size: "1/4",
    defaultEnabled: false,
    order: 44,
    permission: "view",
    component: SupplierPayableWidget,
  },
];
