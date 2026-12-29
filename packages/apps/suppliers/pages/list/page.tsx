import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileCode2,
  FileJson,
  FileSpreadsheet,
  FileText,
  Loader2,
  Plus,
  Search,
  Trash2,
  Truck,
} from "lucide-react";
import { useSync } from "xansync";
import { Auth, Drawer } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  Button,
  DataTable,
  DataTableColumnHeader,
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
import { SupplierModel } from "../../db";
import {
  EMPTY_PAGINATED_SUPPLIERS,
  EMPTY_SUPPLIER_META,
  exportSuppliers,
  fetchPaginatedSuppliers,
  fetchSuppliersMeta,
  type SupplierExportFormat,
  type SupplierSortField,
} from "../../lib/supplierData";
import {
  buildWhatsAppSupplierUrl,
  formatDateTime,
  formatMoney,
  PAYMENT_TERMS_LABELS,
  SUPPLIER_STATUS_META,
  type SupplierRow,
} from "../../lib/supplierUtils";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import { DeleteConfirmDialog } from "../../partials/DeleteConfirmDialog";
import { RowActionsMenu } from "../../partials/RowActionsMenu";
import { SupplierDrawer } from "../../partials/SupplierDrawer";
import { SupplierPayableDrawer } from "../../partials/SupplierPayableDrawer";
import { suppliersPermission } from "../../permission";

const EXPORT_FORMATS: ReadonlyArray<{
  format: SupplierExportFormat;
  label: string;
  hint: string;
  icon: typeof FileSpreadsheet;
}> = [
  {
    format: "csv",
    label: "CSV",
    hint: "Excel & Sheets",
    icon: FileSpreadsheet,
  },
  {
    format: "tsv",
    label: "TSV",
    hint: "Tab-separated",
    icon: FileText,
  },
  {
    format: "json",
    label: "JSON",
    hint: "Structured array",
    icon: FileJson,
  },
  {
    format: "ndjson",
    label: "NDJSON",
    hint: "Newline-delimited JSON",
    icon: FileText,
  },
  {
    format: "sql",
    label: "SQL",
    hint: "INSERT statements",
    icon: FileCode2,
  },
];

export default function SuppliersPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? 0;

  const canCreate = suppliersPermission.has("create");
  const canEdit = suppliersPermission.has("edit");
  const canDelete = suppliersPermission.has("delete");
  const canAdjustBalance = suppliersPermission.has("adjust_balance");

  const [statusTab, setStatusTab] = useState("all");
  const [termsFilter, setTermsFilter] = useState("all");
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 250);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [sorting, setSorting] = useState<SortingState>([]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<SupplierRow | null>(
    null,
  );
  const [payableOpen, setPayableOpen] = useState(false);
  const [payableSupplier, setPayableSupplier] = useState<SupplierRow | null>(
    null,
  );

  const [deletingSupplier, setDeletingSupplier] = useState<SupplierRow | null>(
    null,
  );
  const [bulkDeletingRows, setBulkDeletingRows] = useState<SupplierRow[]>([]);
  const [clearBulkRef, setClearBulkRef] = useState<(() => void) | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [exporting, setExporting] = useState(false);

  const sortField: SupplierSortField = (() => {
    const first = sorting[0];
    if (!first) return "id";
    if (
      first.id === "name" ||
      first.id === "payableBalance" ||
      first.id === "totalPurchased" ||
      first.id === "leadTimeDays" ||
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

  const { data: metaRaw, reload: reloadMeta } =
    useSync(() => fetchSuppliersMeta(orgId), [orgId]);

  const {
    data: pagedRaw,
    isLoading: isPageLoading,
    reload: reloadSuppliers,
  } = useSync(
    () =>
      fetchPaginatedSuppliers({
        orgId,
        page,
        pageSize,
        statusTab,
        termsFilter,
        searchQuery: debouncedQuery,
        sortField,
        sortDirection,
      }),
    [
      orgId,
      page,
      pageSize,
      statusTab,
      termsFilter,
      debouncedQuery,
      sortField,
      sortDirection,
    ],
  );

  const meta = metaRaw ?? EMPTY_SUPPLIER_META;
  const paged = pagedRaw ?? EMPTY_PAGINATED_SUPPLIERS;
  const currency = workspace?.org.currency ?? "USD";

  useEffect(() => {
    if (pagedRaw && page > pagedRaw.pages) {
      setPage(Math.max(1, pagedRaw.pages));
    }
  }, [pagedRaw, page]);

  const openCreate = () => {
    Drawer.open(
      "suppliers:create",
      {},
      { onSuccess: () => reloadAll() },
    );
  };

  const openEdit = (row: SupplierRow) => {
    Drawer.open(
      canEdit ? "suppliers:edit" : "suppliers:view",
      { supplier: row, readOnly: !canEdit },
      {
        title: canEdit ? `Edit ${row.name}` : row.name,
        onSuccess: () => reloadAll(),
      },
    );
  };

  const openPayable = (row: SupplierRow) => {
    Drawer.open(
      "suppliers:payable",
      { supplier: row, branchId },
      {
        title: row.name,
        description: `${row.contactPerson || row.phone || row.code || "Vendor"} · Purchase bills & payable settlement`,
        onSuccess: () => reloadAll(),
      },
    );
  };

  const reloadAll = () => {
    void reloadMeta();
    void reloadSuppliers();
  };

  const handleExport = async (format: SupplierExportFormat) => {
    if (!workspace) return;
    setExporting(true);
    try {
      await exportSuppliers({
        orgId,
        orgName: workspace.org.name,
        format,
        statusTab,
        termsFilter,
        searchQuery: debouncedQuery,
      });
      toast.add({
        title: `Exported suppliers as ${format.toUpperCase()}.`,
        type: "success",
      });
    } catch (err) {
      toast.add({
        title:
          err instanceof Error ? err.message : "Failed to export suppliers.",
        type: "error",
      });
    } finally {
      setExporting(false);
    }
  };

  const handleBulkStatus = async (
    rows: SupplierRow[],
    status: "active" | "inactive",
    clearSelection: () => void,
  ) => {
    if (rows.length === 0) return;
    setBulkBusy(true);
    try {
      await SupplierModel.update({
        where: { id: { in: rows.map((r) => r.id) } },
        data: { status },
      });
      toast.add({
        title: `Updated ${rows.length} supplier${rows.length === 1 ? "" : "s"} to ${status}.`,
        type: "success",
      });
      clearSelection();
      reloadAll();
    } catch (err) {
      toast.add({
        title:
          err instanceof Error ? err.message : "Failed to update suppliers.",
        type: "error",
      });
    } finally {
      setBulkBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (deletingSupplier) {
      setDeleting(true);
      try {
        await SupplierModel.delete({ where: { id: deletingSupplier.id } });
        toast.add({
          title: `Removed ${deletingSupplier.name}.`,
          type: "success",
        });
        setDeletingSupplier(null);
        reloadAll();
      } catch (err) {
        toast.add({
          title:
            err instanceof Error ? err.message : "Failed to delete supplier.",
          type: "error",
        });
      } finally {
        setDeleting(false);
      }
      return;
    }

    if (bulkDeletingRows.length > 0) {
      const ids = bulkDeletingRows.map((r) => r.id);
      setDeleting(true);
      try {
        await SupplierModel.delete({ where: { id: { in: ids } } });
        toast.add({
          title: `Deleted ${ids.length} suppliers.`,
          type: "success",
        });
        clearBulkRef?.();
        setBulkDeletingRows([]);
        setClearBulkRef(null);
        reloadAll();
      } catch (err) {
        toast.add({
          title:
            err instanceof Error ? err.message : "Failed to delete suppliers.",
          type: "error",
        });
      } finally {
        setDeleting(false);
      }
    }
  };

  const columns = useMemo<ColumnDef<SupplierRow>[]>(() => {
    const cols: ColumnDef<SupplierRow>[] = [
      {
        accessorKey: "name",
        meta: {
          label: "Supplier",
          skeleton: () => (
            <div className="flex flex-col gap-1.5">
              <Skeleton className="h-3.5 w-36" />
              <Skeleton className="h-3 w-24" />
            </div>
          ),
        },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Supplier" />
        ),
        cell: ({ row }) => {
          const s = row.original;
          const initials = s.name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((p) => p[0] ?? "")
            .join("")
            .toUpperCase() || "S";
          return (
            <div className="flex items-center gap-2.5">
              <Avatar className="size-9 shrink-0 border">
                {s.logo && (
                  <AvatarImage
                    src={s.logo}
                    alt={s.name}
                    className="object-cover"
                  />
                )}
                <AvatarFallback className="text-xs font-semibold">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="flex min-w-0 flex-col">
                <div className="flex items-center gap-2">
                  <span className="truncate font-medium">{s.name}</span>
                  {s.code && (
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {s.code}
                    </span>
                  )}
                </div>
                <span className="truncate text-xs text-muted-foreground">
                  {s.contactPerson || s.city || "Direct Vendor"}
                </span>
              </div>
            </div>
          );
        },
      },
      {
        id: "contact",
        enableSorting: false,
        meta: {
          label: "Contact",
          skeleton: () => <Skeleton className="h-4 w-28" />,
        },
        header: "Contact",
        cell: ({ row }) => {
          const s = row.original;
          return (
            <div className="flex flex-col text-xs">
              <span className="font-mono font-medium text-foreground">
                {s.phone || "—"}
              </span>
              {s.email && (
                <span className="truncate text-muted-foreground">
                  {s.email}
                </span>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "paymentTerms",
        enableSorting: false,
        meta: {
          label: "Terms",
          skeleton: () => <Skeleton className="h-5 w-24 rounded-full" />,
        },
        header: "Terms",
        cell: ({ row }) => (
          <Badge variant="outline" className="font-normal">
            {PAYMENT_TERMS_LABELS[row.original.paymentTerms]}
          </Badge>
        ),
      },
      {
        accessorKey: "leadTimeDays",
        meta: {
          label: "Lead Time",
          skeleton: () => <Skeleton className="h-4 w-16" />,
        },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Lead Time" />
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.leadTimeDays}d
          </span>
        ),
      },
      {
        accessorKey: "payableBalance",
        meta: {
          label: "Payable Due",
          skeleton: () => <Skeleton className="h-4 w-20" />,
        },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Payable Due" />
        ),
        cell: ({ row }) => {
          const bal = row.original.payableBalance;
          if (bal > 0) {
            return (
              <span className="font-mono text-xs font-medium text-amber-600 dark:text-amber-400">
                Pay {formatMoney(bal, currency)}
              </span>
            );
          }
          if (bal < 0) {
            return (
              <span className="font-mono text-xs font-medium text-emerald-600 dark:text-emerald-400">
                Adv {formatMoney(Math.abs(bal), currency)}
              </span>
            );
          }
          return (
            <span className="font-mono text-xs text-muted-foreground">
              {formatMoney(0, currency)}
            </span>
          );
        },
      },
      {
        accessorKey: "totalPurchased",
        meta: {
          label: "Total Purchased",
          skeleton: () => <Skeleton className="h-4 w-20" />,
        },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Total Purchased" />
        ),
        cell: ({ row }) => (
          <div className="flex flex-col text-xs">
            <span className="font-mono font-medium">
              {formatMoney(row.original.totalPurchased, currency)}
            </span>
            {row.original.lastPurchaseAt && (
              <span className="text-[11px] text-muted-foreground">
                Last: {formatDateTime(row.original.lastPurchaseAt)}
              </span>
            )}
          </div>
        ),
      },
      {
        accessorKey: "status",
        meta: {
          label: "Status",
          skeleton: () => <Skeleton className="h-5 w-16 rounded-full" />,
        },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Status" />
        ),
        cell: ({ row }) => {
          const cfg = SUPPLIER_STATUS_META[row.original.status];
          return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
        },
      },
    ];

    if (canEdit || canAdjustBalance || canDelete) {
      cols.push({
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
            label={row.original.name}
            phone={row.original.phone}
            whatsappUrl={
              row.original.phone
                ? buildWhatsAppSupplierUrl({
                    phone: row.original.phone,
                    supplierName: row.original.name,
                    payableAmount: row.original.payableBalance,
                    orgName: workspace?.org.name ?? "Store",
                    currency,
                  })
                : null
            }
            onAdjustBalance={
              canAdjustBalance ? () => openPayable(row.original) : undefined
            }
            onEdit={canEdit ? () => openEdit(row.original) : undefined}
            onDelete={
              canDelete ? () => setDeletingSupplier(row.original) : undefined
            }
          />
        ),
      });
    }

    return cols;
  }, [currency, canEdit, canAdjustBalance, canDelete, workspace?.org.name]);

  if (!workspace) return null;
  const { org } = workspace;

  const hasActiveFilters =
    statusTab !== "all" || termsFilter !== "all" || query.trim().length > 0;

  return (
    <div className="flex flex-col gap-6">
      <SectionPageHeader
        title="All Suppliers"
        description={
          <>
            Manage vendor directory, payment terms, and payable settlements for{" "}
            {org.name}.
          </>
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
                    aria-label="Export suppliers"
                    title="Export suppliers"
                    disabled={exporting || paged.total === 0}
                  />
                }
              >
                {exporting ? (
                  <Loader2 data-icon="inline-start" className="animate-spin" />
                ) : (
                  <Download data-icon="inline-start" />
                )}
                <span className="hidden sm:inline">Export</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Export suppliers as</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {EXPORT_FORMATS.map(({ format, label, hint, icon: Icon }) => (
                    <DropdownMenuItem
                      key={format}
                      onClick={() => void handleExport(format)}
                    >
                      <Icon />
                      <div className="flex flex-col">
                        <span className="font-medium">{label}</span>
                        <span className="text-xs text-muted-foreground">
                          {hint}
                        </span>
                      </div>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>

            {canCreate && (
              <Button
                type="button"
                size="sm"
                responsiveIcon
                aria-label="Add Supplier"
                title="Add Supplier"
                onClick={openCreate}
              >
                <Plus data-icon="inline-start" />
                <span className="hidden sm:inline">Add Supplier</span>
              </Button>
            )}
          </>
        }
      />

      <DataTable
        columns={columns}
        data={paged.suppliers}
        getRowId={(r) => String(r.id)}
        isLoading={isPageLoading}
        enableRowSelection={canEdit || canDelete}
        enableColumnVisibility
        initialColumnVisibility={{
          leadTimeDays: false,
        }}
        sorting={sorting}
        onSortingChange={(next) => {
          setSorting(next);
          setPage(1);
        }}
        pagination={{
          page,
          pageSize,
          totalItems: paged.total,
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
                  All ({meta.totalSuppliers})
                </TabsTrigger>
                <TabsTrigger value="payable_due" className="px-3">
                  Payable Due ({meta.withPayableCount})
                </TabsTrigger>
                <TabsTrigger value="active" className="px-3">
                  Active
                </TabsTrigger>
                <TabsTrigger value="inactive" className="px-3">
                  Inactive
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-60">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search supplier, contact, code..."
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                  className="h-8 bg-card pl-8 text-sm"
                />
              </div>

              <Select
                value={termsFilter}
                onValueChange={(v) => {
                  setTermsFilter(v ?? "all");
                  setPage(1);
                }}
              >
                <SelectTrigger size="sm" className="w-40 bg-card">
                  <SelectValue>
                    {termsFilter === "all"
                      ? "All Terms"
                      : (PAYMENT_TERMS_LABELS[
                          termsFilter as keyof typeof PAYMENT_TERMS_LABELS
                        ] ?? "All Terms")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Terms</SelectItem>
                  {Object.entries(PAYMENT_TERMS_LABELS).map(([k, lbl]) => (
                    <SelectItem key={k} value={k}>
                      {lbl}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        }
        renderBulkActions={(selectedRows, clearSelection) => (
          <>
            {canEdit && (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={bulkBusy}
                  onClick={() =>
                    void handleBulkStatus(selectedRows, "active", clearSelection)
                  }
                >
                  <CheckCircle2 data-icon="inline-start" />
                  Set Active
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={bulkBusy}
                  onClick={() =>
                    void handleBulkStatus(
                      selectedRows,
                      "inactive",
                      clearSelection,
                    )
                  }
                >
                  Set Inactive
                </Button>
              </>
            )}
            {canDelete && (
              <Button
                type="button"
                size="sm"
                variant="destructive"
                disabled={bulkBusy}
                onClick={() => {
                  setBulkDeletingRows(selectedRows);
                  setClearBulkRef(() => clearSelection);
                }}
              >
                <Trash2 data-icon="inline-start" />
                Delete ({selectedRows.length})
              </Button>
            )}
          </>
        )}
        emptyState={
          <Empty className="border bg-card py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Truck />
              </EmptyMedia>
              <EmptyTitle>
                {hasActiveFilters
                  ? "No matching suppliers"
                  : "No suppliers added yet"}
              </EmptyTitle>
              <EmptyDescription>
                {hasActiveFilters
                  ? "Try clearing your search or changing terms/status filters."
                  : "Add vendors to track lead times, payment terms, purchase bills, and payables."}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              {hasActiveFilters ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setStatusTab("all");
                    setTermsFilter("all");
                    setQuery("");
                    setPage(1);
                  }}
                >
                  Reset filters
                </Button>
              ) : (
                canCreate && (
                  <Button type="button" size="sm" onClick={openCreate}>
                    <Plus data-icon="inline-start" />
                    Add Supplier
                  </Button>
                )
              )}
            </EmptyContent>
          </Empty>
        }
      />

      <DeleteConfirmDialog
        open={Boolean(deletingSupplier) || bulkDeletingRows.length > 0}
        title={
          deletingSupplier
            ? `Delete ${deletingSupplier.name}?`
            : `Delete ${bulkDeletingRows.length} selected suppliers?`
        }
        description="This will permanently remove the selected supplier profile(s) and their ledger history."
        busy={deleting}
        onOpenChange={(open) => {
          if (!open) {
            setDeletingSupplier(null);
            setBulkDeletingRows([]);
            setClearBulkRef(null);
          }
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
