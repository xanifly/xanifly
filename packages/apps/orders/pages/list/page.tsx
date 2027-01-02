import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Eye,
  FileJson,
  FileSpreadsheet,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
} from "lucide-react";
import { useSync } from "xansync";
import { Drawer, extractRelationId } from "xanos";
import { useDataTable, useUserBranchWorkspace } from "xanos/hooks";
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
  SectionPageHeader,
  Skeleton,
  toast,
  type ColumnDef,
} from "xanos/ui";
import { ShipmentModel } from "@xanos/shipments/db";
import { mapShipmentRow, type ShipmentRow } from "@xanos/shipments/utils";
import { OrderModel, type OrderSource } from "../../db";
import {
  EMPTY_ORDER_META,
  EMPTY_PAGINATED_ORDERS,
  fetchOrderMeta,
  fetchOrdersTotalCount,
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
import { ordersPermission } from "../../permission";

const STATUS_TABS = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "no_response", label: "No Response" },
  { value: "confirmed", label: "Confirmed" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
  { value: "returned", label: "Returned" },
] as const;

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
  lockedStatus,
  title,
  description,
}: {
  initialStatus?: string;
  lockedStatus?: string;
  title?: string;
  description?: string;
} = {}) {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? 0;
  const branchName = workspace?.branch.name ?? "Main Branch";
  const currency = workspace?.org.currency || "BDT";

  const canCreate = ordersPermission.has("create");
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

  const table = useDataTable({
    status: lockedStatus
      ? lockedStatus
      : initialStatus && STATUS_TABS.some((t) => t.value === initialStatus)
        ? initialStatus
        : "all",
    source: "all",
    branch: isOwner ? "all" : branchId ? String(branchId) : "all",
    from: "",
    to: "",
    q: "",
    page: 1,
    pageSize: 15,
  }, { tabKey: "status" });
  const branchFilter = table.filters.branch;
  const effectiveBranchFilter = canSwitchBranch
    ? branchFilter
    : branchId
      ? String(branchId)
      : "all";
  const statusTab = lockedStatus ?? table.filters.status;
  const sourceFilter = table.filters.source;
  const fromFilter = table.filters.from;
  const toFilter = table.filters.to;
  const searchInput = table.search;
  const debouncedSearch = useDebouncedValue(searchInput, 250);
  const page = table.page;
  const pageSize = table.pageSize;
  const sorting = table.sorting;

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
            from: fromFilter || undefined,
            to: toFilter || undefined,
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
      fromFilter,
      toFilter,
      debouncedSearch,
      sortField,
      sortDirection,
    ],
  );

  const allCountState = useSync(
    () =>
      orgId && !lockedStatus
        ? fetchOrdersTotalCount({
            orgId,
            branchId:
              effectiveBranchFilter !== "all"
                ? Number(effectiveBranchFilter)
                : undefined,
            allowedBranchIds,
            sourceFilter,
            searchQuery: debouncedSearch,
            from: fromFilter || undefined,
            to: toFilter || undefined,
          })
        : Promise.resolve(0),
    [
      orgId,
      lockedStatus,
      effectiveBranchFilter,
      allowedBranchIds,
      sourceFilter,
      fromFilter,
      toFilter,
      debouncedSearch,
    ],
  );

  const data = listState.data ?? EMPTY_PAGINATED_ORDERS;
  const allOrdersTotal =
    statusTab === "all"
      ? data.total
      : (allCountState.data ?? data.total);
  const rows = data.orders;
  const isPageLoading = listState.isLoading;
  const hasShipmentsApp = Boolean(
    workspace?.org.installedApps.includes("shipments"),
  );
  const pageOrderIdsKey = useMemo(
    () =>
      rows
        .map((r) => r.id)
        .filter((id) => id > 0)
        .join(","),
    [rows],
  );

  const shipmentsState = useSync(async () => {
    if (!hasShipmentsApp || !orgId || !pageOrderIdsKey) {
      return new Map<number, ShipmentRow>();
    }
    const ids = pageOrderIdsKey.split(",").map(Number).filter(Boolean);
    const list = (await ShipmentModel.find({
      where: { organization: orgId, order: { in: ids } },
      order: { id: "desc" },
    }).catch(() => [])) as Array<any>;
    const map = new Map<number, ShipmentRow>();
    for (const s of list ?? []) {
      if (s.status === "cancelled") continue;
      const oid = extractRelationId(s.order);
      if (!oid || map.has(oid)) continue;
      map.set(oid, mapShipmentRow(s));
    }
    return map;
  }, [hasShipmentsApp, orgId, pageOrderIdsKey]);
  const shipmentsByOrderId = shipmentsState.data;

  useEffect(() => {
    if (initialStatus && STATUS_TABS.some((t) => t.value === initialStatus)) {
      table.setFilter("status", initialStatus);
    }
  }, [initialStatus]);

  useEffect(() => {
    if (listState.data && page > listState.data.pages) {
      table.setPage(Math.max(1, listState.data.pages));
    }
  }, [listState.data, page]);

  useEffect(() => {
    const onDataChanged = () => {
      listState.reload();
      metaState.reload();
      shipmentsState.reload();
    };
    window.addEventListener("xanifly:data-changed", onDataChanged);
    return () => {
      window.removeEventListener("xanifly:data-changed", onDataChanged);
    };
  }, [listState.reload, metaState.reload, shipmentsState.reload]);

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
          const src = getOrderSourceMeta(o.source);
          return (
            <div className="flex flex-col gap-0.5">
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
                {formatDateTime(o.createdAt)} · {o.itemsCount} pcs · {src.label}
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
        accessorKey: "grandTotal",
        meta: { label: "Total" },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={`Total (${currency})`} />
        ),
        cell: ({ row }) => {
          const o = row.original;
          return (
            <div className="flex flex-col font-mono">
              <span className="text-xs font-semibold text-foreground">
                {formatMoney(o.grandTotal, currency)}
              </span>
              <span className="font-sans text-[11px] text-muted-foreground">
                {ORDER_PAYMENT_METHOD_LABELS[o.paymentMethod]}
                {o.dueAmount > 0.01 && (
                  <span className="ml-1.5 font-mono text-rose-600 dark:text-rose-400">
                    · Due {formatMoney(o.dueAmount, currency)}
                  </span>
                )}
              </span>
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
          const pay = ORDER_PAYMENT_STATUS_META[row.original.paymentStatus];
          return (
            <Badge
              variant="secondary"
              className={`text-[11px] font-medium ${pay.tone}`}
            >
              {pay.label}
            </Badge>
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
      ...(hasShipmentsApp
        ? ([
            {
              id: "shipment",
              enableSorting: false,
              meta: { label: "Shipment" },
              header: "Shipment",
              cell: ({ row }) => {
                const shp = shipmentsByOrderId?.get(row.original.id);
                if (!shp) {
                  return (
                    <span className="text-xs text-muted-foreground">—</span>
                  );
                }
                return (
                  <div className="flex flex-col items-start gap-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        Drawer.open(
                          "shipments:view",
                          { shipment: shp },
                          {
                            onSuccess: () => {
                              shipmentsState.reload();
                              listState.reload();
                            },
                          },
                        );
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 rounded bg-violet-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-violet-700 transition-colors hover:bg-violet-500/20 dark:text-violet-300"
                      title={`View ${shp.shipmentNumber}`}
                    >
                      <Truck className="size-2.5 shrink-0" />
                      {shp.shipmentNumber}
                    </button>
                    <span className="text-[10px] capitalize text-muted-foreground">
                      {[shp.courierName, shp.status.replace("_", " ")]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </div>
                );
              },
            },
          ] satisfies ColumnDef<OrderRow>[])
        : []),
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
    [
      branchFilter,
      metaState.data?.branches.length,
      branchNameMap,
      currency,
      copiedOrderId,
      hasShipmentsApp,
      shipmentsByOrderId,
    ],
  );

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title={title ?? "All Orders"}
        description={
          description ?? "Browse and manage POS, online, phone & social orders."
        }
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
        table={table}
        columns={columns}
        data={rows}
        totalItems={data.total}
        getRowId={(row) => String(row.id)}
        isLoading={isPageLoading}
        enableRowSelection={canDelete}
        enableColumnVisibility
        onSortingChange={(next) => {
          table.setSorting(next);
          table.setPage(1);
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
        empty={{
          icon: ShoppingBag,
          title: lockedStatus
            ? `No ${(title ?? "orders").toLowerCase()}`
            : "No orders found",
          description: lockedStatus
            ? "Orders matching this status will appear here."
            : "Try changing filters or create a new order. Completed POS sales appear here automatically.",
          action: canCreate ? (
            <Button size="sm" onClick={openCreateOrder}>
              <Plus className="mr-1.5 size-4" />
              New Order
            </Button>
          ) : undefined,
        }}
        tabs={
          lockedStatus
            ? undefined
            : {
                maxVisible: STATUS_TABS.length,
                items: STATUS_TABS.map((t) => ({
                  value: t.value,
                  label: t.label,
                  ...(t.value === "all" ? { count: allOrdersTotal } : {}),
                })),
              }
        }
        search={{
          placeholder: "Search order #, name, phone...",
          className: "sm:w-52",
        }}
        filters={[
          {
            key: "source",
            placeholder: "All Sources",
            className: "w-32",
            options: [
              { value: "all", label: "All Sources" },
              ...(Object.keys(ORDER_SOURCE_META) as OrderSource[]).map((s) => ({
                value: s,
                label: getOrderSourceMeta(s).label,
              })),
            ],
          },
          ...(canSwitchBranch
            ? [
                {
                  key: "branch",
                  placeholder: "All Branches",
                  className: "w-36",
                  options: [
                    { value: "all", label: "All Branches" },
                    ...(isOwner
                      ? (metaState.data?.branches ?? [])
                      : allowedBranches
                    ).map((b) => ({
                      value: String(b.id),
                      label: b.name,
                    })),
                  ],
                },
              ]
            : []),
        ]}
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
