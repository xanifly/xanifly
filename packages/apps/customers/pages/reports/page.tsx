import { useMemo, useState } from "react";
import { Download, Printer } from "lucide-react";
import { useSync } from "xansync";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Card,
  CardContent,
  SectionPageHeader,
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
import { fetchAllOrgCustomersSummary } from "../../lib/customerData";
import {
  CUSTOMER_TYPE_META,
  computeCreditStatus,
  formatMoney,
} from "../../lib/customerUtils";

type CustReportTab = "dues" | "top" | "segments";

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

export default function CustomersReportsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const currency = workspace?.org.currency || "BDT";
  const orgName = workspace?.org.name ?? "Store";

  const [tab, setTab] = useState<CustReportTab>("dues");

  const customersState = useSync(
    () => (orgId ? fetchAllOrgCustomersSummary(orgId) : Promise.resolve([])),
    [orgId],
  );

  const customers = customersState.data ?? [];

  // 1. Due & Credit Report
  const dueRows = useMemo(
    () =>
      customers
        .filter((c) => c.dueBalance > 0.01)
        .sort((a, b) => b.dueBalance - a.dueBalance),
    [customers],
  );
  const dueTotals = useMemo(
    () =>
      dueRows.reduce(
        (acc, c) => ({
          due: acc.due + c.dueBalance,
          limit: acc.limit + c.creditLimit,
        }),
        { due: 0, limit: 0 },
      ),
    [dueRows],
  );

  // 2. Top Customers
  const topRows = useMemo(
    () =>
      customers
        .slice()
        .sort((a, b) => b.totalSpent - a.totalSpent || b.ordersCount - a.ordersCount)
        .slice(0, 50),
    [customers],
  );
  const topTotals = useMemo(
    () =>
      topRows.reduce(
        (acc, c) => ({
          orders: acc.orders + c.ordersCount,
          spent: acc.spent + c.totalSpent,
          due: acc.due + c.dueBalance,
          points: acc.points + c.loyaltyPoints,
        }),
        { orders: 0, spent: 0, due: 0, points: 0 },
      ),
    [topRows],
  );

  // 3. Segment Summary
  const segmentRows = useMemo(() => {
    const map = new Map<
      string,
      { segment: string; label: string; count: number; orders: number; spent: number; due: number }
    >();
    for (const seg of ["retail", "wholesale", "vip"] as const) {
      map.set(seg, {
        segment: seg,
        label: CUSTOMER_TYPE_META[seg].label,
        count: 0,
        orders: 0,
        spent: 0,
        due: 0,
      });
    }
    for (const c of customers) {
      const cur = map.get(c.customerType) ?? {
        segment: c.customerType,
        label: c.customerType,
        count: 0,
        orders: 0,
        spent: 0,
        due: 0,
      };
      cur.count += 1;
      cur.orders += c.ordersCount;
      cur.spent += c.totalSpent;
      cur.due += c.dueBalance;
      map.set(c.customerType, cur);
    }
    return Array.from(map.values());
  }, [customers]);

  const segmentTotals = useMemo(
    () =>
      segmentRows.reduce(
        (acc, r) => ({
          count: acc.count + r.count,
          orders: acc.orders + r.orders,
          spent: acc.spent + r.spent,
          due: acc.due + r.due,
        }),
        { count: 0, orders: 0, spent: 0, due: 0 },
      ),
    [segmentRows],
  );

  const handleExport = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    if (tab === "dues") {
      downloadCsv(
        `customers-due-report-${stamp}.csv`,
        ["Customer", "Phone", "Segment", "Credit Limit", "Due Balance"],
        dueRows.map((c) => [c.name, c.phone ?? "", c.customerType, c.creditLimit.toFixed(2), c.dueBalance.toFixed(2)]),
      );
    } else if (tab === "top") {
      downloadCsv(
        `customers-top-${stamp}.csv`,
        ["Customer", "Phone", "Segment", "Orders", "Total Spent", "Due", "Points"],
        topRows.map((c) => [c.name, c.phone ?? "", c.customerType, c.ordersCount, c.totalSpent.toFixed(2), c.dueBalance.toFixed(2), c.loyaltyPoints]),
      );
    } else {
      downloadCsv(
        `customers-segments-${stamp}.csv`,
        ["Segment", "Customers", "Orders", "Total Spent", "Due Balance"],
        segmentRows.map((r) => [r.label, r.count, r.orders, r.spent.toFixed(2), r.due.toFixed(2)]),
      );
    }
  };

  const isLoading = customersState.isLoading && customers.length === 0;

  return (
    <div className="space-y-5 pb-8">
      <SectionPageHeader
        title="Customer Reports"
        description={`Due balances, top buyers & segments for ${orgName}.`}
        actions={
          <div className="flex items-center gap-2 print:hidden">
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

      <Tabs value={tab} onValueChange={(v) => setTab(v as CustReportTab)}>
        <TabsList variant="line" className="print:hidden">
          <TabsTrigger value="dues">Due Balances ({dueRows.length})</TabsTrigger>
          <TabsTrigger value="top">Top Customers</TabsTrigger>
          <TabsTrigger value="segments">By Segment</TabsTrigger>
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
          ) : tab === "dues" ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Segment</TableHead>
                    <TableHead>Credit Status</TableHead>
                    <TableHead className="text-right">Credit Limit</TableHead>
                    <TableHead className="text-right">Due Balance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {dueRows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="py-10 text-center text-xs text-muted-foreground"
                      >
                        No outstanding customer dues.
                      </TableCell>
                    </TableRow>
                  ) : (
                    dueRows.map((c) => {
                      const credit = computeCreditStatus(
                        c.dueBalance,
                        c.creditLimit,
                      );
                      return (
                        <TableRow key={c.id} className="font-mono text-xs">
                          <TableCell className="font-sans font-medium">
                            {c.name}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {c.phone || "—"}
                          </TableCell>
                          <TableCell className="font-sans capitalize">
                            <Badge variant="outline" className="text-[11px]">
                              {CUSTOMER_TYPE_META[c.customerType].label}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-sans">
                            {credit === "over_limit" ? (
                              <Badge variant="destructive" className="text-[11px]">
                                Over Limit
                              </Badge>
                            ) : credit === "near_limit" ? (
                              <Badge variant="warning" className="text-[11px]">
                                Near Limit
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground">OK</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {c.creditLimit > 0
                              ? formatMoney(c.creditLimit, currency)
                              : "—"}
                          </TableCell>
                          <TableCell className="text-right font-semibold text-rose-600 dark:text-rose-400">
                            {formatMoney(c.dueBalance, currency)}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
                {dueRows.length > 0 && (
                  <TableFooter className="border-t-2 border-border bg-muted/70">
                    <TableRow className="font-mono text-xs font-semibold hover:bg-muted/70">
                      <TableCell colSpan={4} className="font-sans text-foreground">
                        Total ({dueRows.length} customers)
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {formatMoney(dueTotals.limit, currency)}
                      </TableCell>
                      <TableCell className="text-right text-rose-600 dark:text-rose-400">
                        {formatMoney(dueTotals.due, currency)}
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                )}
              </Table>
            </div>
          ) : tab === "top" ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer</TableHead>
                    <TableHead>Segment</TableHead>
                    <TableHead className="text-right">Orders</TableHead>
                    <TableHead className="text-right">Total Spent</TableHead>
                    <TableHead className="text-right">Due Balance</TableHead>
                    <TableHead className="text-right">Points</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {topRows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="py-10 text-center text-xs text-muted-foreground"
                      >
                        No customers found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    topRows.map((c) => (
                      <TableRow key={c.id} className="font-mono text-xs">
                        <TableCell className="font-sans">
                          <div className="font-medium">{c.name}</div>
                          {c.phone && (
                            <div className="text-[11px] text-muted-foreground">
                              {c.phone}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="font-sans">
                          <Badge variant="outline" className="text-[11px]">
                            {CUSTOMER_TYPE_META[c.customerType].label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {c.ordersCount}
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          {formatMoney(c.totalSpent, currency)}
                        </TableCell>
                        <TableCell
                          className={`text-right ${
                            c.dueBalance > 0
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-muted-foreground"
                          }`}
                        >
                          {formatMoney(c.dueBalance, currency)}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {c.loyaltyPoints}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
                {topRows.length > 0 && (
                  <TableFooter className="border-t-2 border-border bg-muted/70">
                    <TableRow className="font-mono text-xs font-semibold hover:bg-muted/70">
                      <TableCell colSpan={2} className="font-sans text-foreground">
                        Total (Top {topRows.length})
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {topTotals.orders}
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {formatMoney(topTotals.spent, currency)}
                      </TableCell>
                      <TableCell className="text-right text-rose-600 dark:text-rose-400">
                        {formatMoney(topTotals.due, currency)}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {topTotals.points}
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
                    <TableHead>Segment</TableHead>
                    <TableHead className="text-right">Customers</TableHead>
                    <TableHead className="text-right">Orders</TableHead>
                    <TableHead className="text-right">Total Spent</TableHead>
                    <TableHead className="text-right">Due Balance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {segmentRows.map((r) => (
                    <TableRow key={r.segment} className="font-mono text-xs">
                      <TableCell className="font-sans font-medium">
                        {r.label}
                      </TableCell>
                      <TableCell className="text-right">{r.count}</TableCell>
                      <TableCell className="text-right">{r.orders}</TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatMoney(r.spent, currency)}
                      </TableCell>
                      <TableCell className="text-right text-rose-600 dark:text-rose-400">
                        {formatMoney(r.due, currency)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter className="border-t-2 border-border bg-muted/70">
                  <TableRow className="font-mono text-xs font-semibold hover:bg-muted/70">
                    <TableCell className="font-sans text-foreground">
                      Total
                    </TableCell>
                    <TableCell className="text-right text-foreground">
                      {segmentTotals.count}
                    </TableCell>
                    <TableCell className="text-right text-foreground">
                      {segmentTotals.orders}
                    </TableCell>
                    <TableCell className="text-right text-foreground">
                      {formatMoney(segmentTotals.spent, currency)}
                    </TableCell>
                    <TableCell className="text-right text-rose-600 dark:text-rose-400">
                      {formatMoney(segmentTotals.due, currency)}
                    </TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
