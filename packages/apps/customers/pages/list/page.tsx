import { useEffect, useMemo, useState } from "react";
import {
  Ban,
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
  Users,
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
import { CustomerModel } from "../../db";
import {
  EMPTY_CUSTOMER_META,
  EMPTY_PAGINATED_CUSTOMERS,
  exportCustomers,
  fetchCustomersMeta,
  fetchPaginatedCustomers,
  type CustomerExportFormat,
  type CustomerSortField,
} from "../../lib/customerData";
import {
  buildWhatsAppDueUrl,
  computeCreditStatus,
  CUSTOMER_STATUS_META,
  CUSTOMER_TYPE_META,
  formatDateTime,
  formatMoney,
  type CustomerRow,
} from "../../lib/customerUtils";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import { CustomerBalanceDrawer } from "../../partials/CustomerBalanceDrawer";
import { CustomerDrawer } from "../../partials/CustomerDrawer";
import { DeleteConfirmDialog } from "../../partials/DeleteConfirmDialog";
import { RowActionsMenu } from "../../partials/RowActionsMenu";
import { customersPermission } from "../../permission";

const EXPORT_FORMATS: ReadonlyArray<{
  format: CustomerExportFormat;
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

export default function CustomersPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? 0;

  const canCreate = customersPermission.has("create");
  const canEdit = customersPermission.has("edit");
  const canDelete = customersPermission.has("delete");
  const canAdjustBalance = customersPermission.has("adjust_balance");

  const [statusTab, setStatusTab] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 250);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [sorting, setSorting] = useState<SortingState>([]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerRow | null>(
    null,
  );
  const [balanceOpen, setBalanceOpen] = useState(false);
  const [balanceCustomer, setBalanceCustomer] = useState<CustomerRow | null>(
    null,
  );

  const [deletingCustomer, setDeletingCustomer] = useState<CustomerRow | null>(
    null,
  );
  const [bulkDeletingRows, setBulkDeletingRows] = useState<CustomerRow[]>([]);
  const [clearBulkRef, setClearBulkRef] = useState<(() => void) | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [exporting, setExporting] = useState(false);

  const sortField: CustomerSortField = (() => {
    const first = sorting[0];
    if (!first) return "id";
    if (
      first.id === "name" ||
      first.id === "dueBalance" ||
      first.id === "totalSpent" ||
      first.id === "loyaltyPoints" ||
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
    useSync(() => fetchCustomersMeta(orgId), [orgId]);

  const {
    data: pagedRaw,
    isLoading: isPageLoading,
    reload: reloadCustomers,
  } = useSync(
    () =>
      fetchPaginatedCustomers({
        orgId,
        page,
        pageSize,
        statusTab,
        typeFilter,
        searchQuery: debouncedQuery,
        sortField,
        sortDirection,
      }),
    [
      orgId,
      page,
      pageSize,
      statusTab,
      typeFilter,
      debouncedQuery,
      sortField,
      sortDirection,
    ],
  );

  const meta = metaRaw ?? EMPTY_CUSTOMER_META;
  const paged = pagedRaw ?? EMPTY_PAGINATED_CUSTOMERS;
  const currency = workspace?.org.currency ?? "USD";

  useEffect(() => {
    if (pagedRaw && page > pagedRaw.pages) {
      setPage(Math.max(1, pagedRaw.pages));
    }
  }, [pagedRaw, page]);

  const openCreate = () => {
    Drawer.open(
      "customers:create",
      { defaultBranchId: branchId },
      {
        onSuccess: () => reloadAll(),
      },
    );
  };

  const openEdit = (row: CustomerRow) => {
    Drawer.open(
      canEdit ? "customers:edit" : "customers:view",
      {
        customer: row,
        defaultBranchId: branchId,
        readOnly: !canEdit,
      },
      {
        onSuccess: () => reloadAll(),
      },
    );
  };

  const openBalance = (row: CustomerRow) => {
    Drawer.open(
      "customers:balance",
      { customer: row, branchId },
      {
        title: row.name,
        description: `${row.phone || row.email || row.code || "Customer"} · Due, store credit & loyalty ledger`,
        onSuccess: () => reloadAll(),
      },
    );
  };

  const reloadAll = () => {
    void reloadMeta();
    void reloadCustomers();
  };

  useEffect(() => {
    const onDataChanged = () => {
      reloadAll();
    };
    window.addEventListener("xanifly:data-changed", onDataChanged);
    return () => {
      window.removeEventListener("xanifly:data-changed", onDataChanged);
    };
  }, [reloadMeta, reloadCustomers]);

  const handleExport = async (format: CustomerExportFormat) => {
    if (!workspace) return;
    setExporting(true);
    try {
      await exportCustomers({
        orgId,
        orgName: workspace.org.name,
        format,
        statusTab,
        typeFilter,
        searchQuery: debouncedQuery,
      });
      toast.add({
        title: `Exported customers as ${format.toUpperCase()}.`,
        type: "success",
      });
    } catch (err) {
      toast.add({
        title:
          err instanceof Error ? err.message : "Failed to export customers.",
        type: "error",
      });
    } finally {
      setExporting(false);
    }
  };

  const handleBulkStatus = async (
    rows: CustomerRow[],
    status: "active" | "blocked" | "inactive",
    clearSelection: () => void,
  ) => {
    if (rows.length === 0) return;
    setBulkBusy(true);
    try {
      await CustomerModel.update({
        where: { id: { in: rows.map((r) => r.id) } },
        data: { status },
      });
      toast.add({
        title: `Updated ${rows.length} customer${rows.length === 1 ? "" : "s"} to ${status}.`,
        type: "success",
      });
      clearSelection();
      reloadAll();
    } catch (err) {
      toast.add({
        title:
          err instanceof Error ? err.message : "Failed to update customers.",
        type: "error",
      });
    } finally {
      setBulkBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (deletingCustomer) {
      setDeleting(true);
      try {
        await CustomerModel.delete({ where: { id: deletingCustomer.id } });
        toast.add({
          title: `Removed ${deletingCustomer.name}.`,
          type: "success",
        });
        setDeletingCustomer(null);
        reloadAll();
      } catch (err) {
        toast.add({
          title:
            err instanceof Error ? err.message : "Failed to delete customer.",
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
        await CustomerModel.delete({ where: { id: { in: ids } } });
        toast.add({
          title: `Deleted ${ids.length} customers.`,
          type: "success",
        });
        clearBulkRef?.();
        setBulkDeletingRows([]);
        setClearBulkRef(null);
        reloadAll();
      } catch (err) {
        toast.add({
          title:
            err instanceof Error ? err.message : "Failed to delete customers.",
          type: "error",
        });
      } finally {
        setDeleting(false);
      }
    }
  };

  const columns = useMemo<ColumnDef<CustomerRow>[]>(() => {
    const cols: ColumnDef<CustomerRow>[] = [
      {
        accessorKey: "name",
        meta: {
          label: "Customer",
          skeleton: () => (
            <div className="flex items-center gap-2.5">
              <Skeleton className="size-8 shrink-0 rounded-full" />
              <div className="flex flex-col gap-1.5">
                <Skeleton className="h-3.5 w-36" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
          ),
        },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Customer" />
        ),
        cell: ({ row }) => {
          const c = row.original;
          const initials = (c.name || "?")
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((p) => p[0]?.toUpperCase() ?? "")
            .join("");
          return (
            <div className="flex items-center gap-2.5">
              <Avatar className="size-8 shrink-0 border border-border/60">
                {c.avatar ? (
                  <AvatarImage
                    src={c.avatar}
                    alt={c.name}
                    className="object-cover"
                  />
                ) : null}
                <AvatarFallback className="bg-primary/10 text-[10px] font-semibold text-primary">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="flex min-w-0 flex-col">
                <div className="flex items-center gap-2">
                  <span className="truncate font-medium">{c.name}</span>
                  {c.code && (
                    <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                      {c.code}
                    </span>
                  )}
                </div>
                <span className="truncate text-xs text-muted-foreground">
                  {c.company || c.city || "Walk-in / Direct"}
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
          const c = row.original;
          return (
            <div className="flex flex-col text-xs">
              <span className="font-mono font-medium text-foreground">
                {c.phone || "—"}
              </span>
              {c.email && (
                <span className="truncate text-muted-foreground">
                  {c.email}
                </span>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "customerType",
        enableSorting: false,
        meta: {
          label: "Segment",
          skeleton: () => <Skeleton className="h-5 w-16 rounded-full" />,
        },
        header: "Segment",
        cell: ({ row }) => {
          const cfg = CUSTOMER_TYPE_META[row.original.customerType];
          return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
        },
      },
      {
        accessorKey: "dueBalance",
        meta: {
          label: "Due / Credit",
          skeleton: () => <Skeleton className="h-4 w-20" />,
        },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Due / Credit" />
        ),
        cell: ({ row }) => {
          const due = row.original.dueBalance;
          const creditStatus = computeCreditStatus(
            due,
            row.original.creditLimit,
          );
          if (due > 0) {
            return (
              <div className="flex flex-col gap-0.5">
                <span className="font-mono text-xs font-medium text-destructive">
                  Due {formatMoney(due, currency)}
                </span>
                {creditStatus === "over_limit" && (
                  <Badge variant="destructive" className="w-fit text-[10px]">
                    Over Limit
                  </Badge>
                )}
                {creditStatus === "near_limit" && (
                  <Badge variant="warning" className="w-fit text-[10px]">
                    Near Limit
                  </Badge>
                )}
              </div>
            );
          }
          if (due < 0) {
            return (
              <span className="font-mono text-xs font-medium text-emerald-600 dark:text-emerald-400">
                Credit {formatMoney(Math.abs(due), currency)}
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
        accessorKey: "loyaltyPoints",
        meta: {
          label: "Loyalty",
          skeleton: () => <Skeleton className="h-4 w-14" />,
        },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Loyalty" />
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs">
            {row.original.loyaltyPoints} pts
          </span>
        ),
      },
      {
        accessorKey: "totalSpent",
        meta: {
          label: "Total Spent",
          skeleton: () => <Skeleton className="h-4 w-20" />,
        },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Total Spent" />
        ),
        cell: ({ row }) => (
          <div className="flex flex-col text-xs">
            <span className="font-mono font-medium">
              {formatMoney(row.original.totalSpent, currency)}
            </span>
            <span className="text-[11px] text-muted-foreground">
              {row.original.ordersCount} order
              {row.original.ordersCount === 1 ? "" : "s"}
              {row.original.lastOrderAt
                ? ` · ${formatDateTime(row.original.lastOrderAt)}`
                : ""}
            </span>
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
          const cfg = CUSTOMER_STATUS_META[row.original.status];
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
                ? buildWhatsAppDueUrl({
                    phone: row.original.phone,
                    customerName: row.original.name,
                    dueAmount: row.original.dueBalance,
                    orgName: workspace?.org.name ?? "Store",
                    currency,
                  })
                : null
            }
            onOverview={() =>
              Drawer.open("customers:overview", {
                customerId: row.original.id,
              })
            }
            onAdjustBalance={
              canAdjustBalance ? () => openBalance(row.original) : undefined
            }
            onEdit={canEdit ? () => openEdit(row.original) : undefined}
            onDelete={
              canDelete ? () => setDeletingCustomer(row.original) : undefined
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
    statusTab !== "all" || typeFilter !== "all" || query.trim().length > 0;

  return (
    <div className="flex flex-col gap-6">
      <SectionPageHeader
        title="All Customers"
        description={
          <>
            Manage customer profiles, due balances, store credits, and loyalty
            points for {org.name}.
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
                    aria-label="Export customers"
                    title="Export customers"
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
                  <DropdownMenuLabel>Export customers as</DropdownMenuLabel>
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
                aria-label="Add Customer"
                title="Add Customer"
                onClick={openCreate}
              >
                <Plus data-icon="inline-start" />
                <span className="hidden sm:inline">Add Customer</span>
              </Button>
            )}
          </>
        }
      />

      <DataTable
        columns={columns}
        data={paged.customers}
        getRowId={(r) => String(r.id)}
        isLoading={isPageLoading}
        enableRowSelection={canEdit || canDelete}
        enableColumnVisibility
        initialColumnVisibility={{
          loyaltyPoints: false,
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
                  All ({meta.totalCustomers})
                </TabsTrigger>
                <TabsTrigger value="with_due" className="px-3">
                  With Due ({meta.withDueCount})
                </TabsTrigger>
                <TabsTrigger value="active" className="px-3">
                  Active
                </TabsTrigger>
                <TabsTrigger value="blocked" className="px-3">
                  Blocked
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-60">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search name, phone, code..."
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                  className="h-8 bg-card pl-8 text-sm"
                />
              </div>

              <Select
                value={typeFilter}
                onValueChange={(v) => {
                  setTypeFilter(v ?? "all");
                  setPage(1);
                }}
              >
                <SelectTrigger size="sm" className="w-36 bg-card">
                  <SelectValue>
                    {typeFilter === "all"
                      ? "All Segments"
                      : (CUSTOMER_TYPE_META[
                          typeFilter as keyof typeof CUSTOMER_TYPE_META
                        ]?.label ?? "All Segments")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Segments</SelectItem>
                  <SelectItem value="retail">Retail</SelectItem>
                  <SelectItem value="wholesale">Wholesale</SelectItem>
                  <SelectItem value="vip">VIP</SelectItem>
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
                    void handleBulkStatus(selectedRows, "blocked", clearSelection)
                  }
                >
                  <Ban data-icon="inline-start" />
                  Block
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
                <Users />
              </EmptyMedia>
              <EmptyTitle>
                {hasActiveFilters
                  ? "No matching customers"
                  : "No customers added yet"}
              </EmptyTitle>
              <EmptyDescription>
                {hasActiveFilters
                  ? "Try clearing your search or changing segment/status filters."
                  : "Add retail, wholesale, or VIP customers to track dues, credits, and loyalty."}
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
                    setTypeFilter("all");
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
                    Add Customer
                  </Button>
                )
              )}
            </EmptyContent>
          </Empty>
        }
      />

      <DeleteConfirmDialog
        open={Boolean(deletingCustomer) || bulkDeletingRows.length > 0}
        title={
          deletingCustomer
            ? `Delete ${deletingCustomer.name}?`
            : `Delete ${bulkDeletingRows.length} selected customers?`
        }
        description="This will permanently remove the selected customer profile(s) and their ledger history."
        busy={deleting}
        onOpenChange={(open) => {
          if (!open) {
            setDeletingCustomer(null);
            setBulkDeletingRows([]);
            setClearBulkRef(null);
          }
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
