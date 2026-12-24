import { useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  Eye,
  FileJson,
  FileSpreadsheet,
  Plus,
  Search,
  Trash2,
  Truck,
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
import { ShipmentModel } from "../../db";
import {
  EMPTY_PAGINATED_SHIPMENTS,
  EMPTY_SHIPMENT_META,
  fetchPaginatedShipments,
  fetchShipmentMeta,
  type ShipmentSortField,
} from "../../lib/shipmentData";
import {
  SHIPMENT_COURIERS,
  SHIPMENT_STATUS_META,
  formatDateTime,
  formatMoney,
  type ShipmentRow,
} from "../../lib/shipmentUtils";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import { ShipmentDrawer } from "../../partials/ShipmentDrawer";
import { shipmentsPermission } from "../../permission";

const STATUS_TABS = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "packed", label: "Packed" },
  { value: "dispatched", label: "Dispatched" },
  { value: "in_transit", label: "In Transit" },
  { value: "delivered", label: "Delivered" },
  { value: "returned", label: "Returned" },
] as const;

function downloadShipmentsFile(
  rows: readonly ShipmentRow[],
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
      "Shipment #",
      "Order #",
      "Recipient",
      "Phone",
      "City",
      "Courier",
      "Tracking Code",
      "COD Amount",
      "Shipping Fee",
      "Status",
      "Created",
    ];
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const body = rows.map((s) =>
      [
        s.shipmentNumber,
        s.orderNumber ?? "",
        s.recipientName,
        s.recipientPhone ?? "",
        s.city ?? "",
        s.courierName ?? "",
        s.trackingCode ?? "",
        s.codAmount.toFixed(2),
        s.shippingFee.toFixed(2),
        s.status,
        s.createdAt,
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
  a.download = `shipments-${new Date().toISOString().slice(0, 10)}.${ext}`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ShipmentsListPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? 0;
  const orgName = workspace?.org.name ?? "Store";
  const currency = workspace?.org.currency || "BDT";

  const canCreate = shipmentsPermission.has("create");
  const canDelete = shipmentsPermission.has("delete");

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
  const [statusTab, setStatusTab] = useState("all");
  const [courierFilter, setCourierFilter] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 250);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [sorting, setSorting] = useState<SortingState>([]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<ShipmentRow | null>(null);
  const [initialOrderId, setInitialOrderId] = useState<number | null>(null);
  const handledPrefillRef = useRef(false);

  const [bulkDeletingRows, setBulkDeletingRows] = useState<ShipmentRow[]>([]);
  const [clearBulkRef, setClearBulkRef] = useState<(() => void) | null>(null);
  const [deletingBulk, setDeletingBulk] = useState(false);

  const sortField: ShipmentSortField = (() => {
    const first = sorting[0];
    if (!first) return "id";
    if (
      first.id === "shipmentNumber" ||
      first.id === "recipientName" ||
      first.id === "codAmount" ||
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
        ? fetchShipmentMeta(orgId, branchFilter !== "all" ? Number(branchFilter) : undefined)
        : Promise.resolve(EMPTY_SHIPMENT_META),
    [orgId, branchFilter],
  );

  // Auto-open Create Shipment drawer immediately when navigated from Orders
  useEffect(() => {
    if (handledPrefillRef.current || !orgId) return;
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const fromUrl = Number(params.get("orderId") || 0);
    let fromStorage = 0;
    try {
      fromStorage = Number(
        window.sessionStorage.getItem("xanos_pending_shipment_order_id") || 0,
      );
      if (fromStorage) {
        window.sessionStorage.removeItem("xanos_pending_shipment_order_id");
      }
    } catch {
      // ignore storage errors
    }
    const rawId = fromUrl || fromStorage;
    if (!rawId) return;
    handledPrefillRef.current = true;
    Drawer.open(
      "shipments:create",
      { orderId: rawId, branchId },
      {
        onSuccess: () => {
          listState.reload();
          metaState.reload();
        },
      },
    );
    if (fromUrl) {
      params.delete("orderId");
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}`;
      window.history.replaceState({}, "", nextUrl);
    }
  }, [orgId]);

  const listState = useSync(
    () =>
      orgId
        ? fetchPaginatedShipments({
            orgId,
            branchId:
              effectiveBranchFilter !== "all"
                ? Number(effectiveBranchFilter)
                : undefined,
            allowedBranchIds,
            page,
            pageSize,
            statusTab,
            courierFilter,
            searchQuery: debouncedSearch,
            sortField,
            sortDirection,
          })
        : Promise.resolve(EMPTY_PAGINATED_SHIPMENTS),
    [
      orgId,
      effectiveBranchFilter,
      allowedBranchIds,
      page,
      pageSize,
      statusTab,
      courierFilter,
      debouncedSearch,
      sortField,
      sortDirection,
    ],
  );

  const data = listState.data ?? EMPTY_PAGINATED_SHIPMENTS;
  const rows = data.shipments;
  const isPageLoading = listState.isLoading;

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

  const handleBulkDelete = async () => {
    if (bulkDeletingRows.length === 0) return;
    setDeletingBulk(true);
    try {
      const ids = bulkDeletingRows.map((r) => r.id);
      await ShipmentModel.delete({ where: { id: { in: ids } } });
      toast.add({
        title: `Deleted ${ids.length} shipments.`,
        type: "success",
      });
      clearBulkRef?.();
      setBulkDeletingRows([]);
      setClearBulkRef(null);
      listState.reload();
    } catch (err: any) {
      toast.add({
        title: err?.message || "Failed to delete shipments.",
        type: "error",
      });
    } finally {
      setDeletingBulk(false);
    }
  };

  const columns = useMemo<ColumnDef<ShipmentRow>[]>(
    () => [
      {
        accessorKey: "shipmentNumber",
        meta: {
          label: "Shipment #",
          skeleton: () => (
            <div className="flex flex-col gap-1">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-3 w-20" />
            </div>
          ),
        },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Shipment #" />
        ),
        cell: ({ row }) => {
          const s = row.original;
          return (
            <div className="flex flex-col">
              <span className="font-mono text-xs font-semibold text-foreground">
                {s.shipmentNumber}
              </span>
              <span className="text-[11px] text-muted-foreground">
                {s.orderNumber
                  ? `${s.orderNumber} · ${formatDateTime(s.createdAt)}`
                  : formatDateTime(s.createdAt)}
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: "recipientName",
        meta: {
          label: "Recipient",
          skeleton: () => (
            <div className="flex flex-col gap-1">
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-3 w-24" />
            </div>
          ),
        },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Recipient" />
        ),
        cell: ({ row }) => {
          const s = row.original;
          return (
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-medium">
                {s.recipientName}
              </span>
              <span className="text-[11px] text-muted-foreground">
                {[s.recipientPhone, s.city].filter(Boolean).join(" · ") || "—"}
              </span>
            </div>
          );
        },
      },
      {
        id: "courier",
        enableSorting: false,
        meta: { label: "Courier / Tracking" },
        header: "Courier / Tracking",
        cell: ({ row }) => {
          const s = row.original;
          return (
            <div className="flex flex-col text-xs">
              <span className="font-medium">
                {s.courierName || "Unassigned"}
              </span>
              {s.trackingCode && (
                <span className="font-mono text-[11px] text-muted-foreground">
                  {s.trackingCode}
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
          ] satisfies ColumnDef<ShipmentRow>[])
        : []),
      {
        accessorKey: "codAmount",
        meta: { label: "COD / Fee" },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="COD / Fee" />
        ),
        cell: ({ row }) => {
          const s = row.original;
          return (
            <div className="flex flex-col font-mono text-xs">
              <span className="font-semibold">
                {s.codAmount > 0 ? formatMoney(s.codAmount, currency) : "Paid"}
              </span>
              <span className="text-[11px] text-muted-foreground">
                Fee {formatMoney(s.shippingFee, currency)}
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
          const st = SHIPMENT_STATUS_META[row.original.status];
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
              aria-label="View shipment"
              onClick={() => {
                Drawer.open(
                  "shipments:view",
                  {
                    shipment: row.original,
                    branchId: row.original.branchId,
                    onDeleted: () => listState.reload(),
                  },
                  {
                    onSuccess: () => {
                      listState.reload();
                      metaState.reload();
                    },
                  },
                );
              }}
            >
              <Eye className="size-4" />
            </Button>
          </div>
        ),
      },
    ],
    [branchFilter, metaState.data?.branches.length, branchNameMap, currency],
  );

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="All Shipments"
        description={`Track parcels, courier codes, and COD amounts for ${orgName}.`}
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
                    aria-label="Export shipments"
                    title="Export shipments"
                    disabled={rows.length === 0}
                  />
                }
              >
                <Download data-icon="inline-start" />
                <span className="hidden sm:inline">Export</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Export shipments as</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => downloadShipmentsFile(rows, "csv")}
                  >
                    <FileSpreadsheet className="size-3.5 text-muted-foreground" />
                    <span className="font-medium">CSV</span>
                    <span className="ml-auto text-[11px] text-muted-foreground">
                      Excel
                    </span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => downloadShipmentsFile(rows, "json")}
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
                aria-label="New Shipment"
                title="New Shipment"
                onClick={() => {
                  Drawer.open(
                    "shipments:create",
                    { branchId },
                    {
                      onSuccess: () => {
                        listState.reload();
                        metaState.reload();
                      },
                    },
                  );
                }}
              >
                <Plus data-icon="inline-start" />
                <span className="hidden sm:inline">New Shipment</span>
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
        onRowClick={(row) => {
          Drawer.open(
            "shipments:view",
            {
              shipment: row,
              branchId: row.branchId,
              onDeleted: () => listState.reload(),
            },
            {
              onSuccess: () => {
                listState.reload();
                metaState.reload();
              },
            },
          );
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
                <Truck className="size-5" />
              </EmptyMedia>
              <EmptyTitle>No shipments found</EmptyTitle>
              <EmptyDescription>
                Try adjusting filters or create a new shipment linked to an
                order.
              </EmptyDescription>
            </EmptyHeader>
            {canCreate && (
              <EmptyContent>
                <Button
                  size="sm"
                  onClick={() => {
                    Drawer.open(
                      "shipments:create",
                      { branchId },
                      {
                        onSuccess: () => {
                          listState.reload();
                          metaState.reload();
                        },
                      },
                    );
                  }}
                >
                  <Plus className="mr-1.5 size-4" />
                  New Shipment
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
                  {STATUS_TABS.map((t) => (
                    <TabsTrigger
                      key={t.value}
                      value={t.value}
                      className="px-2.5"
                    >
                      {t.label}
                      {t.value === "all" ? ` (${data.total})` : ""}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-52">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search #, order, tracking..."
                  value={searchInput}
                  onChange={(e) => {
                    setSearchInput(e.target.value);
                    setPage(1);
                  }}
                  className="h-8 bg-card pl-8 text-sm"
                />
              </div>

              <Select
                value={courierFilter}
                onValueChange={(v) => {
                  setCourierFilter(v ?? "all");
                  setPage(1);
                }}
              >
                <SelectTrigger size="sm" className="w-36 bg-card">
                  <SelectValue>
                    {courierFilter === "all" ? "All Couriers" : courierFilter}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Couriers</SelectItem>
                  {SHIPMENT_COURIERS.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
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
            <DialogTitle>
              Delete {bulkDeletingRows.length} shipments?
            </DialogTitle>
            <DialogDescription>
              This action cannot be undone. Selected shipment records will be
              permanently removed.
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
              {deletingBulk ? "Deleting..." : "Delete Shipments"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
