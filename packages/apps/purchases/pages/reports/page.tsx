import { useMemo, useState } from "react";
import { Printer } from "lucide-react";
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
import { fetchPurchases } from "../../lib/purchaseData";
import { formatMoney } from "../../lib/purchaseUtils";

export default function PurchasesReportsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const isOwner = Boolean(workspace?.org.isOwner);
  const currency = workspace?.org.currency ?? "BDT";

  const [tab, setTab] = useState<"supplier" | "status">("supplier");
  const [dateRange, setDateRange] = useState<DateRangeValue>(() =>
    makeDateRangePreset("month"),
  );

  const state = useSync(
    () =>
      fetchPurchases({
        orgId,
        branchId: isOwner ? null : (workspace?.branch.id ?? null),
        from: dateRange.from,
        to: dateRange.to,
      }),
    [orgId, isOwner, workspace?.branch.id, dateRange.from, dateRange.to],
  );

  const rows = (state.data ?? []).filter((r) => r.status !== "cancelled");

  const bySupplier = useMemo(() => {
    const map = new Map<
      string,
      { name: string; count: number; total: number; paid: number; due: number }
    >();
    for (const po of rows) {
      const cur = map.get(po.supplierName) ?? {
        name: po.supplierName,
        count: 0,
        total: 0,
        paid: 0,
        due: 0,
      };
      cur.count += 1;
      cur.total += po.totalAmount;
      cur.paid += po.paidAmount;
      cur.due += po.dueAmount;
      map.set(po.supplierName, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [rows]);

  const byStatus = useMemo(() => {
    const map = new Map<
      string,
      { status: string; count: number; total: number }
    >();
    for (const po of state.data ?? []) {
      const cur = map.get(po.status) ?? { status: po.status, count: 0, total: 0 };
      cur.count += 1;
      cur.total += po.totalAmount;
      map.set(po.status, cur);
    }
    return Array.from(map.values());
  }, [state.data]);

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-4">
      <SectionPageHeader
        title="Purchase Reports"
        description={`${dateRange.from} to ${dateRange.to}`}
        actions={
          <div className="flex items-center gap-2 print:hidden">
            <DateRangeFilter value={dateRange} onChange={setDateRange} />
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
        onValueChange={(v) => setTab(v as "supplier" | "status")}
      >
        <TabsList variant="line" className="print:hidden">
          <TabsTrigger value="supplier">By Supplier</TabsTrigger>
          <TabsTrigger value="status">By Status</TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === "supplier" ? (
        <Card className="gap-0 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Supplier</TableHead>
                <TableHead className="text-right">POs</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Paid</TableHead>
                <TableHead className="text-right">Due</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {bySupplier.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="py-10 text-center text-xs text-muted-foreground"
                  >
                    No purchase data in this range.
                  </TableCell>
                </TableRow>
              ) : (
                bySupplier.map((r) => (
                  <TableRow key={r.name}>
                    <TableCell className="font-medium">{r.name}</TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      {r.count}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs font-semibold">
                      {formatMoney(r.total, currency)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-emerald-500">
                      {formatMoney(r.paid, currency)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-rose-500">
                      {formatMoney(r.due, currency)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
            <TableFooter className="bg-muted/60 font-semibold">
              <TableRow>
                <TableCell>Total</TableCell>
                <TableCell className="text-right font-mono text-xs">
                  {rows.length}
                </TableCell>
                <TableCell className="text-right font-mono text-xs">
                  {formatMoney(
                    rows.reduce((s, r) => s + r.totalAmount, 0),
                    currency,
                  )}
                </TableCell>
                <TableCell className="text-right font-mono text-xs text-emerald-500">
                  {formatMoney(
                    rows.reduce((s, r) => s + r.paidAmount, 0),
                    currency,
                  )}
                </TableCell>
                <TableCell className="text-right font-mono text-xs text-rose-500">
                  {formatMoney(
                    rows.reduce((s, r) => s + r.dueAmount, 0),
                    currency,
                  )}
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </Card>
      ) : (
        <Card className="gap-0 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Count</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {byStatus.map((r) => (
                <TableRow key={r.status}>
                  <TableCell className="capitalize font-medium">
                    {r.status}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs">
                    {r.count}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-semibold">
                    {formatMoney(r.total, currency)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
