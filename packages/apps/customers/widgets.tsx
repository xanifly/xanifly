import { useMemo } from "react";
import { Users } from "lucide-react";
import { useSync } from "xansync";
import type { AppWidgetConfig, AppWidgetContext } from "xanos";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Skeleton,
} from "xanos/ui";
import { fetchAllOrgCustomersSummary } from "./lib/customerData";
import { formatMoney } from "./lib/customerUtils";

function CustomerDueWidget({ context }: { context: AppWidgetContext }) {
  const state = useSync(
    () =>
      context.orgId ? fetchAllOrgCustomersSummary(context.orgId) : Promise.resolve([]),
    [context.orgId],
  );

  const summary = useMemo(() => {
    const rows = state.data ?? [];
    const dueCustomers = rows.filter((c) => c.dueBalance > 0.01);
    return {
      totalDue: dueCustomers.reduce((sum, c) => sum + c.dueBalance, 0),
      count: dueCustomers.length,
    };
  }, [state.data]);

  return (
    <Card className="h-full gap-1.5 [--card-spacing:--spacing(4)]">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
        <CardTitle className="text-xs font-medium text-muted-foreground">
          Customer Due
        </CardTitle>
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-400">
          <Users className="size-3.5" />
        </span>
      </CardHeader>
      <CardContent>
        {state.isLoading && !(state.data?.length) ? (
          <Skeleton className="h-7 w-24" />
        ) : (
          <div className="font-mono text-xl font-semibold tracking-tight text-rose-600 dark:text-rose-400">
            {formatMoney(summary.totalDue, context.currency)}
          </div>
        )}
        <p className="mt-1 text-xs text-muted-foreground">
          {summary.count} customer{summary.count === 1 ? "" : "s"} with due
        </p>
      </CardContent>
    </Card>
  );
}

export const customerWidgets: readonly AppWidgetConfig[] = [
  {
    id: "customer_due_kpi",
    title: "Customer Due",
    description: "Total receivable balance across customers",
    category: "kpi",
    size: "1/4",
    defaultEnabled: true,
    order: 42,
    permission: "view",
    component: CustomerDueWidget,
  },
];
