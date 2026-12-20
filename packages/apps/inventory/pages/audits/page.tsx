import { useMemo, useState } from "react";
import { ClipboardCheck, Plus, Search } from "lucide-react";
import { useSync } from "xansync";
import { Auth, Drawer } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  DataTable,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Input,
  SectionPageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Tabs,
  TabsList,
  TabsTrigger,
  type ColumnDef,
} from "xanos/ui";
import {
  EMPTY_INVENTORY_META,
  fetchAuditsBundle,
  fetchInventoryMeta,
  fetchInventoryStocks,
} from "../../lib/inventoryData";
import {
  AUDIT_STATUS_META,
  formatDateTime,
  formatMoney,
  formatQty,
  type StockAuditItemRow,
  type StockAuditRow,
} from "../../lib/inventoryUtils";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import { AuditDrawer } from "../../partials/AuditDrawer";
import { RowActionsMenu } from "../../partials/RowActionsMenu";
import { inventoryPermission } from "../../permission";

export default function InventoryAuditsPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const activeBranchId = workspace?.branch.id ?? 0;
  const currency = workspace?.org.currency ?? "USD";

  const canAdjust = inventoryPermission.has("adjust");

  const [statusTab, setStatusTab] = useState<string>("all");
  const [branchFilter, setBranchFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 200);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeAuditId, setActiveAuditId] = useState<number | null>(null);

  const { data: metaRaw, isLoading: isMetaLoading } = useSync(
    () => fetchInventoryMeta(orgId),
    [orgId],
  );
  const { data: stocksRaw, reload: reloadStocks } = useSync(
    () => fetchInventoryStocks(orgId),
    [orgId],
  );
  const {
    data: bundleRaw,
    isLoading: isAuditsLoading,
    reload: reloadAudits,
  } = useSync(() => fetchAuditsBundle(orgId), [orgId]);

  const meta = metaRaw ?? EMPTY_INVENTORY_META;
  const stocks = stocksRaw ?? [];
  const bundle = bundleRaw ?? { audits: [], items: [] };
  const isLoading = isMetaLoading || isAuditsLoading;

  const branchMap = useMemo(
    () => new Map(meta.branches.map((b) => [b.id, b])),
    [meta.branches],
  );

  const itemsByAudit = useMemo(() => {
    const map = new Map<number, StockAuditItemRow[]>();
    for (const item of bundle.items) {
      const list = map.get(item.auditId) ?? [];
      list.push(item);
      map.set(item.auditId, list);
    }
    return map;
  }, [bundle.items]);

  const activeAudit = useMemo(
    () =>
      activeAuditId
        ? (bundle.audits.find((a) => a.id === activeAuditId) ?? null)
        : null,
    [bundle.audits, activeAuditId],
  );

  const filtered = useMemo(() => {
    const needle = debouncedQuery.trim().toLowerCase();
    return bundle.audits.filter((a) => {
      if (statusTab !== "all" && a.status !== statusTab) return false;
      if (branchFilter !== "all" && String(a.branchId) !== branchFilter) {
        return false;
      }
      if (!needle) return true;
      return (
        a.auditNumber.toLowerCase().includes(needle) ||
        a.scopeLabel.toLowerCase().includes(needle) ||
        (a.note ?? "").toLowerCase().includes(needle) ||
        (branchMap.get(a.branchId)?.name ?? "").toLowerCase().includes(needle)
      );
    });
  }, [bundle.audits, statusTab, branchFilter, debouncedQuery, branchMap]);

  const paged = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  const openCreate = () => {
    Drawer.open(
      "inventory:audit",
      {
        defaultBranchId:
          branchFilter !== "all" ? Number(branchFilter) : activeBranchId,
      },
      {
        title: "New Stock Audit",
        description:
          "Start a physical stock count session for a branch or product category.",
        onSuccess: () => reloadAll(),
      },
    );
  };

  const openAudit = (row: StockAuditRow) => {
    Drawer.open(
      "inventory:audit",
      {
        defaultBranchId: row.branchId || activeBranchId,
        audit: row,
        auditItems: itemsByAudit.get(row.id) ?? [],
      },
      {
        title: row.auditNumber,
        description:
          "Verify physical stock quantities and reconcile variances automatically.",
        onSuccess: () => reloadAll(),
      },
    );
  };

  const reloadAll = () => {
    void reloadAudits();
    void reloadStocks();
  };

  const columns = useMemo<ColumnDef<StockAuditRow>[]>(
    () => [
      {
        accessorKey: "auditNumber",
        meta: {
          label: "Audit #",
          skeleton: () => <Skeleton className="h-4 w-28" />,
        },
        header: "Audit #",
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-mono text-sm font-medium">
              {row.original.auditNumber}
            </span>
            <span className="text-xs text-muted-foreground">
              {formatDateTime(row.original.createdAt)}
            </span>
          </div>
        ),
      },
      {
        id: "branch",
        meta: {
          label: "Branch",
          skeleton: () => <Skeleton className="h-4 w-32" />,
        },
        header: "Branch",
        cell: ({ row }) => (
          <span className="text-sm">
            {branchMap.get(row.original.branchId)?.name ??
              `Branch #${row.original.branchId}`}
          </span>
        ),
      },
      {
        accessorKey: "scopeLabel",
        meta: {
          label: "Scope",
          skeleton: () => <Skeleton className="h-4 w-28" />,
        },
        header: "Scope",
        cell: ({ row }) => (
          <div className="flex max-w-[220px] flex-col">
            <span className="truncate text-sm font-medium">
              {row.original.scopeLabel}
            </span>
            {row.original.note && (
              <span className="truncate text-xs text-muted-foreground">
                {row.original.note}
              </span>
            )}
          </div>
        ),
      },
      {
        id: "progress",
        meta: {
          label: "Counted",
          skeleton: () => <Skeleton className="h-4 w-24" />,
        },
        header: "Counted",
        cell: ({ row }) => {
          const items = itemsByAudit.get(row.original.id) ?? [];
          let counted = 0;
          let mismatches = 0;
          for (const item of items) {
            if (item.countedQty !== null) {
              counted++;
              if (Math.abs(item.countedQty - item.expectedQty) > 0.0001) {
                mismatches++;
              }
            }
          }
          return (
            <div className="flex flex-col text-xs">
              <span className="font-mono font-medium">
                {counted}/{items.length} counted
              </span>
              <span className="text-muted-foreground">
                {mismatches > 0
                  ? `${mismatches} variance${mismatches === 1 ? "" : "s"}`
                  : "No variances yet"}
              </span>
            </div>
          );
        },
      },
      {
        id: "variance",
        meta: {
          label: "Net Variance",
          skeleton: () => <Skeleton className="h-4 w-24" />,
        },
        header: "Net Variance",
        cell: ({ row }) => {
          const items = itemsByAudit.get(row.original.id) ?? [];
          let netUnits = 0;
          let netValue = 0;
          let hasCounted = false;
          for (const item of items) {
            if (item.countedQty === null) continue;
            hasCounted = true;
            const diff = item.countedQty - item.expectedQty;
            netUnits += diff;
            netValue += diff * item.unitCost;
          }
          if (!hasCounted) {
            return <span className="text-xs text-muted-foreground">—</span>;
          }
          const sign = netUnits > 0 ? "+" : "";
          return (
            <div className="flex flex-col text-xs">
              <span
                className={
                  netUnits < 0
                    ? "font-mono font-medium text-destructive"
                    : netUnits > 0
                      ? "font-mono font-medium text-emerald-600 dark:text-emerald-400"
                      : "font-mono text-muted-foreground"
                }
              >
                {sign}
                {formatQty(netUnits, true)} units
              </span>
              <span className="text-muted-foreground">
                {netValue >= 0 ? "+" : "-"}
                {formatMoney(Math.abs(netValue), currency)}
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: "status",
        meta: {
          label: "Status",
          skeleton: () => <Skeleton className="h-5 w-20 rounded-full" />,
        },
        header: "Status",
        cell: ({ row }) => {
          const cfg = AUDIT_STATUS_META[row.original.status];
          return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
        },
      },
      {
        id: "actions",
        enableSorting: false,
        enableHiding: false,
        meta: {
          headerClassName: "w-12 text-right",
          cellClassName: "text-right",
        },
        header: () => null,
        cell: ({ row }) => (
          <RowActionsMenu
            label={row.original.auditNumber}
            editLabel={
              row.original.status === "in_progress" ? "Open Count" : "View"
            }
            onEdit={() => openAudit(row.original)}
          />
        ),
      },
    ],
    [branchMap, itemsByAudit, currency],
  );

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-6">
      <SectionPageHeader
        title="Stock Audits"
        description="Run physical stock counts, compare expected vs counted quantities, and reconcile inventory variances."
        actions={
          canAdjust ? (
            <Button
              type="button"
              size="sm"
              responsiveIcon
              aria-label="New Audit"
              title="New Audit"
              onClick={openCreate}
            >
              <Plus data-icon="inline-start" />
              <span className="hidden sm:inline">New Audit</span>
            </Button>
          ) : undefined
        }
      />

      <DataTable
        columns={columns}
        data={paged}
        getRowId={(r) => String(r.id)}
        isLoading={isLoading}
        onRowClick={openAudit}
        pagination={{
          page,
          pageSize,
          totalItems: filtered.length,
          onPageChange: setPage,
          onPageSizeChange: (next) => {
            setPageSize(next);
            setPage(1);
          },
        }}
        toolbar={
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <Tabs
              value={statusTab}
              onValueChange={(v) => {
                setStatusTab(v);
                setPage(1);
              }}
            >
              <TabsList variant="line">
                <TabsTrigger value="all" className="px-3">
                  All
                </TabsTrigger>
                <TabsTrigger value="in_progress" className="px-3">
                  In Progress
                </TabsTrigger>
                <TabsTrigger value="completed" className="px-3">
                  Completed
                </TabsTrigger>
                <TabsTrigger value="cancelled" className="px-3">
                  Cancelled
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={branchFilter}
                onValueChange={(v) => {
                  setBranchFilter(v ?? "all");
                  setPage(1);
                }}
              >
                <SelectTrigger size="sm" className="w-[150px] bg-card">
                  <SelectValue>
                    {branchFilter === "all"
                      ? "All Branches"
                      : (branchMap.get(Number(branchFilter))?.name ?? "Branch")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Branches</SelectItem>
                  {meta.branches.map((b) => (
                    <SelectItem key={b.id} value={String(b.id)}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search audit #, scope, note..."
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                  className="h-8 bg-card pl-8 text-sm"
                />
              </div>
            </div>
          </div>
        }
        emptyState={
          <Empty className="border bg-card py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ClipboardCheck />
              </EmptyMedia>
              <EmptyTitle>No stock audits yet</EmptyTitle>
              <EmptyDescription>
                Start a cycle count or full warehouse audit to verify on-hand
                stock and reconcile missing or extra items.
              </EmptyDescription>
            </EmptyHeader>
            {canAdjust && (
              <EmptyContent>
                <Button type="button" size="sm" onClick={openCreate}>
                  <Plus data-icon="inline-start" />
                  New Audit
                </Button>
              </EmptyContent>
            )}
          </Empty>
        }
      />
    </div>
  );
}
