import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Plus,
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
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  SectionPageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
} from "xanos/ui";
import { fetchPurchases } from "../lib/purchaseData";
import {
  formatMoney,
  formatShortDate,
  PURCHASE_STATUS_META,
} from "../lib/purchaseUtils";
import { purchasesPermission } from "../permission";

export default function PurchasesOverviewPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const isOwner = Boolean(workspace?.org.isOwner);
  const currency = workspace?.org.currency ?? "BDT";
  const canCreate = purchasesPermission.has("create");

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

  const state = useSync(
    () =>
      fetchPurchases({
        orgId,
        branchId: effectiveBranchId,
        from: dateRange.from,
        to: dateRange.to,
      }),
    [orgId, effectiveBranchId, dateRange.from, dateRange.to],
  );

  const rows = state.data ?? [];
  const totalSpend = rows
    .filter((r) => r.status !== "cancelled")
    .reduce((s, r) => s + r.totalAmount, 0);
  const totalDue = rows
    .filter((r) => r.status !== "cancelled")
    .reduce((s, r) => s + r.dueAmount, 0);
  const receivedCount = rows.filter((r) => r.status === "received").length;
  const openCount = rows.filter((r) => r.status === "ordered").length;

  if (!workspace) return null;
  const baseHref = `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/purchases`;

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Purchases Overview"
        description="Manage supplier purchase orders, stock-in & vendor payables"
        actions={
          <div className="flex flex-wrap items-center gap-2">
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
            {canCreate && (
              <Button
                size="sm"
                className="h-9"
                onClick={() =>
                  Drawer.open(
                    "purchases:create",
                    { branchId: effectiveBranchId ?? workspace.branch.id },
                    { onSuccess: () => void state.reload() },
                  )
                }
              >
                <Plus className="mr-1.5 size-4" />
                New PO
              </Button>
            )}
          </div>
        }
      />

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="py-0">
          <CardContent className="flex flex-col gap-2 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                Total Purchases
              </span>
              <ClipboardList className="size-4 text-muted-foreground" />
            </div>
            {state.isLoading ? (
              <Skeleton className="h-7 w-24" />
            ) : (
              <div className="font-mono text-xl font-bold">
                {formatMoney(totalSpend, currency)}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="py-0">
          <CardContent className="flex flex-col gap-2 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                Unpaid Balance
              </span>
              <Wallet className="size-4 text-rose-500" />
            </div>
            {state.isLoading ? (
              <Skeleton className="h-7 w-24" />
            ) : (
              <div className="font-mono text-xl font-bold text-rose-500">
                {formatMoney(totalDue, currency)}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="py-0">
          <CardContent className="flex flex-col gap-2 p-4">
            <span className="text-xs font-medium text-muted-foreground">
              Awaiting Receipt
            </span>
            <div className="font-mono text-xl font-bold">{openCount}</div>
          </CardContent>
        </Card>

        <Card className="py-0">
          <CardContent className="flex flex-col gap-2 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                Received POs
              </span>
              <CheckCircle2 className="size-4 text-emerald-500" />
            </div>
            <div className="font-mono text-xl font-bold text-emerald-500">
              {receivedCount}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
          <div>
            <CardTitle className="text-sm font-semibold">
              Recent Purchase Orders
            </CardTitle>
            <CardDescription className="text-xs">
              Click any row to review items or mark as received
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            size="xs"
            onClick={() => navigate(`${baseHref}/list`)}
          >
            View All
            <ArrowRight className="ml-1 size-3" />
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {rows.length === 0 ? (
            <p className="py-10 text-center text-xs text-muted-foreground">
              No purchase orders in this period.
            </p>
          ) : (
            <div className="divide-y border-t">
              {rows.slice(0, 8).map((po) => (
                <button
                  key={po.id}
                  type="button"
                  onClick={() =>
                    Drawer.open(
                      "purchases:view",
                      { purchase: po },
                      {
                        title: po.poNumber,
                        onSuccess: () => void state.reload(),
                      },
                    )
                  }
                  className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left text-xs transition-colors hover:bg-muted/40"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold">
                        {po.poNumber}
                      </span>
                      <Badge
                        variant={PURCHASE_STATUS_META[po.status].variant}
                        className="text-[10px]"
                      >
                        {PURCHASE_STATUS_META[po.status].label}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {po.supplierName} · {formatShortDate(po.createdAt)}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-sm font-semibold">
                    {formatMoney(po.totalAmount, currency)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
