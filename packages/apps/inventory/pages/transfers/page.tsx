import { useMemo, useState } from "react";
import { ArrowLeftRight, Plus, Search } from "lucide-react";
import { useSync } from "xansync";
import { Auth, Drawer } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Alert,
  AlertDescription,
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
  Skeleton,
  Tabs,
  TabsList,
  TabsTrigger,
  type ColumnDef,
} from "xanos/ui";
import {
  EMPTY_INVENTORY_META,
  fetchInventoryMeta,
  fetchInventoryStocks,
  fetchTransfersBundle,
} from "../../lib/inventoryData";
import {
  formatDateTime,
  TRANSFER_STATUS_META,
  type StockTransferItemRow,
  type StockTransferRow,
} from "../../lib/inventoryUtils";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import { RowActionsMenu } from "../../partials/RowActionsMenu";
import { TransferDrawer } from "../../partials/TransferDrawer";
import { inventoryPermission } from "../../permission";

export default function InventoryTransfersPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const activeBranchId = workspace?.branch.id ?? 0;

  const canTransfer = inventoryPermission.has("transfer");

  const [statusTab, setStatusTab] = useState<string>("all");
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 200);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeTransfer, setActiveTransfer] = useState<StockTransferRow | null>(
    null,
  );

  const { data: metaRaw, isLoading: isMetaLoading } = useSync(
    () => fetchInventoryMeta(orgId),
    [orgId],
  );
  const { data: stocksRaw } = useSync(() => fetchInventoryStocks(orgId), [orgId]);
  const {
    data: bundleRaw,
    isLoading: isTransfersLoading,
    reload: reloadTransfers,
  } = useSync(() => fetchTransfersBundle(orgId), [orgId]);

  const meta = metaRaw ?? EMPTY_INVENTORY_META;
  const stocks = stocksRaw ?? [];
  const bundle = bundleRaw ?? { transfers: [], items: [] };
  const isLoading = isMetaLoading || isTransfersLoading;

  const branchMap = useMemo(
    () => new Map(meta.branches.map((b) => [b.id, b])),
    [meta.branches],
  );

  const itemsByTransfer = useMemo(() => {
    const map = new Map<number, StockTransferItemRow[]>();
    for (const item of bundle.items) {
      const list = map.get(item.transferId) ?? [];
      list.push(item);
      map.set(item.transferId, list);
    }
    return map;
  }, [bundle.items]);

  const filtered = useMemo(() => {
    const needle = debouncedQuery.trim().toLowerCase();
    return bundle.transfers.filter((t) => {
      if (statusTab !== "all" && t.status !== statusTab) return false;
      if (!needle) return true;
      return (
        t.transferNumber.toLowerCase().includes(needle) ||
        (t.note ?? "").toLowerCase().includes(needle) ||
        (branchMap.get(t.fromBranchId)?.name ?? "")
          .toLowerCase()
          .includes(needle) ||
        (branchMap.get(t.toBranchId)?.name ?? "").toLowerCase().includes(needle)
      );
    });
  }, [bundle.transfers, statusTab, debouncedQuery, branchMap]);

  const paged = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  const openCreate = () => {
    Drawer.open(
      "inventory:transfer",
      { defaultFromBranchId: activeBranchId },
      {
        title: "New Stock Transfer",
        description:
          "Move inventory from one branch to another with full audit history.",
        onSuccess: () => void reloadTransfers(),
      },
    );
  };

  const openTransfer = (row: StockTransferRow) => {
    Drawer.open(
      "inventory:transfer",
      {
        defaultFromBranchId: activeBranchId,
        transfer: row,
        transferItems: itemsByTransfer.get(row.id) ?? [],
      },
      {
        title: row.transferNumber,
        description:
          "Review transferred quantities or update dispatch and receiving status.",
        onSuccess: () => void reloadTransfers(),
      },
    );
  };

  const columns = useMemo<ColumnDef<StockTransferRow>[]>(
    () => [
      {
        accessorKey: "transferNumber",
        meta: {
          label: "Transfer #",
          skeleton: () => <Skeleton className="h-4 w-28" />,
        },
        header: "Transfer #",
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-mono text-sm font-medium">
              {row.original.transferNumber}
            </span>
            <span className="text-xs text-muted-foreground">
              {formatDateTime(row.original.createdAt)}
            </span>
          </div>
        ),
      },
      {
        id: "route",
        meta: {
          label: "Route",
          skeleton: () => <Skeleton className="h-4 w-44" />,
        },
        header: "From → To",
        cell: ({ row }) => {
          const fromName =
            branchMap.get(row.original.fromBranchId)?.name ??
            `Branch #${row.original.fromBranchId}`;
          const toName =
            branchMap.get(row.original.toBranchId)?.name ??
            `Branch #${row.original.toBranchId}`;
          return (
            <span className="text-sm">
              {fromName}{" "}
              <span className="text-muted-foreground">→</span> {toName}
            </span>
          );
        },
      },
      {
        id: "items",
        meta: {
          label: "Items",
          skeleton: () => <Skeleton className="h-5 w-16 rounded-full" />,
        },
        header: "Items",
        cell: ({ row }) => {
          const count = (itemsByTransfer.get(row.original.id) ?? []).length;
          return (
            <Badge variant="secondary" className="font-mono">
              {count} item{count === 1 ? "" : "s"}
            </Badge>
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
          const cfg = TRANSFER_STATUS_META[row.original.status];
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
            label={row.original.transferNumber}
            editLabel="View / Manage"
            onEdit={() => openTransfer(row.original)}
          />
        ),
      },
    ],
    [branchMap, itemsByTransfer],
  );

  if (!workspace) return null;

  const hasMultipleBranches = meta.branches.length >= 2;

  return (
    <div className="flex flex-col gap-6">
      <SectionPageHeader
        title="Stock Transfers"
        description="Dispatch and receive inventory between branches cleanly."
        actions={
          canTransfer ? (
            <Button
              type="button"
              size="sm"
              responsiveIcon
              aria-label="New Transfer"
              title="New Transfer"
              disabled={!hasMultipleBranches}
              onClick={openCreate}
            >
              <Plus data-icon="inline-start" />
              <span className="hidden sm:inline">New Transfer</span>
            </Button>
          ) : undefined
        }
      />

      {!isMetaLoading && !hasMultipleBranches && (
        <Alert>
          <ArrowLeftRight />
          <AlertDescription>
            Stock transfers require at least 2 active branches. Add another
            branch under Organization Settings → Branches when you expand
            locations.
          </AlertDescription>
        </Alert>
      )}

      <DataTable
        columns={columns}
        data={paged}
        getRowId={(r) => String(r.id)}
        isLoading={isLoading}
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
          <div className="flex flex-wrap items-center justify-between gap-3">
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
                <TabsTrigger value="draft" className="px-3">
                  Draft
                </TabsTrigger>
                <TabsTrigger value="in_transit" className="px-3">
                  In Transit
                </TabsTrigger>
                <TabsTrigger value="received" className="px-3">
                  Received
                </TabsTrigger>
                <TabsTrigger value="cancelled" className="px-3">
                  Cancelled
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search transfer #, branch, note..."
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                className="h-8 bg-card pl-8 text-sm"
              />
            </div>
          </div>
        }
        emptyState={
          <Empty className="border bg-card py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ArrowLeftRight />
              </EmptyMedia>
              <EmptyTitle>No stock transfers yet</EmptyTitle>
              <EmptyDescription>
                Move stock between branches with dispatch and receive
                checkpoints.
              </EmptyDescription>
            </EmptyHeader>
            {canTransfer && hasMultipleBranches && (
              <EmptyContent>
                <Button type="button" size="sm" onClick={openCreate}>
                  <Plus data-icon="inline-start" />
                  New Transfer
                </Button>
              </EmptyContent>
            )}
          </Empty>
        }
      />
    </div>
  );
}
