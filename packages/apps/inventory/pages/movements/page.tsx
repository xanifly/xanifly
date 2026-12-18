import { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  Download,
  FileCode2,
  FileJson,
  FileSpreadsheet,
  History,
  Loader2,
  Search,
} from "lucide-react";
import { useSync } from "xansync";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  DataTable,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  toast,
  type ColumnDef,
} from "xanos/ui";
import type { InventoryMovementType } from "../../db";
import {
  EMPTY_INVENTORY_META,
  EMPTY_PAGINATED_MOVEMENTS,
  exportMovements,
  fetchInventoryMeta,
  fetchPaginatedMovements,
  type InventoryExportFormat,
} from "../../lib/inventoryData";
import {
  formatDateTime,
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

export default function InventoryMovementsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const [branchFilter, setBranchFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 250);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [exporting, setExporting] = useState(false);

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
        searchQuery: debouncedQuery,
        allVariants: meta.variants,
      }),
    [orgId, page, pageSize, branchFilter, typeFilter, debouncedQuery, meta.variants],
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
        accessorKey: "createdAt",
        meta: {
          label: "Date",
          skeleton: () => <Skeleton className="h-4 w-28" />,
        },
        header: "Date",
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-xs text-muted-foreground">
            {formatDateTime(row.original.createdAt)}
          </span>
        ),
      },
      {
        id: "item",
        meta: {
          label: "Item",
          skeleton: () => (
            <div className="flex flex-col gap-1">
              <Skeleton className="h-3.5 w-36" />
              <Skeleton className="h-3 w-20" />
            </div>
          ),
        },
        header: "Product / Variant",
        cell: ({ row }) => {
          const v = variantMap.get(row.original.variantId);
          return (
            <div className="flex min-w-0 flex-col">
              <span className="max-w-[240px] truncate text-sm font-medium">
                {v?.productName ?? `Product #${row.original.productId}`}
              </span>
              <span className="max-w-[240px] truncate text-xs text-muted-foreground">
                {v
                  ? v.hasVariants
                    ? v.variantTitle
                    : "Single product"
                  : `Variant #${row.original.variantId}`}
                {v?.sku ? ` · ${v.sku}` : ""}
              </span>
            </div>
          );
        },
      },
      {
        id: "branch",
        meta: {
          label: "Branch",
          skeleton: () => <Skeleton className="h-4 w-20" />,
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
        accessorKey: "type",
        meta: {
          label: "Type",
          skeleton: () => <Skeleton className="h-5 w-20 rounded-full" />,
        },
        header: "Type",
        cell: ({ row }) => {
          const metaBadge = MOVEMENT_TYPE_META[row.original.type];
          return <Badge variant={metaBadge.variant}>{metaBadge.label}</Badge>;
        },
      },
      {
        accessorKey: "quantityChange",
        meta: {
          label: "Change",
          skeleton: () => <Skeleton className="h-4 w-20" />,
        },
        header: "Change",
        cell: ({ row }) => {
          const m = row.original;
          const v = variantMap.get(m.variantId);
          const dec = v?.allowDecimal ?? false;
          const unit = v?.unitShortName ?? "pcs";
          const positive = m.quantityChange > 0;
          const negative = m.quantityChange < 0;
          return (
            <div className="flex flex-col font-mono text-xs">
              <span
                className={
                  positive
                    ? "font-semibold text-emerald-600 dark:text-emerald-400"
                    : negative
                      ? "font-semibold text-destructive"
                      : "text-muted-foreground"
                }
              >
                {positive ? "+" : ""}
                {formatQty(m.quantityChange, dec)} {unit}
              </span>
              <span className="text-[11px] text-muted-foreground">
                {formatQty(m.quantityBefore, dec)} →{" "}
                {formatQty(m.quantityAfter, dec)}
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: "reason",
        meta: {
          label: "Note",
          skeleton: () => <Skeleton className="h-4 w-28" />,
        },
        header: "Note / User",
        cell: ({ row }) => {
          const m = row.original;
          const actor = m.createdById ? userMap.get(m.createdById)?.name : null;
          return (
            <div className="flex max-w-[220px] flex-col text-xs">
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
    ],
    [variantMap, branchMap, userMap],
  );

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h1 className="text-lg font-semibold tracking-tight">
            Stock Movements
          </h1>
          <p className="text-sm text-muted-foreground">
            Complete audit history of stock additions, deductions, and branch
            transfers.
          </p>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={exporting || paged.total === 0}
              />
            }
          >
            {exporting ? (
              <Loader2 data-icon="inline-start" className="animate-spin" />
            ) : (
              <Download data-icon="inline-start" />
            )}
            Export
            <ChevronDown data-icon="inline-end" />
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
      </div>

      <DataTable
        columns={columns}
        data={paged.movements}
        getRowId={(r) => String(r.id)}
        isLoading={isLoading}
        enableColumnVisibility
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
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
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
              <SelectTrigger size="sm" className="w-40 bg-card">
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
              <SelectTrigger size="sm" className="w-40 bg-card">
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
        }
        emptyState={
          <Empty className="border bg-card py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <History />
              </EmptyMedia>
              <EmptyTitle>No stock movements yet</EmptyTitle>
              <EmptyDescription>
                Every stock adjustment, addition, or branch transfer will appear
                here automatically.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        }
      />
    </div>
  );
}
