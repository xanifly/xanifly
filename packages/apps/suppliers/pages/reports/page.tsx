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
import { fetchAllOrgSuppliersSummary } from "../../lib/supplierData";
import { formatMoney, SUPPLIER_STATUS_META } from "../../lib/supplierUtils";

type SupReportTab = "payables" | "top" | "terms";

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

export default function SuppliersReportsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const currency = workspace?.org.currency || "BDT";
  const orgName = workspace?.org.name ?? "Store";

  const [tab, setTab] = useState<SupReportTab>("payables");

  const suppliersState = useSync(
    () => (orgId ? fetchAllOrgSuppliersSummary(orgId) : Promise.resolve([])),
    [orgId],
  );

  const suppliers = suppliersState.data ?? [];

  // 1. Payable Balances
  const payableRows = useMemo(
    () =>
      suppliers
        .filter((s) => s.payableBalance > 0.01)
        .sort((a, b) => b.payableBalance - a.payableBalance),
    [suppliers],
  );
  const payableTotals = useMemo(
    () =>
      payableRows.reduce(
        (acc, s) => ({
          payable: acc.payable + s.payableBalance,
          purchased: acc.purchased + s.totalPurchased,
        }),
        { payable: 0, purchased: 0 },
      ),
    [payableRows],
  );

  // 2. Top Suppliers
  const topRows = useMemo(
    () =>
      suppliers
        .slice()
        .sort((a, b) => b.totalPurchased - a.totalPurchased)
        .slice(0, 50),
    [suppliers],
  );
  const topTotals = useMemo(
    () =>
      topRows.reduce(
        (acc, s) => ({
          purchased: acc.purchased + s.totalPurchased,
          payable: acc.payable + s.payableBalance,
        }),
        { purchased: 0, payable: 0 },
      ),
    [topRows],
  );

  // 3. Payment Terms Summary
  const termsRows = useMemo(() => {
    const map = new Map<
      string,
      { term: string; count: number; purchased: number; payable: number }
    >();
    for (const s of suppliers) {
      const term = s.paymentTerms || "Not Set";
      const cur = map.get(term) ?? { term, count: 0, purchased: 0, payable: 0 };
      cur.count += 1;
      cur.purchased += s.totalPurchased;
      cur.payable += s.payableBalance;
      map.set(term, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.purchased - a.purchased);
  }, [suppliers]);

  const termsTotals = useMemo(
    () =>
      termsRows.reduce(
        (acc, r) => ({
          count: acc.count + r.count,
          purchased: acc.purchased + r.purchased,
          payable: acc.payable + r.payable,
        }),
        { count: 0, purchased: 0, payable: 0 },
      ),
    [termsRows],
  );

  const handleExport = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    if (tab === "payables") {
      downloadCsv(
        `suppliers-payables-${stamp}.csv`,
        ["Supplier", "Phone", "Payment Terms", "Total Purchased", "Payable Balance"],
        payableRows.map((s) => [s.name, s.phone ?? "", s.paymentTerms ?? "", s.totalPurchased.toFixed(2), s.payableBalance.toFixed(2)]),
      );
    } else if (tab === "top") {
      downloadCsv(
        `suppliers-top-${stamp}.csv`,
        ["Supplier", "Status", "Lead Time (days)", "Total Purchased", "Payable Balance"],
        topRows.map((s) => [s.name, s.status, s.leadTimeDays ?? "", s.totalPurchased.toFixed(2), s.payableBalance.toFixed(2)]),
      );
    } else {
      downloadCsv(
        `suppliers-payment-terms-${stamp}.csv`,
        ["Payment Term", "Suppliers", "Total Purchased", "Payable Balance"],
        termsRows.map((r) => [r.term, r.count, r.purchased.toFixed(2), r.payable.toFixed(2)]),
      );
    }
  };

  const isLoading = suppliersState.isLoading && suppliers.length === 0;

  return (
    <div className="space-y-5 pb-8">
      <SectionPageHeader
        title="Supplier Reports"
        description={`Payables, vendor volume & payment terms for ${orgName}.`}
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

      <Tabs value={tab} onValueChange={(v) => setTab(v as SupReportTab)}>
        <TabsList variant="line" className="print:hidden">
          <TabsTrigger value="payables">
            Payables ({payableRows.length})
          </TabsTrigger>
          <TabsTrigger value="top">Top Suppliers</TabsTrigger>
          <TabsTrigger value="terms">Payment Terms</TabsTrigger>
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
          ) : tab === "payables" ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Supplier</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Terms</TableHead>
                    <TableHead className="text-right">Total Purchased</TableHead>
                    <TableHead className="text-right">Payable Due</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payableRows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="py-10 text-center text-xs text-muted-foreground"
                      >
                        No pending supplier payables.
                      </TableCell>
                    </TableRow>
                  ) : (
                    payableRows.map((s) => (
                      <TableRow key={s.id} className="font-mono text-xs">
                        <TableCell className="font-sans font-medium">
                          {s.name}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {s.phone || "—"}
                        </TableCell>
                        <TableCell className="font-sans text-muted-foreground">
                          {s.paymentTerms || "—"}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {formatMoney(s.totalPurchased, currency)}
                        </TableCell>
                        <TableCell className="text-right font-semibold text-amber-600 dark:text-amber-400">
                          {formatMoney(s.payableBalance, currency)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
                {payableRows.length > 0 && (
                  <TableFooter className="border-t-2 border-border bg-muted/70">
                    <TableRow className="font-mono text-xs font-semibold hover:bg-muted/70">
                      <TableCell colSpan={3} className="font-sans text-foreground">
                        Total ({payableRows.length} suppliers)
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {formatMoney(payableTotals.purchased, currency)}
                      </TableCell>
                      <TableCell className="text-right text-amber-600 dark:text-amber-400">
                        {formatMoney(payableTotals.payable, currency)}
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
                    <TableHead>Supplier</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Lead Time</TableHead>
                    <TableHead className="text-right">Total Purchased</TableHead>
                    <TableHead className="text-right">Payable Due</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {topRows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="py-10 text-center text-xs text-muted-foreground"
                      >
                        No suppliers found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    topRows.map((s) => {
                      const st = SUPPLIER_STATUS_META[s.status];
                      return (
                        <TableRow key={s.id} className="font-mono text-xs">
                          <TableCell className="font-sans">
                            <div className="font-medium">{s.name}</div>
                            {s.phone && (
                              <div className="text-[11px] text-muted-foreground">
                                {s.phone}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="font-sans">
                            <Badge variant={st.variant} className="text-[11px]">
                              {st.label}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {s.leadTimeDays ? `${s.leadTimeDays}d` : "—"}
                          </TableCell>
                          <TableCell className="text-right font-semibold">
                            {formatMoney(s.totalPurchased, currency)}
                          </TableCell>
                          <TableCell
                            className={`text-right ${
                              s.payableBalance > 0
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-muted-foreground"
                            }`}
                          >
                            {formatMoney(s.payableBalance, currency)}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
                {topRows.length > 0 && (
                  <TableFooter className="border-t-2 border-border bg-muted/70">
                    <TableRow className="font-mono text-xs font-semibold hover:bg-muted/70">
                      <TableCell colSpan={3} className="font-sans text-foreground">
                        Total (Top {topRows.length})
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {formatMoney(topTotals.purchased, currency)}
                      </TableCell>
                      <TableCell className="text-right text-amber-600 dark:text-amber-400">
                        {formatMoney(topTotals.payable, currency)}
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
                    <TableHead>Payment Term</TableHead>
                    <TableHead className="text-right">Suppliers</TableHead>
                    <TableHead className="text-right">Total Purchased</TableHead>
                    <TableHead className="text-right">Payable Due</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {termsRows.map((r) => (
                    <TableRow key={r.term} className="font-mono text-xs">
                      <TableCell className="font-sans font-medium">
                        {r.term}
                      </TableCell>
                      <TableCell className="text-right">{r.count}</TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatMoney(r.purchased, currency)}
                      </TableCell>
                      <TableCell className="text-right text-amber-600 dark:text-amber-400">
                        {formatMoney(r.payable, currency)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                {termsRows.length > 0 && (
                  <TableFooter className="border-t-2 border-border bg-muted/70">
                    <TableRow className="font-mono text-xs font-semibold hover:bg-muted/70">
                      <TableCell className="font-sans text-foreground">
                        Total
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {termsTotals.count}
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {formatMoney(termsTotals.purchased, currency)}
                      </TableCell>
                      <TableCell className="text-right text-amber-600 dark:text-amber-400">
                        {formatMoney(termsTotals.payable, currency)}
                      </TableCell>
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
