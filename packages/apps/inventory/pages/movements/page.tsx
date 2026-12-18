import { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  Download,
  FileCode2,
  FileJson,
  FileSpreadsheet,
  History,
  Loader2,
  Package,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { useSync } from "xansync";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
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
import type { InventoryMovementType } from "../../db";
import {
  EMPTY_INVENTORY_META,
  EMPTY_PAGINATED_MOVEMENTS,
  exportMovements,
  fetchInventoryMeta,
  fetchPaginatedMovements,
  type InventoryExportFormat,
  type MovementDirectionTab,
  type MovementSortField,
} from "../../lib/inventoryData";
import {
  formatDateTime,
  formatMoney,
  formatQty,
  MOVEMENT_TYPE_META,
  type InventoryMovementRow,
} from "../../lib/inventoryUtils";
import { useDebouncedValue } from "../../lib/useDebouncedValue";

const EXPORT_FORMATS: {
  format: InventoryExportFormat;
  label: string;
  hint: string;
  icon: typeof FileSpreadsheet;
}[] = [
  { format: "csv", label: "CSV", hint: "Excel & Sheets", icon: FileSpreadsheet },
  { format: "tsv", label: "TSV", hint: "Tab-separated", icon: FileSpreadsheet },
  { format: "json", label: "JSON", hint: "Structured array", icon: FileJson },
  { format: "ndjson", label: "NDJSON", hint: "Line-delimited", icon: FileJson },
  { format: "sql", label: "SQL", hint: "INSERT statements", icon: FileCode2 },
];

const REFERENCE_LABELS: Record<string, string> = {
  transfer: "Transfer",
  order: "Order",
  pos: "POS Sale",
  opening: "Opening",
};

export default function InventoryMovementsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const currency = workspace?.org.currency ?? "USD";

  const [directionTab, setDirectionTab] = useState<MovementDirectionTab>("all");
  const [branchFilter, setBranchFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 250);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [sorting, setSorting] = useState<SortingState>([
    { id: "createdAt", desc: true },
  ]);
  const [exporting, setExporting] = useState(false);

  const sortField: MovementSortField = (() => {
    const first = sorting[0];
    if (!first) return "id";
    if (
      first.id === "createdAt" ||
      first.id === "quantityChange" ||
      first.id === "type"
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

  const { data: metaRaw } = useSync(() => fetchInventoryMeta(orgId), [orgId]);
  const meta = metaRaw ?? EMPTY_INVENTORY_META;

  const { data: pagedRaw, isLoading } = useSync(
    () =>
      fetchPaginatedMovements({
        orgId,
        page,
        pageSize,
        branchFilter,
        typeFilter,
        directionTab,
        searchQuery: debouncedQuery,
        allVariants: meta.variants,
        sortField,
        sortDirection,
      }),
    [
      orgId,
      page,
      pageSize,
      branchFilter,
      typeFilter,
      directionTab,
      debouncedQuery,
      meta.variants,
      sortField,
      sortDirection,
    ],
  );

  const paged = pagedRaw ?? EMPTY_PAGINATED_MOVEMENTS;

  useEffect(() => {
    if (pagedRaw && page > pagedRaw.pages) {
      setPage(Math.max(1, pagedRaw.pages));
    }
  }, [pagedRaw, page]);

  const variantMap = useMemo(
    () => new Map(meta.variants.map((v) => [v.variantId, v])),
    [meta.variants],
  );
  const branchMap = useMemo(
    () => new Map(meta.branches.map((b) => [b.id, b])),
    [meta.branches],
  );
  const userMap = useMemo(
    () => new Map(meta.users.map((u) => [u.id, u])),
    [meta.users],
  );

  const hasActiveFilters =
    directionTab !== "all" ||
    branchFilter !== "all" ||
    typeFilter !== "all" ||
    query.trim().length > 0;

  const handleExport = async (format: InventoryExportFormat) => {
    if (!workspace) return;
    setExporting(true);
    try {
      await exportMovements({
        orgId,
        orgName: workspace.org.name,
        format,
        branchFilter,
        typeFilter,
        directionTab,
        searchQuery: debouncedQuery,
        allVariants: meta.variants,
      });
      toast.add({
        title: `Exported stock movements as ${format.toUpperCase()}.`,
        type: "success",
      });
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Export failed.",
        type: "error",
      });
    } finally {
      setExporting(false);
    }
  };

  const columns = useMemo<ColumnDef<InventoryMovementRow>[]>(
    () => [
      {
        id: "item",
        enableSorting: false,
        meta: {
          label: "Item",
          skeleton: () => (
            <div className="flex items-center gap-3">
              <Skeleton className="size-9 shrink-0 rounded-lg" />
              <div className="flex flex-col gap-1.5">
                <Skeleton className="h-3.5 w-36" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
          ),
        },
        header: "Product / Variant",
        cell: ({ row }) => {
          const v = variantMap.get(row.original.variantId);
          const thumb = v?.variantImage ?? v?.thumbnail ?? null;
          return (
            <div className="flex items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted/50">
                {thumb ? (
                  <img
                    src={thumb}
                    alt={v?.productName ?? "Product"}
                    className="size-full object-cover"
                  />
                ) : (
                  <Package className="size-4 text-muted-foreground" />
                )}
              </div>
              <div className="flex min-w-0 flex-col">
                <span className="max-w-[230px] truncate text-sm font-medium">
                  {v?.productName ?? `Product #${row.original.productId}`}
                </span>
                <span className="max-w-[230px] truncate text-xs text-muted-foreground">
                  {v
                    ? v.hasVariants
                      ? v.variantTitle
                      : "Single product"
                    : `Variant #${row.original.variantId}`}
                  {v?.sku ? ` · ${v.sku}` : ""}
                </span>
              </div>
            </div>
          );
        },
      },
      {
        id: "branch",
        enableSorting: false,
        meta: {
          label: "Branch",
          skeleton: () => <Skeleton className="h-4 w-24" />,
        },
        header: "Branch",
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">
            {branchMap.get(row.original.branchId)?.name ??
              `Branch #${row.original.branchId}`}
          </span>
        ),
      },
      {
        accessorKey: "type",
        meta: {
          label: "Movement",
          skeleton: () => <Skeleton className="h-5 w-20 rounded-full" />,
        },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Movement" />
        ),
        cell: ({ row }) => {
          const m = row.original;
          const metaBadge = MOVEMENT_TYPE_META[m.type];
          const refLabel = REFERENCE_LABELS[m.referenceType];
          return (
            <div className="flex flex-col items-start gap-0.5">
              <Badge variant={metaBadge.variant}>{metaBadge.label}</Badge>
              {refLabel && (
                <span className="text-[11px] text-muted-foreground">
                  via {refLabel}
                </span>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "quantityChange",
        meta: {
          label: "Qty Change",
          skeleton: () => <Skeleton className="h-4 w-16" />,
        },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Qty Change" />
        ),
        cell: ({ row }) => {
          const m = row.original;
          const v = variantMap.get(m.variantId);
          const dec = v?.allowDecimal ?? false;
          const unit = v?.unitShortName ?? "pcs";
          const positive = m.quantityChange > 0;
          const negative = m.quantityChange < 0;
          return (
            <span
              className={
                positive
                  ? "font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400"
                  : negative
                    ? "font-mono text-xs font-semibold text-destructive"
                    : "font-mono text-xs text-muted-foreground"
              }
            >
              {positive ? "+" : ""}
              {formatQty(m.quantityChange, dec)} {unit}
            </span>
          );
        },
      },
      {
        id: "balance",
        enableSorting: false,
        meta: {
          label: "Stock Balance",
          skeleton: () => <Skeleton className="h-4 w-24" />,
        },
        header: "Stock Balance",
        cell: ({ row }) => {
          const m = row.original;
          const v = variantMap.get(m.variantId);
          const dec = v?.allowDecimal ?? false;
          const unit = v?.unitShortName ?? "pcs";
          return (
            <div className="flex items-center gap-1.5 font-mono text-xs whitespace-nowrap">
              <span className="text-muted-foreground">
                {formatQty(m.quantityBefore, dec)}
              </span>
              <span className="text-muted-foreground/60">→</span>
              <span className="font-medium text-foreground">
                {formatQty(m.quantityAfter, dec)} {unit}
              </span>
            </div>
          );
        },
      },
      {
        id: "value",
        enableSorting: false,
        meta: {
          label: "Value",
          headerClassName: "text-right",
          cellClassName: "text-right",
          skeleton: () => <Skeleton className="ml-auto h-4 w-20" />,
        },
        header: "Cost Value",
        cell: ({ row }) => {
          const m = row.original;
          const v = variantMap.get(m.variantId);
          const unitCost = m.unitCost ?? v?.costPrice ?? 0;
          const totalVal = Math.abs(m.quantityChange) * unitCost;
          return (
            <div className="flex flex-col items-end font-mono text-xs">
              <span className="font-medium text-foreground">
                {unitCost > 0 ? formatMoney(totalVal, currency) : "—"}
              </span>
              {unitCost > 0 && (
                <span className="text-[11px] text-muted-foreground">
                  @ {formatMoney(unitCost, currency)}
                </span>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "reason",
        enableSorting: false,
        meta: {
          label: "Note / User",
          skeleton: () => <Skeleton className="h-4 w-28" />,
        },
        header: "Note / User",
        cell: ({ row }) => {
          const m = row.original;
          const actor = m.createdById ? userMap.get(m.createdById)?.name : null;
          return (
            <div className="flex max-w-[200px] flex-col text-xs">
              <span className="truncate text-foreground">
                {m.reason || "—"}
              </span>
              {actor && (
                <span className="truncate text-[11px] text-muted-foreground">
                  by {actor}
                </span>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "createdAt",
        meta: {
          label: "Date",
          headerClassName: "text-right",
          cellClassName: "text-right",
          skeleton: () => <Skeleton className="ml-auto h-4 w-24" />,
        },
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title="Date"
            className="ml-auto"
          />
        ),
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-xs text-muted-foreground">
            {formatDateTime(row.original.createdAt)}
          </span>
        ),
      },
    ],
    [variantMap, branchMap, userMap, currency],
  );

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-6">
      <SectionPageHeader
        title="Stock Movements"
        description="Complete audit history of stock additions, deductions, and branch transfers."
        actions={
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  responsiveIcon
                  aria-label="Export movements"
                  title="Export movements"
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
              <ChevronDown data-icon="inline-end" className="hidden sm:block" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Export movements as</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {EXPORT_FORMATS.map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <DropdownMenuItem
                      key={opt.format}
                      onClick={() => void handleExport(opt.format)}
                    >
                      <Icon className="size-3.5 text-muted-foreground" />
                      <span className="font-medium">{opt.label}</span>
                      <span className="ml-auto text-[11px] whitespace-nowrap text-muted-foreground">
                        {opt.hint}
                      </span>
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />

      <DataTable
        columns={columns}
        data={paged.movements}
        getRowId={(r) => String(r.id)}
        isLoading={isLoading}
        enableColumnVisibility
        sorting={sorting}
        onSortingChange={(next) => {
          setSorting(next);
          setPage(1);
        }}
        pagination={{
          page: paged.page,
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
              value={directionTab}
              onValueChange={(v) => {
                setDirectionTab(v as MovementDirectionTab);
                setTypeFilter("all");
                setPage(1);
              }}
            >
              <TabsList variant="line">
                <TabsTrigger value="all" className="px-3">
                  All
                </TabsTrigger>
                <TabsTrigger value="in" className="px-3">
                  Stock In
                </TabsTrigger>
                <TabsTrigger value="out" className="px-3">
                  Out &amp; Sales
                </TabsTrigger>
                <TabsTrigger value="loss" className="px-3">
                  Loss / Damage
                </TabsTrigger>
                <TabsTrigger value="adjustment" className="px-3">
                  Adjustments
                </TabsTrigger>
                <TabsTrigger value="transfers" className="px-3">
                  Transfers
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-52">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search product, SKU, barcode..."
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                  className="h-8 bg-card pl-8 text-sm"
                />
              </div>

              <Select
                value={branchFilter}
                onValueChange={(v) => {
                  setBranchFilter(v ?? "all");
                  setPage(1);
                }}
              >
                <SelectTrigger size="sm" className="w-36 bg-card">
                  <SelectValue>
                    {branchFilter === "all"
                      ? "All Branches"
                      : (meta.branches.find((b) => String(b.id) === branchFilter)
                          ?.name ?? "Branch")}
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
                      ? "All Types"
                      : (MOVEMENT_TYPE_META[typeFilter as InventoryMovementType]
                          ?.label ?? typeFilter)}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  {Object.entries(MOVEMENT_TYPE_META).map(([key, info]) => (
                    <SelectItem key={key} value={key}>
                      {info.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        }
        emptyState={
          <Empty className="border bg-card py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <History />
              </EmptyMedia>
              <EmptyTitle>
                {hasActiveFilters
                  ? "No matching movements"
                  : "No stock movements yet"}
              </EmptyTitle>
              <EmptyDescription>
                {hasActiveFilters
                  ? "Try clearing your search or changing tab, branch, or movement type filters."
                  : "Every stock adjustment, addition, or branch transfer will appear here automatically."}
              </EmptyDescription>
            </EmptyHeader>
            {hasActiveFilters && (
              <EmptyContent>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setDirectionTab("all");
                    setBranchFilter("all");
                    setTypeFilter("all");
                    setQuery("");
                    setPage(1);
                  }}
                >
                  <SlidersHorizontal data-icon="inline-start" />
                  Reset filters
                </Button>
              </EmptyContent>
            )}
          </Empty>
        }
      />
    </div>
  );
}
