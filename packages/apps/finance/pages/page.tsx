import { useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Landmark,
  Plus,
  TrendingUp,
} from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
import { Drawer, orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  DateRangeFilter,
  makeDateRangePreset,
  type DateRangeValue,
} from "@xanos/inventory/date-range";
import {
  Area,
  AreaChart,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CartesianGrid,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  SectionPageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  XAxis,
  YAxis,
  type ChartConfig,
} from "xanos/ui";
import {
  EMPTY_FINANCE_META,
  fetchFinanceMeta,
  fetchFinanceTransactions,
  fetchProfitAndLoss,
} from "../lib/financeData";
import {
  FINANCE_ACCOUNT_TYPE_META,
  FINANCE_TX_TYPE_META,
  formatMoney,
  formatShortDate,
} from "../lib/financeUtils";
import { financePermission } from "../permission";

const chartConfig: ChartConfig = {
  income: { label: "Income", color: "#10b981" },
  expense: { label: "Expense", color: "#f43f5e" },
};

export default function FinanceOverviewPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const isOwner = Boolean(workspace?.org.isOwner);
  const currency = workspace?.org.currency ?? "BDT";
  const canCreate = financePermission.has("create");

  const [branchFilter, setBranchFilter] = useState<string>(
    isOwner ? "all" : String(workspace?.branch.id ?? ""),
  );
  const [dateRange, setDateRange] = useState<DateRangeValue>(() =>
    makeDateRangePreset("month"),
  );

  const effectiveBranchId =
    !isOwner
      ? (workspace?.branch.id ?? null)
      : branchFilter !== "all"
        ? Number(branchFilter)
        : null;

  const metaState = useSync(() => fetchFinanceMeta(orgId), [orgId]);
  const txState = useSync(
    () =>
      fetchFinanceTransactions({
        orgId,
        branchId: effectiveBranchId,
        from: dateRange.from,
        to: dateRange.to,
      }),
    [orgId, effectiveBranchId, dateRange.from, dateRange.to],
  );
  const pnlState = useSync(
    () =>
      fetchProfitAndLoss({
        orgId,
        branchId: effectiveBranchId,
        from: dateRange.from,
        to: dateRange.to,
      }),
    [orgId, effectiveBranchId, dateRange.from, dateRange.to],
  );

  const meta = metaState.data ?? EMPTY_FINANCE_META;
  const txs = txState.data ?? [];
  const pnl = pnlState.data;

  const totalBalance = useMemo(
    () =>
      meta.accounts
        .filter((a) => a.status === "active")
        .reduce((sum, a) => sum + a.currentBalance, 0),
    [meta.accounts],
  );

  const catMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const c of meta.categories) map.set(c.id, c.name);
    return map;
  }, [meta.categories]);

  const accMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const a of meta.accounts) map.set(a.id, a.name);
    return map;
  }, [meta.accounts]);

  const chartData = useMemo(() => {
    const map = new Map<string, { date: string; income: number; expense: number }>();
    for (const t of txs) {
      if (t.type === "transfer") continue;
      const day = t.occurredAt.slice(0, 10);
      const cur = map.get(day) ?? { date: day, income: 0, expense: 0 };
      if (t.type === "income") cur.income += t.amount;
      else if (t.type === "expense") cur.expense += t.amount;
      map.set(day, cur);
    }
    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [txs]);

  if (!workspace) return null;
  const baseHref = `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/finance`;

  const reloadAll = () => {
    void metaState.reload();
    void txState.reload();
    void pnlState.reload();
  };

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Finance Overview"
        description="Track accounts, income, operating expenses & real net profit"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isOwner && workspace.branches.length > 1 && (
              <Select
                value={branchFilter}
                onValueChange={(v) => setBranchFilter(v ?? "all")}
              >
                <SelectTrigger className="h-9 w-40">
                  <SelectValue>
                    {branchFilter === "all"
                      ? "All Branches"
                      : (workspace.branches.find(
                          (b) => String(b.id) === branchFilter,
                        )?.name ?? "Branch")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Branches</SelectItem>
                  {workspace.branches.map((b) => (
                    <SelectItem key={b.id} value={String(b.id)}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <DateRangeFilter value={dateRange} onChange={setDateRange} />

            {canCreate && (
              <Button
                size="sm"
                className="h-9"
                onClick={() =>
                  Drawer.open(
                    "finance:transaction",
                    {
                      type: "expense",
                      branchId: effectiveBranchId ?? workspace.branch.id,
                    },
                    {
                      title: "Record Expense",
                      onSuccess: reloadAll,
                    },
                  )
                }
              >
                <Plus className="mr-1.5 size-4" />
                Add Expense
              </Button>
            )}
          </div>
        }
      />

      {/* KPI Row */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="py-0">
          <CardContent className="flex flex-col gap-2 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                Cash &amp; Bank Balance
              </span>
              <span className="flex size-7 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
                <Landmark className="size-3.5" />
              </span>
            </div>
            {metaState.isLoading ? (
              <Skeleton className="h-7 w-28" />
            ) : (
              <div>
                <div className="font-mono text-xl font-bold">
                  {formatMoney(totalBalance, currency)}
                </div>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {meta.accounts.filter((a) => a.status === "active").length}{" "}
                  active accounts
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="py-0">
          <CardContent className="flex flex-col gap-2 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                Total Expenses
              </span>
              <span className="flex size-7 items-center justify-center rounded-full bg-rose-500/10 text-rose-500">
                <ArrowDownRight className="size-3.5" />
              </span>
            </div>
            {pnlState.isLoading ? (
              <Skeleton className="h-7 w-28" />
            ) : (
              <div>
                <div className="font-mono text-xl font-bold text-rose-500">
                  {formatMoney(pnl?.totalExpenses ?? 0, currency)}
                </div>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Operating expenses
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="py-0">
          <CardContent className="flex flex-col gap-2 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                Sales + Other Income
              </span>
              <span className="flex size-7 items-center justify-center rounded-full bg-blue-500/10 text-blue-500">
                <ArrowUpRight className="size-3.5" />
              </span>
            </div>
            {pnlState.isLoading ? (
              <Skeleton className="h-7 w-28" />
            ) : (
              <div>
                <div className="font-mono text-xl font-bold">
                  {formatMoney(
                    (pnl?.salesRevenue ?? 0) + (pnl?.otherIncome ?? 0),
                    currency,
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {pnl?.salesCount ?? 0} orders + other income
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="py-0">
          <CardContent className="flex flex-col gap-2 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                Net Profit
              </span>
              <span className="flex size-7 items-center justify-center rounded-full bg-primary/10 text-primary">
                <TrendingUp className="size-3.5" />
              </span>
            </div>
            {pnlState.isLoading ? (
              <Skeleton className="h-7 w-28" />
            ) : (
              <div>
                <div
                  className={`font-mono text-xl font-bold ${
                    (pnl?.netProfit ?? 0) >= 0
                      ? "text-emerald-500"
                      : "text-rose-500"
                  }`}
                >
                  {formatMoney(pnl?.netProfit ?? 0, currency)}
                </div>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Gross profit + income − expenses
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Chart + Accounts */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">
              Income vs Expenses
            </CardTitle>
            <CardDescription className="text-xs">
              Daily cash entries recorded in Finance
            </CardDescription>
          </CardHeader>
          <CardContent>
            {chartData.length === 0 ? (
              <div className="flex h-56 items-center justify-center text-xs text-muted-foreground">
                No transactions in selected date range.
              </div>
            ) : (
              <ChartContainer config={chartConfig} className="h-56 w-full">
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11 }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11 }}
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Area
                    type="monotone"
                    dataKey="income"
                    stroke="#10b981"
                    fill="#10b981"
                    fillOpacity={0.18}
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="expense"
                    stroke="#f43f5e"
                    fill="#f43f5e"
                    fillOpacity={0.16}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="text-sm font-semibold">Accounts</CardTitle>
              <CardDescription className="text-xs">
                Live cash, bank &amp; MFS balances
              </CardDescription>
            </div>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => navigate(`${baseHref}/accounts`)}
            >
              View
              <ArrowRight className="ml-1 size-3" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {meta.accounts.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                No accounts yet.
              </p>
            ) : (
              meta.accounts.slice(0, 5).map((acc) => (
                <div
                  key={acc.id}
                  className="flex items-center justify-between rounded-lg border px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium">
                      {acc.name}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {FINANCE_ACCOUNT_TYPE_META[acc.type].label}
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold">
                    {formatMoney(acc.currentBalance, currency)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Transactions */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
          <div>
            <CardTitle className="text-sm font-semibold">
              Recent Transactions
            </CardTitle>
            <CardDescription className="text-xs">
              Latest expenses, income &amp; transfers
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            size="xs"
            onClick={() => navigate(`${baseHref}/transactions`)}
          >
            All Transactions
            <ArrowRight className="ml-1 size-3" />
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {txs.length === 0 ? (
            <p className="py-10 text-center text-xs text-muted-foreground">
              No transactions recorded yet.
            </p>
          ) : (
            <div className="divide-y border-t">
              {txs.slice(0, 8).map((tx) => {
                const metaInfo = FINANCE_TX_TYPE_META[tx.type];
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 px-5 py-3 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={metaInfo.badgeVariant}
                          className="text-[10px]"
                        >
                          {metaInfo.label}
                        </Badge>
                        <span className="truncate font-medium">
                          {tx.type === "transfer"
                            ? `${accMap.get(tx.accountId) ?? "Account"} → ${accMap.get(tx.toAccountId ?? 0) ?? "Account"}`
                            : (catMap.get(tx.categoryId ?? 0) ??
                              tx.note ??
                              metaInfo.label)}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                        {formatShortDate(tx.occurredAt)} ·{" "}
                        {accMap.get(tx.accountId) ?? "Account"}
                        {tx.note ? ` · ${tx.note}` : ""}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-sm font-semibold ${
                        tx.type === "income"
                          ? "text-emerald-500"
                          : tx.type === "expense"
                            ? "text-rose-500"
                            : "text-foreground"
                      }`}
                    >
                      {tx.type === "income" ? "+" : tx.type === "expense" ? "-" : ""}
                      {formatMoney(tx.amount, currency)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
