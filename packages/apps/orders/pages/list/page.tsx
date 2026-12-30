import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Eye,
  FileJson,
  FileSpreadsheet,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { useSync } from "xansync";
import { Auth, Drawer } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  DataTable,
  DataTableColumnHeader,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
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
  toast,
  type ColumnDef,
  type SortingState,
} from "xanos/ui";
import { OrderModel, type OrderSource } from "../../db";
import {
  EMPTY_ORDER_META,
  EMPTY_PAGINATED_ORDERS,
  fetchOrderMeta,
  fetchPaginatedOrders,
  type OrderSortField,
} from "../../lib/orderData";
import {
  ORDER_PAYMENT_METHOD_LABELS,
  ORDER_PAYMENT_STATUS_META,
  ORDER_SOURCE_META,
  ORDER_STATUS_META,
  formatDateTime,
  formatMoney,
  getOrderSourceMeta,
  type OrderRow,
} from "../../lib/orderUtils";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import { OrderDetailDrawer } from "../../partials/OrderDetailDrawer";
import { OrderDrawer } from "../../partials/OrderDrawer";
import { ordersPermission } from "../../permission";

const PRIMARY_TABS = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
] as const;

const MORE_STATUS_OPTIONS = [
  { value: "no_response", label: "No Response" },
  { value: "on_hold", label: "On Hold" },
  { value: "processing", label: "Packing" },
  { value: "cancelled", label: "Cancelled" },
  { value: "returned", label: "Returned" },
] as const;

const STATUS_TABS = [...PRIMARY_TABS, ...MORE_STATUS_OPTIONS] as const;

function downloadOrdersFile(
  rows: readonly OrderRow[],
  format: "csv" | "json",
) {
  if (rows.length === 0) return;
  let content = "";
  let mime = "text/csv;charset=utf-8;";
  let ext = "csv";
  if (format === "json") {
    content = JSON.stringify(rows, null, 2);
    mime = "application/json;charset=utf-8;";
    ext = "json";
  } else {
    const headers = [
      "Order #",
      "Source",
      "Customer",
      "Phone",
      "Items",
      "Total",
      "Paid",
      "Due",
      "Payment Method",
      "Payment Status",
      "Status",
      "Date",
    ];
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const body = rows.map((o) =>
      [
        o.orderNumber,
        o.source,
        o.customerName,
        o.customerPhone ?? "",
        o.itemsCount,
        o.grandTotal.toFixed(2),
        o.paidAmount.toFixed(2),
        o.dueAmount.toFixed(2),
        o.paymentMethod,
        o.paymentStatus,
        o.status,
        o.createdAt,
      ]
        .map(esc)
        .join(","),
    );
    content = [headers.map(esc).join(","), ...body].join("\n");
  }
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `orders-${new Date().toISOString().slice(0, 10)}.${ext}`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function OrdersListPage({
  initialStatus,
}: {
  initialStatus?: string;
} = {}) {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? 0;
  const orgName = workspace?.org.name ?? "Store";
  const branchName = workspace?.branch.name ?? "Main Branch";
  const currency = workspace?.org.currency || "BDT";

  const canCreate = ordersPermission.has("create");
  const canManage = ordersPermission.has("manage");
  const canCancel = ordersPermission.has("cancel");
  const canDelete = ordersPermission.has("delete");

  const isOwner = Boolean(workspace?.org.isOwner);
  const allowedBranches = useMemo(
    () =>
      isOwner
        ? (workspace?.branches ?? [])
        : (workspace?.branches ?? []).filter((b) => b.id === branchId),
    [isOwner, workspace?.branches, branchId],
  );
  const allowedBranchIds = useMemo(
    () => (isOwner ? undefined : allowedBranches.map((b) => b.id)),
    [isOwner, allowedBranches],
  );
  const canSwitchBranch = isOwner || allowedBranches.length > 1;

  const [branchFilter, setBranchFilter] = useState<string>(() =>
    isOwner ? "all" : branchId ? String(branchId) : "all",
  );
  const effectiveBranchFilter = canSwitchBranch
    ? branchFilter
    : branchId
      ? String(branchId)
      : "all";
  const [statusTab, setStatusTab] = useState(() => {
    if (initialStatus && STATUS_TABS.some((t) => t.value === initialStatus)) {
      return initialStatus;
    }
    if (typeof window === "undefined") return "all";
    const s = new URLSearchParams(window.location.search).get("status");
    return s && STATUS_TABS.some((t) => t.value === s) ? s : "all";
  });
  const [sourceFilter, setSourceFilter] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 250);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [sorting, setSorting] = useState<SortingState>([]);

  const [createOpen, setCreateOpen] = useState(false);
  const [activeOrder, setActiveOrder] = useState<OrderRow | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const [bulkDeletingRows, setBulkDeletingRows] = useState<OrderRow[]>([]);
  const [clearBulkRef, setClearBulkRef] = useState<(() => void) | null>(null);
  const [deletingBulk, setDeletingBulk] = useState(false);

  const sortField: OrderSortField = (() => {
    const first = sorting[0];
    if (!first) return "id";
    if (
      first.id === "orderNumber" ||
      first.id === "customerName" ||
      first.id === "grandTotal" ||
      first.id === "status"
    ) {
      return first.id;
    }
    return "id";
  })();
  const sortDirection: "asc" | "desc" = sorting[0]
    ? sorting[0].desc
      ? "desc"
      : "asc"
    : "desc";

  const metaState = useSync(
    () =>
      orgId
        ? fetchOrderMeta(orgId, branchId)
        : Promise.resolve(EMPTY_ORDER_META),
    [orgId, branchId],
  );

  const listState = useSync(
    () =>
      orgId
        ? fetchPaginatedOrders({
            orgId,
            branchId:
              effectiveBranchFilter !== "all"
                ? Number(effectiveBranchFilter)
                : undefined,
            allowedBranchIds,
            page,
            pageSize,
            statusTab,
            sourceFilter,
            searchQuery: debouncedSearch,
            sortField,
            sortDirection,
          })
        : Promise.resolve(EMPTY_PAGINATED_ORDERS),
    [
      orgId,
      effectiveBranchFilter,
      allowedBranchIds,
      page,
      pageSize,
      statusTab,
      sourceFilter,
      debouncedSearch,
      sortField,
      sortDirection,
    ],
  );

  const data = listState.data ?? EMPTY_PAGINATED_ORDERS;
  const rows = data.orders;
  const isPageLoading = listState.isLoading;

  useEffect(() => {
    if (initialStatus && STATUS_TABS.some((t) => t.value === initialStatus)) {
      setStatusTab(initialStatus);
      setPage(1);
    }
  }, [initialStatus]);

  useEffect(() => {
    if (listState.data && page > listState.data.pages) {
      setPage(Math.max(1, listState.data.pages));
    }
  }, [listState.data, page]);

  useEffect(() => {
    const onDataChanged = () => {
      listState.reload();
      metaState.reload();
    };
    window.addEventListener("xanifly:data-changed", onDataChanged);
    return () => {
      window.removeEventListener("xanifly:data-changed", onDataChanged);
    };
  }, [listState.reload, metaState.reload]);

  const branchNameMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const b of metaState.data?.branches ?? []) {
      map.set(b.id, b.name);
    }
    return map;
  }, [metaState.data?.branches]);

  const [copiedOrderId, setCopiedOrderId] = useState<number | null>(null);

  const handleCopyOrderNumber = (o: OrderRow) => {
    void navigator.clipboard?.writeText(o.orderNumber).then(() => {
      setCopiedOrderId(o.id);
      toast.add({ title: `Copied ${o.orderNumber}`, type: "success" });
      window.setTimeout(() => {
        setCopiedOrderId((prev) => (prev === o.id ? null : prev));
      }, 1500);
    });
  };

  const openDetail = (order: OrderRow) => {
    Drawer.open("orders:view", {
      order,
      branchName: branchNameMap.get(order.branchId) ?? branchName,
      onUpdated: () => {
        listState.reload();
      },
      onDeleted: () => {
        listState.reload();
        metaState.reload();
      },
    });
  };

  const openCreateOrder = () => {
    Drawer.open(
      "orders:create",
      { branchId },
      {
        onSuccess: (created?: OrderRow) => {
          listState.reload();
          metaState.reload();
          if (created) openDetail(created);
        },
      },
    );
  };

  const handleBulkDelete = async () => {
    if (bulkDeletingRows.length === 0) return;
    setDeletingBulk(true);
    try {
      const ids = bulkDeletingRows.map((r) => r.id);
      await OrderModel.delete({ where: { id: { in: ids } } });
      toast.add({ title: `Deleted ${ids.length} orders.`, type: "success" });
      clearBulkRef?.();
      setBulkDeletingRows([]);
      setClearBulkRef(null);
      listState.reload();
    } catch (err: any) {
      toast.add({
        title: err?.message || "Failed to delete orders.",
        type: "error",
      });
    } finally {
      setDeletingBulk(false);
    }
  };

  const columns = useMemo<ColumnDef<OrderRow>[]>(
    () => [
      {
        accessorKey: "orderNumber",
        meta: {
          label: "Order #",
          skeleton: () => (
            <div className="flex flex-col gap-1">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-3 w-20" />
            </div>
          ),
        },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Order #" />
        ),
        cell: ({ row }) => {
          const o = row.original;
          const copied = copiedOrderId === o.id;
          return (
            <div className="flex flex-col">
              <div className="inline-flex items-center gap-1">
                <span className="font-mono text-xs font-semibold text-foreground">
                  {o.orderNumber}
                </span>
                <button
                  type="button"
                  title="Copy order number"
                  aria-label={`Copy ${o.orderNumber}`}
                  onClick={() => handleCopyOrderNumber(o)}
                  className="cursor-pointer rounded p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {copied ? (
                    <Check className="size-3 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                </button>
              </div>
              <span className="text-[11px] text-muted-foreground">
                {formatDateTime(o.createdAt)}
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: "customerName",
        meta: {
          label: "Customer",
          skeleton: () => (
            <div className="flex flex-col gap-1">
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-3 w-24" />
            </div>
          ),
        },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Customer" />
        ),
        cell: ({ row }) => {
          const o = row.original;
          return (
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-medium">
                {o.customerName}
              </span>
              {o.customerPhone && (
                <span className="font-mono text-[11px] text-muted-foreground">
                  {o.customerPhone}
                </span>
              )}
            </div>
          );
        },
      },
      {
        id: "source",
        enableSorting: false,
        meta: { label: "Source" },
        header: "Source",
        cell: ({ row }) => {
          const src = getOrderSourceMeta(row.original.source);
          return (
            <Badge
              variant="secondary"
              className={`text-[11px] font-medium ${src.tone}`}
            >
              {src.label}
            </Badge>
          );
        },
      },
      ...(branchFilter === "all" && (metaState.data?.branches.length ?? 0) > 1
        ? ([
            {
              id: "branch",
              enableSorting: false,
              meta: { label: "Branch" },
              header: "Branch",
              cell: ({ row }) => (
                <Badge variant="outline" className="text-[11px] font-normal">
                  {branchNameMap.get(row.original.branchId) ?? "Branch"}
                </Badge>
              ),
            },
          ] satisfies ColumnDef<OrderRow>[])
        : []),
      {
        id: "itemsCount",
        enableSorting: false,
        meta: { label: "Items" },
        header: "Items",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.itemsCount} pcs
          </span>
        ),
      },
      {
        accessorKey: "grandTotal",
        meta: { label: "Total" },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={`Total (${currency})`} />
        ),
        cell: ({ row }) => {
          const o = row.original;
          return (
            <div className="flex flex-col font-mono">
              <span className="text-xs font-semibold">
                {formatMoney(o.grandTotal, currency)}
              </span>
              {o.dueAmount > 0.01 && (
                <span className="text-[11px] text-rose-600 dark:text-rose-400">
                  Due {formatMoney(o.dueAmount, currency)}
                </span>
              )}
            </div>
          );
        },
      },
      {
        id: "payment",
        enableSorting: false,
        meta: { label: "Payment" },
        header: "Payment",
        cell: ({ row }) => {
          const o = row.original;
          const pay = ORDER_PAYMENT_STATUS_META[o.paymentStatus];
          return (
            <div className="flex flex-col items-start gap-0.5">
              <Badge
                variant="secondary"
                className={`text-[11px] font-medium ${pay.tone}`}
              >
                {pay.label}
              </Badge>
              <span className="text-[10px] text-muted-foreground">
                {ORDER_PAYMENT_METHOD_LABELS[o.paymentMethod]}
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: "status",
        meta: { label: "Status" },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Status" />
        ),
        cell: ({ row }) => {
          const st = ORDER_STATUS_META[row.original.status];
          return (
            <Badge
              variant="secondary"
              className={`text-[11px] font-medium ${st.tone}`}
            >
              {st.label}
            </Badge>
          );
        },
      },
      {
        id: "actions",
        enableSorting: false,
        enableHiding: false,
        meta: { label: "Actions", headerClassName: "text-right" },
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <div
            className="flex justify-end"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="View order"
              onClick={() => openDetail(row.original)}
            >
              <Eye className="size-4" />
            </Button>
          </div>
        ),
      },
    ],
    [branchFilter, metaState.data?.branches.length, branchNameMap, currency, copiedOrderId],
  );

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="All Orders"
        description="Browse and manage POS, online, phone & social orders."
        actions={
          <>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    responsiveIcon
                    aria-label="Export orders"
                    title="Export orders"
                    disabled={rows.length === 0}
                  />
                }
              >
                <Download data-icon="inline-start" />
                <span className="hidden sm:inline">Export</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Export orders as</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => downloadOrdersFile(rows, "csv")}
                  >
                    <FileSpreadsheet className="size-3.5 text-muted-foreground" />
                    <span className="font-medium">CSV</span>
                    <span className="ml-auto text-[11px] text-muted-foreground">
                      Excel
                    </span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => downloadOrdersFile(rows, "json")}
                  >
                    <FileJson className="size-3.5 text-muted-foreground" />
                    <span className="font-medium">JSON</span>
                    <span className="ml-auto text-[11px] text-muted-foreground">
                      Data
                    </span>
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>

            {canCreate && (
              <Button
                type="button"
                size="sm"
                responsiveIcon
                aria-label="New Order"
                title="New Order"
                onClick={openCreateOrder}
              >
                <Plus data-icon="inline-start" />
                <span className="hidden sm:inline">New Order</span>
              </Button>
            )}
          </>
        }
      />

      <DataTable
        columns={columns}
        data={rows}
        getRowId={(row) => String(row.id)}
        isLoading={isPageLoading}
        enableRowSelection={canDelete}
        enableColumnVisibility
        sorting={sorting}
        onSortingChange={(next) => {
          setSorting(next);
          setPage(1);
        }}
        pagination={{
          page,
          pageSize,
          totalItems: data.total,
          onPageChange: setPage,
          onPageSizeChange: (nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          },
        }}
        renderBulkActions={
          canDelete
            ? (selectedRows, clearSelection) => (
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() => {
                    setBulkDeletingRows(selectedRows);
                    setClearBulkRef(() => clearSelection);
                  }}
                >
                  <Trash2 data-icon="inline-start" />
                  Delete ({selectedRows.length})
                </Button>
              )
            : undefined
        }
        emptyState={
          <Empty className="py-16">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ShoppingBag className="size-5" />
              </EmptyMedia>
              <EmptyTitle>No orders found</EmptyTitle>
              <EmptyDescription>
                Try changing filters or create a new order. Completed POS sales
                appear here automatically.
              </EmptyDescription>
            </EmptyHeader>
            {canCreate && (
              <EmptyContent>
                <Button size="sm" onClick={openCreateOrder}>
                  <Plus className="mr-1.5 size-4" />
                  New Order
                </Button>
              </EmptyContent>
            )}
          </Empty>
        }
        toolbar={
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 overflow-x-auto pb-0.5">
              <Tabs
                value={statusTab}
                onValueChange={(next) => {
                  setStatusTab(next);
                  setPage(1);
                }}
              >
                <TabsList variant="line">
                  {PRIMARY_TABS.map((t) => (
                    <TabsTrigger key={t.value} value={t.value} className="px-2.5">
                      {t.label}
                      {t.value === "all" ? ` (${data.total})` : ""}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Select
                value={
                  MORE_STATUS_OPTIONS.some((o) => o.value === statusTab)
                    ? statusTab
                    : "more"
                }
                onValueChange={(v) => {
                  if (!v || v === "more") {
                    setStatusTab("all");
                  } else {
                    setStatusTab(v);
                  }
                  setPage(1);
                }}
              >
                <SelectTrigger size="sm" className="w-32 bg-card">
                  <SelectValue>
                    {MORE_STATUS_OPTIONS.find((o) => o.value === statusTab)
                      ?.label ?? "More Status"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="more">More Status</SelectItem>
                  {MORE_STATUS_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="relative w-full sm:w-52">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search order #, name, phone..."
                  value={searchInput}
                  onChange={(e) => {
                    setSearchInput(e.target.value);
                    setPage(1);
                  }}
                  className="h-8 bg-card pl-8 text-sm"
                />
              </div>

              <Select
                value={sourceFilter}
                onValueChange={(v) => {
                  setSourceFilter(v ?? "all");
                  setPage(1);
                }}
              >
                <SelectTrigger size="sm" className="w-32 bg-card">
                  <SelectValue>
                    {sourceFilter === "all"
                      ? "All Sources"
                      : getOrderSourceMeta(sourceFilter).label}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Sources</SelectItem>
                  {(Object.keys(ORDER_SOURCE_META) as OrderSource[]).map(
                    (s) => (
                      <SelectItem key={s} value={s}>
                        {getOrderSourceMeta(s).label}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>

              {canSwitchBranch && (
                <Select
                  value={effectiveBranchFilter}
                  onValueChange={(v) => {
                    setBranchFilter(v ?? "all");
                    setPage(1);
                  }}
                >
                  <SelectTrigger size="sm" className="w-36 bg-card">
                    <SelectValue>
                      {effectiveBranchFilter === "all"
                        ? "All Branches"
                        : (branchNameMap.get(Number(effectiveBranchFilter)) ??
                          "All Branches")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Branches</SelectItem>
                    {(isOwner
                      ? (metaState.data?.branches ?? [])
                      : allowedBranches
                    ).map((b) => (
                      <SelectItem key={b.id} value={String(b.id)}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>
        }
      />

      <Dialog
        open={bulkDeletingRows.length > 0}
        onOpenChange={(v) => {
          if (!v) setBulkDeletingRows([]);
        }}
      >
        <DialogContent className="sm:max-w-sm shadow-none">
          <DialogHeader>
            <DialogTitle>Delete {bulkDeletingRows.length} orders?</DialogTitle>
            <DialogDescription>
              This action cannot be undone. Selected orders and their line items
              will be permanently removed.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={deletingBulk}
              onClick={() => setBulkDeletingRows([])}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deletingBulk}
              onClick={handleBulkDelete}
            >
              {deletingBulk ? "Deleting..." : "Delete Orders"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
