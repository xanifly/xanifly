import { useMemo, useState } from "react";
import { Download, Printer } from "lucide-react";
import { useSync } from "xansync";
import { BranchModel } from "xanos/db";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  DateRangeFilter,
  formatDateRangeLabel,
  makeDateRangePreset,
  type DateRangeValue,
} from "@xanos/inventory/date-range";
import {
  Badge,
  Button,
  Card,
  CardContent,
  SectionPageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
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
import { ShipmentModel } from "../../db";
import {
  SHIPMENT_STATUS_META,
  formatDateTime,
  formatMoney,
  mapShipmentRow,
} from "../../lib/shipmentUtils";

type ShipReportTab = "summary" | "courier" | "cod";
type GroupMode = "daily" | "weekly" | "monthly";

function toLocalYmd(value: string | Date | null | undefined): string {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function daysBetweenYmd(from: string, to: string): number {
  const [y1, m1, d1] = from.split("-").map(Number);
  const [y2, m2, d2] = to.split("-").map(Number);
  const a = new Date(y1 || 2026, (m1 || 1) - 1, d1 || 1).getTime();
  const b = new Date(y2 || 2026, (m2 || 1) - 1, d2 || 1).getTime();
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

function getBucketKeyAndLabel(
  ymd: string,
  mode: GroupMode,
): { key: string; label: string } {
  if (mode === "daily") return { key: ymd, label: ymd };
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1);
  if (mode === "monthly") {
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
    const label = dt.toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
    });
    return { key, label };
  }
  const day = dt.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diff);
  return {
    key: toLocalYmd(dt),
    label: `Week of ${dt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`,
  };
}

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

export default function ShipmentsReportsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const activeBranchId = workspace?.branch.id ?? 0;
  const currency = workspace?.org.currency || "BDT";

  const isOwner = Boolean(workspace?.org.isOwner);
  const allowedBranches = useMemo(
    () =>
      isOwner
        ? (workspace?.branches ?? [])
        : (workspace?.branches ?? []).filter((b) => b.id === activeBranchId),
    [isOwner, workspace?.branches, activeBranchId],
  );
  const allowedBranchIds = useMemo(
    () => (isOwner ? undefined : allowedBranches.map((b) => b.id)),
    [isOwner, allowedBranches],
  );
  const canSwitchBranch = isOwner || allowedBranches.length > 1;

  const [branchFilter, setBranchFilter] = useState<string>(() =>
    isOwner ? "all" : activeBranchId ? String(activeBranchId) : "all",
  );
  const effectiveBranchFilter = canSwitchBranch
    ? branchFilter
    : activeBranchId
      ? String(activeBranchId)
      : "all";

  const [dateRange, setDateRange] = useState<DateRangeValue>(() =>
    makeDateRangePreset("month"),
  );
  const [tab, setTab] = useState<ShipReportTab>("summary");

  const branchesState = useSync(async () => {
    if (!orgId) return [];
    const rows = await BranchModel.find({
      where: { organization: orgId },
      order: { id: "asc" },
    });
    return rows.map((b) => ({
      id: Number(b.id),
      name: String(b.name ?? "Branch"),
    }));
  }, [orgId]);

  const shipmentsState = useSync(async () => {
    if (!orgId) return [];
    const andClauses: Record<string, any>[] = [{ organization: orgId }];
    if (effectiveBranchFilter !== "all") {
      const bId = Number(effectiveBranchFilter);
      if (allowedBranchIds && !allowedBranchIds.includes(bId)) return [];
      andClauses.push({ branch: bId });
    } else if (allowedBranchIds) {
      if (allowedBranchIds.length === 0) return [];
      andClauses.push({ branch: { in: [...allowedBranchIds] } });
    }
    if (dateRange.from) {
      andClauses.push({
        createdAt: { gte: new Date(`${dateRange.from}T00:00:00.000`) },
      });
    }
    if (dateRange.to) {
      andClauses.push({
        createdAt: { lte: new Date(`${dateRange.to}T23:59:59.999`) },
      });
    }
    const rows = await ShipmentModel.find({
      where: andClauses.length === 1 ? andClauses[0]! : { AND: andClauses },
      order: { id: "desc" },
    });
    return rows.map(mapShipmentRow);
  }, [
    orgId,
    effectiveBranchFilter,
    allowedBranchIds,
    dateRange.from,
    dateRange.to,
  ]);

  const shipments = shipmentsState.data ?? [];
  const allBranches = branchesState.data ?? [];
  const selectableBranches = isOwner ? allBranches : allowedBranches;
  const branchNameMap = useMemo(
    () => new Map(allBranches.map((b) => [b.id, b.name])),
    [allBranches],
  );

  const groupMode: GroupMode = useMemo(() => {
    if (!dateRange.from && !dateRange.to) {
      if (shipments.length === 0) return "monthly";
      const dates = shipments
        .map((s) => toLocalYmd(s.createdAt))
        .filter(Boolean)
        .sort();
      const span =
        dates.length >= 2
          ? daysBetweenYmd(dates[0]!, dates[dates.length - 1]!)
          : 0;
      if (span > 90) return "monthly";
      if (span > 31) return "weekly";
      return "daily";
    }
    const today = toLocalYmd(new Date());
    const span = daysBetweenYmd(dateRange.from || today, dateRange.to || today);
    if (span > 90) return "monthly";
    if (span > 31) return "weekly";
    return "daily";
  }, [dateRange.from, dateRange.to, shipments]);

  const periodHeader =
    groupMode === "monthly" ? "Month" : groupMode === "weekly" ? "Week" : "Date";
  const rangeLabel = formatDateRangeLabel(dateRange);
  const activeBranchLabel =
    effectiveBranchFilter === "all"
      ? "All Branches"
      : (branchNameMap.get(Number(effectiveBranchFilter)) ?? "Branch");

  // 1. Delivery Summary
  const summaryRows = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        label: string;
        total: number;
        inTransit: number;
        delivered: number;
        returned: number;
        shippingFee: number;
        cod: number;
      }
    >();
    for (const s of shipments) {
      const ymd = toLocalYmd(s.createdAt);
      if (!ymd) continue;
      const { key, label } = getBucketKeyAndLabel(ymd, groupMode);
      const cur = map.get(key) ?? {
        key,
        label,
        total: 0,
        inTransit: 0,
        delivered: 0,
        returned: 0,
        shippingFee: 0,
        cod: 0,
      };
      cur.total += 1;
      if (s.status === "dispatched" || s.status === "in_transit") {
        cur.inTransit += 1;
      } else if (s.status === "delivered") {
        cur.delivered += 1;
      } else if (s.status === "returned") {
        cur.returned += 1;
      }
      cur.shippingFee += s.shippingFee;
      cur.cod += s.codAmount;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.key.localeCompare(a.key));
  }, [shipments, groupMode]);

  const summaryTotals = useMemo(
    () =>
      summaryRows.reduce(
        (acc, r) => ({
          total: acc.total + r.total,
          inTransit: acc.inTransit + r.inTransit,
          delivered: acc.delivered + r.delivered,
          returned: acc.returned + r.returned,
          shippingFee: acc.shippingFee + r.shippingFee,
          cod: acc.cod + r.cod,
        }),
        { total: 0, inTransit: 0, delivered: 0, returned: 0, shippingFee: 0, cod: 0 },
      ),
    [summaryRows],
  );

  // 2. By Courier
  const courierRows = useMemo(() => {
    const map = new Map<
      string,
      {
        courier: string;
        total: number;
        delivered: number;
        returned: number;
        shippingFee: number;
        cod: number;
      }
    >();
    for (const s of shipments) {
      const name = s.courierName || "Unassigned";
      const cur = map.get(name) ?? {
        courier: name,
        total: 0,
        delivered: 0,
        returned: 0,
        shippingFee: 0,
        cod: 0,
      };
      cur.total += 1;
      if (s.status === "delivered") cur.delivered += 1;
      if (s.status === "returned") cur.returned += 1;
      cur.shippingFee += s.shippingFee;
      cur.cod += s.codAmount;
      map.set(name, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [shipments]);

  const courierTotals = useMemo(
    () =>
      courierRows.reduce(
        (acc, r) => ({
          total: acc.total + r.total,
          delivered: acc.delivered + r.delivered,
          returned: acc.returned + r.returned,
          shippingFee: acc.shippingFee + r.shippingFee,
          cod: acc.cod + r.cod,
        }),
        { total: 0, delivered: 0, returned: 0, shippingFee: 0, cod: 0 },
      ),
    [courierRows],
  );

  // 3. Pending COD Parcels
  const codRows = useMemo(
    () =>
      shipments.filter(
        (s) =>
          s.codAmount > 0 &&
          s.status !== "delivered" &&
          s.status !== "returned",
      ),
    [shipments],
  );

  const codTotals = useMemo(
    () =>
      codRows.reduce(
        (acc, r) => ({
          cod: acc.cod + r.codAmount,
          fee: acc.fee + r.shippingFee,
        }),
        { cod: 0, fee: 0 },
      ),
    [codRows],
  );

  const handleExport = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    if (tab === "summary") {
      downloadCsv(
        `shipments-summary-${stamp}.csv`,
        ["Period", "Parcels", "In Transit", "Delivered", "Returned", "Shipping Fee", "COD"],
        summaryRows.map((r) => [r.label, r.total, r.inTransit, r.delivered, r.returned, r.shippingFee.toFixed(2), r.cod.toFixed(2)]),
      );
    } else if (tab === "courier") {
      downloadCsv(
        `shipments-by-courier-${stamp}.csv`,
        ["Courier", "Parcels", "Delivered", "Returned", "Success %", "Return %", "Shipping Fee", "COD"],
        courierRows.map((r) => [
          r.courier,
          r.total,
          r.delivered,
          r.returned,
          r.total > 0 ? ((r.delivered / r.total) * 100).toFixed(1) : "0.0",
          r.total > 0 ? ((r.returned / r.total) * 100).toFixed(1) : "0.0",
          r.shippingFee.toFixed(2),
          r.cod.toFixed(2),
        ]),
      );
    } else {
      downloadCsv(
        `shipments-pending-cod-${stamp}.csv`,
        ["Shipment #", "Order #", "Recipient", "Phone", "Courier", "Tracking", "Status", "COD", "Fee"],
        codRows.map((s) => [s.shipmentNumber, s.orderNumber ?? "", s.recipientName, s.recipientPhone ?? "", s.courierName ?? "", s.trackingCode ?? "", s.status, s.codAmount.toFixed(2), s.shippingFee.toFixed(2)]),
      );
    }
  };

  const isLoading = shipmentsState.isLoading && shipments.length === 0;

  return (
    <div className="space-y-5 pb-8">
      <SectionPageHeader
        title="Shipment Reports"
        description={`${activeBranchLabel} · ${rangeLabel} · Grouped ${groupMode}`}
        actions={
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {canSwitchBranch && (
              <Select
                value={effectiveBranchFilter}
                onValueChange={(v) => v && setBranchFilter(v)}
              >
                <SelectTrigger size="sm" className="w-36 bg-card">
                  <SelectValue>{activeBranchLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Branches</SelectItem>
                  {selectableBranches.map((b) => (
                    <SelectItem key={b.id} value={String(b.id)}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <DateRangeFilter value={dateRange} onChange={setDateRange} />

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

      <Tabs value={tab} onValueChange={(v) => setTab(v as ShipReportTab)}>
        <TabsList variant="line" className="print:hidden">
          <TabsTrigger value="summary">Delivery Summary</TabsTrigger>
          <TabsTrigger value="courier">By Courier</TabsTrigger>
          <TabsTrigger value="cod">Pending COD</TabsTrigger>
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
          ) : tab === "summary" ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{periodHeader}</TableHead>
                    <TableHead className="text-right">Parcels</TableHead>
                    <TableHead className="text-right">In Transit</TableHead>
                    <TableHead className="text-right">Delivered</TableHead>
                    <TableHead className="text-right">Returned</TableHead>
                    <TableHead className="text-right">Shipping Fee</TableHead>
                    <TableHead className="text-right">COD Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {summaryRows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className="py-10 text-center text-xs text-muted-foreground"
                      >
                        No shipments in {rangeLabel}.
                      </TableCell>
                    </TableRow>
                  ) : (
                    summaryRows.map((r) => (
                      <TableRow key={r.key} className="font-mono text-xs">
                        <TableCell className="font-sans font-medium whitespace-nowrap">
                          {r.label}
                        </TableCell>
                        <TableCell className="text-right">{r.total}</TableCell>
                        <TableCell className="text-right text-purple-600 dark:text-purple-400">
                          {r.inTransit}
                        </TableCell>
                        <TableCell className="text-right text-emerald-600 dark:text-emerald-400">
                          {r.delivered}
                        </TableCell>
                        <TableCell className="text-right text-rose-600 dark:text-rose-400">
                          {r.returned}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {formatMoney(r.shippingFee, currency)}
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          {formatMoney(r.cod, currency)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
                {summaryRows.length > 0 && (
                  <TableFooter className="border-t-2 border-border bg-muted/70">
                    <TableRow className="font-mono text-xs font-semibold hover:bg-muted/70">
                      <TableCell className="font-sans text-foreground">
                        Total
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {summaryTotals.total}
                      </TableCell>
                      <TableCell className="text-right text-purple-600 dark:text-purple-400">
                        {summaryTotals.inTransit}
                      </TableCell>
                      <TableCell className="text-right text-emerald-600 dark:text-emerald-400">
                        {summaryTotals.delivered}
                      </TableCell>
                      <TableCell className="text-right text-rose-600 dark:text-rose-400">
                        {summaryTotals.returned}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {formatMoney(summaryTotals.shippingFee, currency)}
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {formatMoney(summaryTotals.cod, currency)}
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                )}
              </Table>
            </div>
          ) : tab === "courier" ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Courier</TableHead>
                    <TableHead className="text-right">Parcels</TableHead>
                    <TableHead className="text-right">Delivered</TableHead>
                    <TableHead className="text-right">Returned</TableHead>
                    <TableHead className="text-right">Success %</TableHead>
                    <TableHead className="text-right">Return %</TableHead>
                    <TableHead className="text-right">Shipping Fee</TableHead>
                    <TableHead className="text-right">COD Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {courierRows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={8}
                        className="py-10 text-center text-xs text-muted-foreground"
                      >
                        No courier data in {rangeLabel}.
                      </TableCell>
                    </TableRow>
                  ) : (
                    courierRows.map((r) => {
                      const success =
                        r.total > 0
                          ? ((r.delivered / r.total) * 100).toFixed(1)
                          : "0.0";
                      const ret =
                        r.total > 0
                          ? ((r.returned / r.total) * 100).toFixed(1)
                          : "0.0";
                      return (
                        <TableRow key={r.courier} className="font-mono text-xs">
                          <TableCell className="font-sans font-medium">
                            {r.courier}
                          </TableCell>
                          <TableCell className="text-right">{r.total}</TableCell>
                          <TableCell className="text-right text-emerald-600 dark:text-emerald-400">
                            {r.delivered}
                          </TableCell>
                          <TableCell className="text-right text-rose-600 dark:text-rose-400">
                            {r.returned}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {success}%
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {ret}%
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {formatMoney(r.shippingFee, currency)}
                          </TableCell>
                          <TableCell className="text-right font-semibold">
                            {formatMoney(r.cod, currency)}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
                {courierRows.length > 0 && (
                  <TableFooter className="border-t-2 border-border bg-muted/70">
                    <TableRow className="font-mono text-xs font-semibold hover:bg-muted/70">
                      <TableCell className="font-sans text-foreground">
                        Total
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {courierTotals.total}
                      </TableCell>
                      <TableCell className="text-right text-emerald-600 dark:text-emerald-400">
                        {courierTotals.delivered}
                      </TableCell>
                      <TableCell className="text-right text-rose-600 dark:text-rose-400">
                        {courierTotals.returned}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {courierTotals.total > 0
                          ? ((courierTotals.delivered / courierTotals.total) * 100).toFixed(1)
                          : "0.0"}
                        %
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {courierTotals.total > 0
                          ? ((courierTotals.returned / courierTotals.total) * 100).toFixed(1)
                          : "0.0"}
                        %
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {formatMoney(courierTotals.shippingFee, currency)}
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {formatMoney(courierTotals.cod, currency)}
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
                    <TableHead>Shipment #</TableHead>
                    <TableHead>Recipient</TableHead>
                    <TableHead>Courier / Tracking</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Fee</TableHead>
                    <TableHead className="text-right">COD Pending</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {codRows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className="py-10 text-center text-xs text-muted-foreground"
                      >
                        No pending COD parcels in {rangeLabel}.
                      </TableCell>
                    </TableRow>
                  ) : (
                    codRows.map((s) => {
                      const st = SHIPMENT_STATUS_META[s.status];
                      return (
                        <TableRow key={s.id} className="font-mono text-xs">
                          <TableCell>
                            <div className="font-semibold">{s.shipmentNumber}</div>
                            {s.orderNumber && (
                              <div className="text-[11px] text-muted-foreground">
                                {s.orderNumber}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="font-sans">
                            <div className="font-medium">{s.recipientName}</div>
                            {s.recipientPhone && (
                              <div className="text-[11px] text-muted-foreground">
                                {s.recipientPhone}
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="font-sans font-medium">
                              {s.courierName || "Unassigned"}
                            </div>
                            {s.trackingCode && (
                              <div className="text-[11px] text-muted-foreground">
                                {s.trackingCode}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="font-sans">
                            <Badge
                              variant="secondary"
                              className={`text-[11px] font-medium ${st.tone}`}
                            >
                              {st.label}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-sans text-muted-foreground whitespace-nowrap">
                            {formatDateTime(s.createdAt)}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {formatMoney(s.shippingFee, currency)}
                          </TableCell>
                          <TableCell className="text-right font-semibold text-amber-600 dark:text-amber-400">
                            {formatMoney(s.codAmount, currency)}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
                {codRows.length > 0 && (
                  <TableFooter className="border-t-2 border-border bg-muted/70">
                    <TableRow className="font-mono text-xs font-semibold hover:bg-muted/70">
                      <TableCell colSpan={5} className="font-sans text-foreground">
                        Total ({codRows.length} parcels)
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {formatMoney(codTotals.fee, currency)}
                      </TableCell>
                      <TableCell className="text-right text-amber-600 dark:text-amber-400">
                        {formatMoney(codTotals.cod, currency)}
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
