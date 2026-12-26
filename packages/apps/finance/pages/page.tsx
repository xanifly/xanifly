import { useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  CreditCard,
  Landmark,
  Plus,
  TrendingUp,
  Wallet,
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
  fetchAccountBalanceHistory,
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

function KpiSparkline({
  points,
  color,
  id,
}: {
  points: number[];
  color: string;
  id: string;
}) {
  const data = points.length >= 2 ? points : [0, 0];
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min;
  const width = 260;
  const height = 54;
  const topPad = 8;
  const bottomPad = 4;
  const plotH = height - topPad - bottomPad;

  const coords = data.map((val, i) => {
    const x = (i / (data.length - 1)) * width;
    const norm = range > 0 ? (val - min) / range : 0.4;
    const y = topPad + (1 - norm) * plotH;
    return { x, y };
  });

  const first = coords[0];
  if (!first) return null;

  let linePath = `M ${first.x.toFixed(1)} ${first.y.toFixed(1)}`;
  for (let i = 1; i < coords.length; i++) {
    const prev = coords[i - 1];
    const curr = coords[i];
    if (!prev || !curr) continue;
    const cx = ((prev.x + curr.x) / 2).toFixed(1);
    linePath += ` C ${cx} ${prev.y.toFixed(1)}, ${cx} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }

  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;
  const gradId = `kpi-spark-${id}`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className="pointer-events-none h-12 w-full"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.24" />
          <stop offset="100%" stopColor={color} stopOpacity="0.01" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function getAccountIcon(type: "cash" | "bank" | "mfs", name: string) {
  const n = name.toLowerCase();
  if (n.includes("card") || n.includes("visa") || n.includes("master")) {
    return CreditCard;
  }
  if (type === "cash") return Banknote;
  if (type === "mfs") return Wallet;
  return Landmark;
}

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

  const metaState = useSync(async () => {
    const meta = await fetchFinanceMeta(orgId);
    const history = await fetchAccountBalanceHistory(orgId, meta.accounts, 14);
    return { ...meta, history };
  }, [orgId]);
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

  const meta = metaState.data ?? { ...EMPTY_FINANCE_META, history: {} as Record<number, number[]> };
  const txs = txState.data ?? [];
  const pnl = pnlState.data;

  const activeAccounts = useMemo(
    () => meta.accounts.filter((a) => a.status === "active"),
    [meta.accounts],
  );

  const totalBalance = useMemo(
    () => activeAccounts.reduce((sum, a) => sum + a.currentBalance, 0),
    [activeAccounts],
  );

  const catMap = useMemo(() => {
    const map = new Map<number, { name: string; color: string }>();
    for (const c of meta.categories) {
      map.set(c.id, {
        name: c.name,
        color: c.color || "#64748b",
      });
    }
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

  // Combined live balance sparkline across active accounts (last 14 days)
  const balanceSparkline = useMemo(() => {
    const len = 14;
    const sum = new Array<number>(len).fill(0);
    for (const acc of activeAccounts) {
      const series = meta.history[acc.id];
      if (!series || series.length === 0) {
        for (let i = 0; i < len; i++) sum[i] = (sum[i] ?? 0) + acc.currentBalance;
        continue;
      }
      for (let i = 0; i < len; i++) {
        const val = series[i] ?? series[series.length - 1] ?? acc.currentBalance;
        sum[i] = (sum[i] ?? 0) + val;
      }
    }
    return sum;
  }, [activeAccounts, meta.history]);

  // Daily sparklines derived from selected date range transactions
  const expenseSparkline = useMemo(() => {
    if (chartData.length >= 2) return chartData.map((d) => d.expense);
    const v = chartData[0]?.expense ?? 0;
    return [0, v];
  }, [chartData]);

  const incomeSparkline = useMemo(() => {
    if (chartData.length >= 2) return chartData.map((d) => d.income);
    const v = chartData[0]?.income ?? 0;
    return [0, v];
  }, [chartData]);

  const netCashSparkline = useMemo(() => {
    if (chartData.length >= 2) return chartData.map((d) => d.income - d.expense);
    const d = chartData[0];
    return [0, d ? d.income - d.expense : 0];
  }, [chartData]);

  // Top expense categories breakdown
  const expenseBreakdown = useMemo(() => {
    const totals = new Map<number, number>();
    let grand = 0;
    for (const t of txs) {
      if (t.type !== "expense") continue;
      const cid = t.categoryId ?? 0;
      totals.set(cid, (totals.get(cid) ?? 0) + t.amount);
      grand += t.amount;
    }
    return Array.from(totals.entries())
      .map(([cid, amount]) => {
        const metaCat = catMap.get(cid);
        return {
          id: cid,
          name: metaCat?.name ?? "Uncategorized",
          color: metaCat?.color ?? "#94a3b8",
          amount,
          percent: grand > 0 ? Math.round((amount / grand) * 100) : 0,
        };
      })
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);
  }, [txs, catMap]);

  const totalRevenue = (pnl?.salesRevenue ?? 0) + (pnl?.otherIncome ?? 0);
  const totalExpenses = pnl?.totalExpenses ?? 0;
  const netCashflow = pnl?.netCashflow ?? 0;
  const savingsMargin =
    totalRevenue > 0 ? Math.round((netCashflow / totalRevenue) * 1000) / 10 : 0;

  const { totalTransfers, transferCount, transferSparkline } = useMemo(() => {
    let sum = 0;
    let count = 0;
    const byDay = new Map<string, number>();
    for (const t of txs) {
      if (t.type !== "transfer") continue;
      sum += t.amount;
      count += 1;
      const day = t.occurredAt.slice(0, 10);
      byDay.set(day, (byDay.get(day) ?? 0) + t.amount);
    }
    const sorted = Array.from(byDay.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => v);
    const spark =
      sorted.length >= 2 ? sorted : [0, sorted[0] ?? 0];
    return { totalTransfers: sum, transferCount: count, transferSparkline: spark };
  }, [txs]);

  // Income grouped by source app (Orders, POS, Services, Manual, etc.)
  const incomeBySource = useMemo(() => {
    const map = new Map<string, { label: string; amount: number; count: number; color: string }>();
    const palette = ["#3b82f6", "#10b981", "#8b5cf6", "#f59e0b", "#06b6d4", "#ec4899"];
    let grand = 0;
    for (const t of txs) {
      if (t.type !== "income") continue;
      const key = (t.sourceApp ?? "manual").toLowerCase();
      const label =
        key === "manual"
          ? "Manual Entry"
          : key.charAt(0).toUpperCase() + key.slice(1);
      const cur = map.get(key) ?? { label, amount: 0, count: 0, color: palette[map.size % palette.length] ?? "#3b82f6" };
      cur.amount += t.amount;
      cur.count += 1;
      grand += t.amount;
      map.set(key, cur);
    }
    return Array.from(map.entries())
      .map(([key, v]) => ({
        key,
        ...v,
        percent: grand > 0 ? Math.round((v.amount / grand) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
  }, [txs]);

  // Per-account In / Out activity within selected date range
  const accountFlowMap = useMemo(() => {
    const map = new Map<number, { inAmt: number; outAmt: number }>();
    const ensure = (id: number) => {
      let cur = map.get(id);
      if (!cur) {
        cur = { inAmt: 0, outAmt: 0 };
        map.set(id, cur);
      }
      return cur;
    };
    for (const t of txs) {
      if (t.type === "income") {
        ensure(t.accountId).inAmt += t.amount;
      } else if (t.type === "expense") {
        ensure(t.accountId).outAmt += t.amount;
      } else if (t.type === "transfer") {
        ensure(t.accountId).outAmt += t.amount;
        if (t.toAccountId) ensure(t.toAccountId).inAmt += t.amount;
      }
    }
    return map;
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
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-9"
                  onClick={() =>
                    Drawer.open(
                      "finance:transaction",
                      {
                        type: "income",
                        branchId: effectiveBranchId ?? workspace.branch.id,
                      },
                      {
                        title: "Record Income",
                        onSuccess: reloadAll,
                      },
                    )
                  }
                >
                  <ArrowUpRight className="mr-1 size-3.5 text-emerald-600 dark:text-emerald-400" />
                  Income
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-9"
                  onClick={() =>
                    Drawer.open(
                      "finance:transaction",
                      {
                        type: "transfer",
                        branchId: effectiveBranchId ?? workspace.branch.id,
                      },
                      {
                        title: "Transfer Funds",
                        onSuccess: reloadAll,
                      },
                    )
                  }
                >
                  <ArrowLeftRight className="mr-1 size-3.5 text-violet-600 dark:text-violet-400" />
                  Transfer
                </Button>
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
                  <Plus className="mr-1 size-4" />
                  Expense
                </Button>
              </div>
            )}
          </div>
        }
      />

      {/* 5 Balanced KPI Cards (100% live from finance_transactions) */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {/* 1. Cash & Bank Balance */}
        <Card className="group relative overflow-hidden border bg-card py-0 transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-500/40 hover:shadow-md">
          <div className="pointer-events-none absolute -right-6 -top-6 size-20 rounded-full bg-emerald-500/10 blur-xl" />
          <CardContent className="relative flex h-full flex-col justify-between p-0">
            <div className="flex flex-col gap-2.5 px-4 pt-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Balance
                </span>
                <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                  <Landmark className="size-3.5" />
                </span>
              </div>
              {metaState.isLoading ? (
                <Skeleton className="h-7 w-28" />
              ) : (
                <div>
                  <div className="truncate font-mono text-lg font-bold tracking-tight tabular-nums">
                    {formatMoney(totalBalance, currency)}
                  </div>
                  <p className="mt-1 truncate text-[11px] text-muted-foreground">
                    {activeAccounts.length} active account
                    {activeAccounts.length === 1 ? "" : "s"} · 14d
                  </p>
                </div>
              )}
            </div>
            <div className="mt-2">
              <KpiSparkline
                id="balance"
                color="#10b981"
                points={balanceSparkline}
              />
            </div>
          </CardContent>
        </Card>

        {/* 2. Total Income */}
        <Card className="group relative overflow-hidden border bg-card py-0 transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-500/40 hover:shadow-md">
          <div className="pointer-events-none absolute -right-6 -top-6 size-20 rounded-full bg-blue-500/10 blur-xl" />
          <CardContent className="relative flex h-full flex-col justify-between p-0">
            <div className="flex flex-col gap-2.5 px-4 pt-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Total Income
                </span>
                <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-blue-500/12 text-blue-600 dark:text-blue-400">
                  <ArrowUpRight className="size-3.5" />
                </span>
              </div>
              {pnlState.isLoading ? (
                <Skeleton className="h-7 w-28" />
              ) : (
                <div>
                  <div className="truncate font-mono text-lg font-bold tracking-tight tabular-nums">
                    {formatMoney(totalRevenue, currency)}
                  </div>
                  <p className="mt-1 truncate text-[11px] text-muted-foreground">
                    {txs.filter((t) => t.type === "income").length} income
                    entries
                  </p>
                </div>
              )}
            </div>
            <div className="mt-2">
              <KpiSparkline
                id="income"
                color="#3b82f6"
                points={incomeSparkline}
              />
            </div>
          </CardContent>
        </Card>

        {/* 3. Total Expenses */}
        <Card className="group relative overflow-hidden border bg-card py-0 transition-all duration-200 hover:-translate-y-0.5 hover:border-rose-500/40 hover:shadow-md">
          <div className="pointer-events-none absolute -right-6 -top-6 size-20 rounded-full bg-rose-500/10 blur-xl" />
          <CardContent className="relative flex h-full flex-col justify-between p-0">
            <div className="flex flex-col gap-2.5 px-4 pt-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Expenses
                </span>
                <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-rose-500/12 text-rose-600 dark:text-rose-400">
                  <ArrowDownRight className="size-3.5" />
                </span>
              </div>
              {pnlState.isLoading ? (
                <Skeleton className="h-7 w-28" />
              ) : (
                <div>
                  <div className="truncate font-mono text-lg font-bold tracking-tight tabular-nums text-rose-500">
                    {formatMoney(totalExpenses, currency)}
                  </div>
                  <p className="mt-1 truncate text-[11px] text-muted-foreground">
                    {txs.filter((t) => t.type === "expense").length} expense
                    entries
                  </p>
                </div>
              )}
            </div>
            <div className="mt-2">
              <KpiSparkline
                id="expense"
                color="#f43f5e"
                points={expenseSparkline}
              />
            </div>
          </CardContent>
        </Card>

        {/* 4. Internal Transfers */}
        <Card className="group relative overflow-hidden border bg-card py-0 transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-500/40 hover:shadow-md">
          <div className="pointer-events-none absolute -right-6 -top-6 size-20 rounded-full bg-violet-500/10 blur-xl" />
          <CardContent className="relative flex h-full flex-col justify-between p-0">
            <div className="flex flex-col gap-2.5 px-4 pt-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Transfers
                </span>
                <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-violet-500/12 text-violet-600 dark:text-violet-400">
                  <ArrowLeftRight className="size-3.5" />
                </span>
              </div>
              {txState.isLoading ? (
                <Skeleton className="h-7 w-28" />
              ) : (
                <div>
                  <div className="truncate font-mono text-lg font-bold tracking-tight tabular-nums">
                    {formatMoney(totalTransfers, currency)}
                  </div>
                  <p className="mt-1 truncate text-[11px] text-muted-foreground">
                    {transferCount} internal move
                    {transferCount === 1 ? "" : "s"}
                  </p>
                </div>
              )}
            </div>
            <div className="mt-2">
              <KpiSparkline
                id="transfers"
                color="#8b5cf6"
                points={transferSparkline}
              />
            </div>
          </CardContent>
        </Card>

        {/* 5. Net Cashflow */}
        <Card
          className={`group relative overflow-hidden border bg-card py-0 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
            netCashflow >= 0
              ? "hover:border-emerald-500/40"
              : "hover:border-rose-500/40"
          }`}
        >
          <div
            className={`pointer-events-none absolute -right-6 -top-6 size-20 rounded-full blur-xl ${
              netCashflow >= 0 ? "bg-emerald-500/10" : "bg-rose-500/10"
            }`}
          />
          <CardContent className="relative flex h-full flex-col justify-between p-0">
            <div className="flex flex-col gap-2.5 px-4 pt-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Net Cashflow
                </span>
                <span
                  className={`flex size-7 shrink-0 items-center justify-center rounded-lg ${
                    netCashflow >= 0
                      ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                      : "bg-rose-500/12 text-rose-600 dark:text-rose-400"
                  }`}
                >
                  <TrendingUp className="size-3.5" />
                </span>
              </div>
              {pnlState.isLoading ? (
                <Skeleton className="h-7 w-28" />
              ) : (
                <div>
                  <div
                    className={`truncate font-mono text-lg font-bold tracking-tight tabular-nums ${
                      netCashflow >= 0 ? "text-emerald-500" : "text-rose-500"
                    }`}
                  >
                    {netCashflow >= 0 ? "+" : ""}
                    {formatMoney(netCashflow, currency)}
                  </div>
                  <p className="mt-1 truncate text-[11px] text-muted-foreground">
                    Margin: {savingsMargin}%
                  </p>
                </div>
              )}
            </div>
            <div className="mt-2">
              <KpiSparkline
                id="cashflow"
                color={netCashflow >= 0 ? "#10b981" : "#f43f5e"}
                points={netCashSparkline}
              />
            </div>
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
              meta.accounts.slice(0, 5).map((acc) => {
                const AccIcon = getAccountIcon(acc.type, acc.name);
                const flow = accountFlowMap.get(acc.id);
                return (
                  <div
                    key={acc.id}
                    className="flex items-center justify-between gap-2.5 rounded-lg border px-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted/60 text-muted-foreground">
                        {acc.logo ? (
                          <img
                            src={acc.logo}
                            alt={acc.name}
                            className="size-full object-contain"
                          />
                        ) : (
                          <AccIcon className="size-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium">
                          {acc.name}
                        </div>
                        <div className="truncate text-[10px] text-muted-foreground">
                          {acc.isDefault
                            ? "Default"
                            : FINANCE_ACCOUNT_TYPE_META[acc.type].label}
                          {flow && (flow.inAmt > 0 || flow.outAmt > 0) ? (
                            <span className="ml-1.5 font-mono">
                              <span className="text-emerald-600 dark:text-emerald-400">
                                +{Math.round(flow.inAmt)}
                              </span>
                              {" / "}
                              <span className="text-rose-500">
                                -{Math.round(flow.outAmt)}
                              </span>
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-semibold tabular-nums">
                      {formatMoney(acc.currentBalance, currency)}
                    </span>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      {/* Income by Source + Expense Breakdown + Recent Transactions */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-5">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">
                Income by Source
              </CardTitle>
              <CardDescription className="text-xs">
                Incoming money by app or manual entry
              </CardDescription>
            </CardHeader>
            <CardContent>
              {incomeBySource.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  No income recorded in selected date range.
                </p>
              ) : (
                <div className="space-y-3">
                  {incomeBySource.map((item) => (
                    <div key={item.key} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="size-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="truncate font-medium">
                            {item.label}
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            ({item.count})
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            {item.percent}%
                          </span>
                          <span className="font-mono font-semibold tabular-nums">
                            {formatMoney(item.amount, currency)}
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.max(item.percent, 3)}%`,
                            backgroundColor: item.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
              <div>
                <CardTitle className="text-sm font-semibold">
                  Expense Breakdown
                </CardTitle>
                <CardDescription className="text-xs">
                  Top spending categories in range
                </CardDescription>
              </div>
              <Button
                variant="ghost"
                size="xs"
                onClick={() => navigate(`${baseHref}/categories`)}
              >
                Categories
                <ArrowRight className="ml-1 size-3" />
              </Button>
            </CardHeader>
            <CardContent>
              {expenseBreakdown.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  No expenses in selected date range.
                </p>
              ) : (
                <div className="space-y-3">
                  {expenseBreakdown.map((item) => (
                    <div key={item.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="size-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="truncate font-medium">
                            {item.name}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            {item.percent}%
                          </span>
                          <span className="font-mono font-semibold tabular-nums">
                            {formatMoney(item.amount, currency)}
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.max(item.percent, 3)}%`,
                            backgroundColor: item.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="lg:col-span-7">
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
                          {tx.sourceApp ? (
                            <Badge variant="outline" className="text-[10px] capitalize">
                              {tx.sourceApp}
                            </Badge>
                          ) : null}
                          <span className="truncate font-medium">
                            {tx.type === "transfer"
                              ? `${accMap.get(tx.accountId) ?? "Account"} → ${accMap.get(tx.toAccountId ?? 0) ?? "Account"}`
                              : (catMap.get(tx.categoryId ?? 0)?.name ??
                                tx.note ??
                                metaInfo.label)}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                          {formatShortDate(tx.occurredAt)} ·{" "}
                          {accMap.get(tx.accountId) ?? "Account"}
                          {tx.sourceRef ? ` · ${tx.sourceRef}` : ""}
                          {tx.note ? ` · ${tx.note}` : ""}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 font-mono text-sm font-semibold tabular-nums ${
                          tx.type === "income"
                            ? "text-emerald-500"
                            : tx.type === "expense"
                              ? "text-rose-500"
                              : "text-foreground"
                        }`}
                      >
                        {tx.type === "income"
                          ? "+"
                          : tx.type === "expense"
                            ? "-"
                            : ""}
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
    </div>
  );
}
