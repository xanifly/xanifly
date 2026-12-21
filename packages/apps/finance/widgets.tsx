import { ArrowDownRight, Landmark } from "lucide-react";
import { useSync } from "xansync";
import type { AppWidgetConfig, AppWidgetContext } from "xanos";
import { Card, CardContent, Skeleton } from "xanos/ui";
import { fetchFinanceMeta, fetchFinanceTransactions } from "./lib/financeData";
import { formatMoney } from "./lib/financeUtils";

function TodayExpensesWidget({ context }: { context: AppWidgetContext }) {
  const state = useSync(
    () =>
      fetchFinanceTransactions({
        orgId: context.orgId,
        branchId: context.branchId,
        type: "expense",
        from: context.dateRange.from,
        to: context.dateRange.to,
      }),
    [
      context.orgId,
      context.branchId,
      context.dateRange.from,
      context.dateRange.to,
    ],
  );

  const rows = state.data ?? [];
  const total = rows.reduce((sum, r) => sum + r.amount, 0);

  return (
    <Card className="h-full py-0">
      <CardContent className="flex h-full flex-col justify-between gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            Expenses
          </span>
          <span className="flex size-7 items-center justify-center rounded-full bg-rose-500/10 text-rose-500">
            <ArrowDownRight className="size-3.5" />
          </span>
        </div>
        {state.isLoading ? (
          <Skeleton className="h-7 w-28" />
        ) : (
          <div>
            <div className="font-mono text-xl font-bold tracking-tight text-foreground">
              {formatMoney(total, context.currency)}
            </div>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {rows.length} entr{rows.length === 1 ? "y" : "ies"} today
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function CashBalanceWidget({ context }: { context: AppWidgetContext }) {
  const state = useSync(() => fetchFinanceMeta(context.orgId), [context.orgId]);
  const accounts = (state.data?.accounts ?? []).filter(
    (a) => a.status === "active",
  );
  const total = accounts.reduce((sum, a) => sum + a.currentBalance, 0);

  return (
    <Card className="h-full py-0">
      <CardContent className="flex h-full flex-col justify-between gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            Cash &amp; Bank
          </span>
          <span className="flex size-7 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
            <Landmark className="size-3.5" />
          </span>
        </div>
        {state.isLoading ? (
          <Skeleton className="h-7 w-28" />
        ) : (
          <div>
            <div className="font-mono text-xl font-bold tracking-tight text-foreground">
              {formatMoney(total, context.currency)}
            </div>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {accounts.length} active account{accounts.length === 1 ? "" : "s"}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export const financeWidgets: readonly AppWidgetConfig[] = [
  {
    id: "expense_kpi",
    title: "Today's Expenses",
    description: "Total operating expenses recorded today",
    category: "kpi",
    size: "1/4",
    order: 45,
    component: TodayExpensesWidget,
  },
  {
    id: "cash_balance_kpi",
    title: "Cash & Bank Balance",
    description: "Combined balance across all active accounts",
    category: "kpi",
    size: "1/4",
    order: 46,
    component: CashBalanceWidget,
  },
];
