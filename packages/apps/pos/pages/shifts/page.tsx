import { useMemo, useState } from "react";
import { Clock, Play, Square } from "lucide-react";
import { useSync } from "xansync";
import { Auth } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  SectionPageHeader,
  Skeleton,
  type ColumnDef,
} from "xanos/ui";
import { fetchPosShifts } from "../../lib/posData";
import {
  formatDateTime,
  formatMoney,
  type PosShiftRow,
} from "../../lib/posUtils";
import { ShiftDialog } from "../../partials/ShiftDialog";
import { posPermission } from "../../permission";

export default function PosShiftsPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? 0;

  const canManageShifts = posPermission.has("shifts");
  const [dialogOpen, setDialogOpen] = useState(false);

  const {
    data: shiftsRaw,
    isLoading,
    reload,
  } = useSync(() => fetchPosShifts(orgId, branchId), [orgId, branchId]);

  const shifts = shiftsRaw ?? [];
  const activeShift = shifts.find((s) => s.status === "open") ?? null;
  const currency = workspace?.org.currency ?? "USD";

  const columns = useMemo<ColumnDef<PosShiftRow>[]>(
    () => [
      {
        accessorKey: "shiftNumber",
        meta: {
          label: "Shift #",
          skeleton: () => <Skeleton className="h-4 w-28" />,
        },
        header: "Shift #",
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-mono text-sm font-medium">
              {row.original.shiftNumber}
            </span>
            <span className="text-xs text-muted-foreground">
              {formatDateTime(row.original.openedAt)}
              {row.original.closedAt
                ? ` → ${formatDateTime(row.original.closedAt)}`
                : ""}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "openingCash",
        meta: {
          label: "Opening Cash",
          skeleton: () => <Skeleton className="h-4 w-20" />,
        },
        header: "Opening",
        cell: ({ row }) => (
          <span className="font-mono text-xs">
            {formatMoney(row.original.openingCash, currency)}
          </span>
        ),
      },
      {
        accessorKey: "totalSales",
        meta: {
          label: "Sales",
          skeleton: () => <Skeleton className="h-4 w-20" />,
        },
        header: "Sales",
        cell: ({ row }) => (
          <div className="flex flex-col font-mono text-xs">
            <span className="font-medium">
              {formatMoney(row.original.totalSales, currency)}
            </span>
            <span className="text-[11px] text-muted-foreground">
              {row.original.salesCount} receipts
            </span>
          </div>
        ),
      },
      {
        accessorKey: "expectedCash",
        meta: {
          label: "Expected",
          skeleton: () => <Skeleton className="h-4 w-20" />,
        },
        header: "Expected Cash",
        cell: ({ row }) => (
          <span className="font-mono text-xs">
            {formatMoney(row.original.expectedCash, currency)}
          </span>
        ),
      },
      {
        accessorKey: "cashVariance",
        meta: {
          label: "Variance",
          skeleton: () => <Skeleton className="h-4 w-20" />,
        },
        header: "Variance",
        cell: ({ row }) => {
          const v = row.original.cashVariance;
          if (v === null) {
            return <span className="text-xs text-muted-foreground">—</span>;
          }
          return (
            <span
              className={`font-mono text-xs font-medium ${
                v < 0
                  ? "text-destructive"
                  : v > 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-muted-foreground"
              }`}
            >
              {v >= 0 ? "+" : "-"}
              {formatMoney(Math.abs(v), currency)}
            </span>
          );
        },
      },
      {
        accessorKey: "status",
        meta: {
          label: "Status",
          skeleton: () => <Skeleton className="h-5 w-16 rounded-full" />,
        },
        header: "Status",
        cell: ({ row }) => (
          <Badge
            variant={row.original.status === "open" ? "success" : "secondary"}
          >
            {row.original.status === "open" ? "Open" : "Closed"}
          </Badge>
        ),
      },
    ],
    [currency],
  );

  if (!workspace) return null;
  const { branch } = workspace;

  return (
    <div className="flex flex-col gap-6">
      <SectionPageHeader
        title="Register Shifts"
        description={`Open and reconcile cash drawer sessions for ${branch.name}.`}
        actions={
          canManageShifts ? (
            <Button
              type="button"
              size="sm"
              variant={activeShift ? "destructive" : "default"}
              responsiveIcon
              aria-label={activeShift ? "Close Shift" : "Open Shift"}
              title={activeShift ? "Close Shift" : "Open Shift"}
              onClick={() => setDialogOpen(true)}
            >
              {activeShift ? (
                <Square data-icon="inline-start" />
              ) : (
                <Play data-icon="inline-start" />
              )}
              <span className="hidden sm:inline">
                {activeShift ? "Close Shift" : "Open Shift"}
              </span>
            </Button>
          ) : undefined
        }
      />

      {activeShift && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <span className="size-2 rounded-full bg-emerald-500" />
                Active Shift · {activeShift.shiftNumber}
              </CardTitle>
              <CardDescription>
                Opened {formatDateTime(activeShift.openedAt)} ·{" "}
                {activeShift.salesCount} sales completed
              </CardDescription>
            </div>
            <Badge variant="success">Open</Badge>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-5 sm:divide-x">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-muted-foreground">Opening Float</span>
              <span className="font-mono text-base font-semibold">
                {formatMoney(activeShift.openingCash, currency)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 sm:pl-4">
              <span className="text-xs text-muted-foreground">Cash Sales</span>
              <span className="font-mono text-base font-semibold">
                {formatMoney(activeShift.cashSales, currency)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 sm:pl-4">
              <span className="text-xs text-muted-foreground">Card &amp; Mobile</span>
              <span className="font-mono text-base font-semibold">
                {formatMoney(
                  activeShift.cardSales + activeShift.mobileSales,
                  currency,
                )}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 sm:pl-4">
              <span className="text-xs text-muted-foreground">Due Sales</span>
              <span className="font-mono text-base font-semibold text-destructive">
                {formatMoney(activeShift.dueSales, currency)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 sm:pl-4">
              <span className="text-xs text-muted-foreground">Expected Drawer</span>
              <span className="font-mono text-base font-semibold text-emerald-600 dark:text-emerald-400">
                {formatMoney(activeShift.expectedCash, currency)}
              </span>
            </div>
          </CardContent>
        </Card>
      )}

      <DataTable
        columns={columns}
        data={shifts}
        getRowId={(r) => String(r.id)}
        isLoading={isLoading}
        emptyState={
          <Empty className="border bg-card py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Clock />
              </EmptyMedia>
              <EmptyTitle>No register shifts yet</EmptyTitle>
              <EmptyDescription>
                Open a shift with your starting cash float to track cash drawer
                balances accurately.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        }
      />

      <ShiftDialog
        open={dialogOpen}
        orgId={orgId}
        branchId={branchId}
        branchName={branch.name}
        userId={user.id}
        currency={currency}
        activeShift={activeShift}
        onOpenChange={setDialogOpen}
        onSaved={() => void reload()}
      />
    </div>
  );
}
