import { useMemo, useState } from "react";
import { Download, Printer } from "lucide-react";
import { useSync } from "xansync";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  DateRangeFilter,
  makeDateRangePreset,
  type DateRangeValue,
} from "@xanos/inventory/date-range";
import {
  Button,
  Card,
  SectionPageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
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
  EMPTY_FINANCE_META,
  fetchFinanceMeta,
  fetchFinanceTransactions,
  fetchProfitAndLoss,
} from "../../lib/financeData";
import {
  exportRowsToCsv,
  FINANCE_ACCOUNT_TYPE_META,
  formatMoney,
} from "../../lib/financeUtils";

export default function FinanceReportsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const isOwner = Boolean(workspace?.org.isOwner);
  const currency = workspace?.org.currency ?? "BDT";

  const [tab, setTab] = useState<"pnl" | "category" | "account">("pnl");
  const [branchFilter, setBranchFilter] = useState<string>(
    isOwner ? "all" : String(workspace?.branch.id ?? ""),
  );
  const [dateRange, setDateRange] = useState<DateRangeValue>(() =>
    makeDateRangePreset("month"),
  );

  const effectiveBranchId = !isOwner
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
  const pnl = pnlState.data ?? {
    salesRevenue: 0,
    salesCount: 0,
    cogs: 0,
    grossProfit: 0,
    otherIncome: 0,
    totalExpenses: 0,
    netProfit: 0,
    netCashflow: 0,
  };

  const byCategory = useMemo(() => {
    const catMap = new Map(meta.categories.map((c) => [c.id, c]));
    const map = new Map<
      string,
      { name: string; type: string; count: number; total: number }
    >();
    for (const tx of txs) {
      if (tx.type === "transfer") continue;
      const cat = tx.categoryId ? catMap.get(tx.categoryId) : undefined;
      const key = `${tx.type}:${cat?.id ?? "uncategorized"}`;
      const cur = map.get(key) ?? {
        name: cat?.name ?? "Uncategorized",
        type: tx.type,
        count: 0,
        total: 0,
      };
      cur.count += 1;
      cur.total += tx.amount;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [txs, meta.categories]);

  const byAccount = useMemo(() => {
    const map = new Map<
      number,
      {
        name: string;
        type: string;
        inflow: number;
        outflow: number;
        balance: number;
      }
    >();
    for (const acc of meta.accounts) {
      map.set(acc.id, {
        name: acc.name,
        type: FINANCE_ACCOUNT_TYPE_META[acc.type].label,
        inflow: 0,
        outflow: 0,
        balance: acc.currentBalance,
      });
    }
    for (const tx of txs) {
      const src = map.get(tx.accountId);
      if (src) {
        if (tx.type === "income") src.inflow += tx.amount;
        else src.outflow += tx.amount;
      }
      if (tx.type === "transfer" && tx.toAccountId) {
        const dest = map.get(tx.toAccountId);
        if (dest) dest.inflow += tx.amount;
      }
    }
    return Array.from(map.values());
  }, [meta.accounts, txs]);

  if (!workspace) return null;

  const handleExport = () => {
    if (tab === "pnl") {
      exportRowsToCsv(
        `finance-pnl-${dateRange.from}-to-${dateRange.to}.csv`,
        ["Line Item", "Amount"],
        [
          ["Sales Revenue (Orders & POS)", pnl.salesRevenue],
          ["Cost of Goods Sold (COGS)", -pnl.cogs],
          ["Gross Profit", pnl.grossProfit],
          ["Other Income", pnl.otherIncome],
          ["Total Operating Expenses", -pnl.totalExpenses],
          ["Net Profit", pnl.netProfit],
        ],
      );
      return;
    }
    if (tab === "category") {
      exportRowsToCsv(
        `finance-by-category-${dateRange.from}-to-${dateRange.to}.csv`,
        ["Category", "Type", "Entries", "Total"],
        byCategory.map((r) => [r.name, r.type, r.count, r.total]),
      );
      return;
    }
    exportRowsToCsv(
      `finance-by-account-${dateRange.from}-to-${dateRange.to}.csv`,
      ["Account", "Type", "Inflow", "Outflow", "Current Balance"],
      byAccount.map((r) => [r.name, r.type, r.inflow, r.outflow, r.balance]),
    );
  };

  const marginPct =
    pnl.salesRevenue > 0 ? (pnl.netProfit / pnl.salesRevenue) * 100 : 0;

  return (
    <div className="flex flex-col gap-4">
      <SectionPageHeader
        title="Finance Reports"
        description={`${
          branchFilter === "all"
            ? "All Branches"
            : (workspace.branches.find((b) => String(b.id) === branchFilter)
                ?.name ?? workspace.branch.name)
        } · ${dateRange.from} to ${dateRange.to}`}
        actions={
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {isOwner && workspace.branches.length > 1 && (
              <Select
                value={branchFilter}
                onValueChange={(v) => setBranchFilter(v ?? "all")}
              >
                <SelectTrigger className="h-9 w-36">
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
            <Button
              variant="outline"
              size="sm"
              className="h-9"
              onClick={handleExport}
            >
              <Download className="mr-1.5 size-3.5" />
              <span className="hidden sm:inline">Export CSV</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-9"
              onClick={() => window.print()}
            >
              <Printer className="mr-1.5 size-3.5" />
              <span className="hidden sm:inline">Print</span>
            </Button>
          </div>
        }
      />

      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as "pnl" | "category" | "account")}
      >
        <TabsList variant="line" className="print:hidden">
          <TabsTrigger value="pnl">Profit &amp; Loss</TabsTrigger>
          <TabsTrigger value="category">By Category</TabsTrigger>
          <TabsTrigger value="account">By Account</TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === "pnl" && (
        <Card className="gap-0 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Line Item</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="font-medium">
                  Sales Revenue ({pnl.salesCount} active orders)
                </TableCell>
                <TableCell className="text-right font-mono">
                  {formatMoney(pnl.salesRevenue, currency)}
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="text-muted-foreground">
                  Cost of Goods Sold (COGS)
                </TableCell>
                <TableCell className="text-right font-mono text-rose-500">
                  -{formatMoney(pnl.cogs, currency)}
                </TableCell>
              </TableRow>
              <TableRow className="bg-muted/30 font-medium">
                <TableCell>Gross Profit</TableCell>
                <TableCell className="text-right font-mono">
                  {formatMoney(pnl.grossProfit, currency)}
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="text-muted-foreground">
                  Other Income (Finance)
                </TableCell>
                <TableCell className="text-right font-mono text-emerald-500">
                  +{formatMoney(pnl.otherIncome, currency)}
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="text-muted-foreground">
                  Operating Expenses (Finance)
                </TableCell>
                <TableCell className="text-right font-mono text-rose-500">
                  -{formatMoney(pnl.totalExpenses, currency)}
                </TableCell>
              </TableRow>
            </TableBody>
            <TableFooter className="bg-muted/60 font-semibold">
              <TableRow>
                <TableCell>
                  Net Profit ({marginPct.toFixed(1)}% margin)
                </TableCell>
                <TableCell
                  className={`text-right font-mono text-base ${
                    pnl.netProfit >= 0 ? "text-emerald-500" : "text-rose-500"
                  }`}
                >
                  {formatMoney(pnl.netProfit, currency)}
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </Card>
      )}

      {tab === "category" && (
        <Card className="gap-0 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Category</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Entries</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {byCategory.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="py-10 text-center text-xs text-muted-foreground"
                  >
                    No transactions in selected range.
                  </TableCell>
                </TableRow>
              ) : (
                byCategory.map((row, idx) => (
                  <TableRow key={idx}>
                    <TableCell className="font-medium">{row.name}</TableCell>
                    <TableCell className="capitalize text-xs text-muted-foreground">
                      {row.type}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      {row.count}
                    </TableCell>
                    <TableCell
                      className={`text-right font-mono text-xs font-semibold ${
                        row.type === "income"
                          ? "text-emerald-500"
                          : "text-rose-500"
                      }`}
                    >
                      {row.type === "income" ? "+" : "-"}
                      {formatMoney(row.total, currency)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
            <TableFooter className="bg-muted/60 font-semibold">
              <TableRow>
                <TableCell colSpan={2}>Net Cashflow</TableCell>
                <TableCell className="text-right font-mono text-xs">
                  {byCategory.reduce((s, r) => s + r.count, 0)}
                </TableCell>
                <TableCell
                  className={`text-right font-mono text-xs ${
                    pnl.netCashflow >= 0 ? "text-emerald-500" : "text-rose-500"
                  }`}
                >
                  {formatMoney(pnl.netCashflow, currency)}
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </Card>
      )}

      {tab === "account" && (
        <Card className="gap-0 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Account</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Inflow</TableHead>
                <TableHead className="text-right">Outflow</TableHead>
                <TableHead className="text-right">Current Balance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {byAccount.map((acc, idx) => (
                <TableRow key={idx}>
                  <TableCell className="font-medium">{acc.name}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {acc.type}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs text-emerald-500">
                    +{formatMoney(acc.inflow, currency)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs text-rose-500">
                    -{formatMoney(acc.outflow, currency)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-semibold">
                    {formatMoney(acc.balance, currency)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter className="bg-muted/60 font-semibold">
              <TableRow>
                <TableCell colSpan={2}>Total</TableCell>
                <TableCell className="text-right font-mono text-xs text-emerald-500">
                  +
                  {formatMoney(
                    byAccount.reduce((s, a) => s + a.inflow, 0),
                    currency,
                  )}
                </TableCell>
                <TableCell className="text-right font-mono text-xs text-rose-500">
                  -
                  {formatMoney(
                    byAccount.reduce((s, a) => s + a.outflow, 0),
                    currency,
                  )}
                </TableCell>
                <TableCell className="text-right font-mono text-xs">
                  {formatMoney(
                    byAccount.reduce((s, a) => s + a.balance, 0),
                    currency,
                  )}
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </Card>
      )}
    </div>
  );
}
