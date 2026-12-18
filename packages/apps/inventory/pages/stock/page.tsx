import { useEffect, useMemo, useState } from "react";
import {
  Boxes,
  Download,
  Package,
  Plus,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { useSync } from "xansync";
import { Auth } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  DataTable,
  DataTableColumnHeader,
  Empty,
  EmptyContent,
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
  Tabs,
  TabsList,
  TabsTrigger,
  toast,
  type ColumnDef,
} from "xanos/ui";
import {
  buildStockViewRows,
  EMPTY_INVENTORY_META,
  fetchInventoryMeta,
  fetchInventoryStocks,
} from "../../lib/inventoryData";
import {
  formatMoney,
  formatQty,
  type StockHealthStatus,
  type StockViewRow,
} from "../../lib/inventoryUtils";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import { RowActionsMenu } from "../../partials/RowActionsMenu";
import { StockAdjustDrawer } from "../../partials/StockAdjustDrawer";
import { inventoryPermission } from "../../permission";

const HEALTH_BADGE_MAP: Record<
  StockHealthStatus,
  {
    label: string;
    variant: "success" | "warning" | "destructive";
  }
> = {
  in_stock: { label: "In Stock", variant: "success" },
  low_stock: { label: "Low Stock", variant: "warning" },
  out_of_stock: { label: "Out of Stock", variant: "destructive" },
};

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function InventoryPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const activeBranchId = workspace?.branch.id ?? 0;

  const canAdjust = inventoryPermission.has("adjust");

  const [branchFilter, setBranchFilter] = useState<string>(
    activeBranchId ? String(activeBranchId) : "all",
  );
  const [statusTab, setStatusTab] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 200);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustVariantId, setAdjustVariantId] = useState<number | null>(null);

  useEffect(() => {
    if (activeBranchId && branchFilter === "all") {
      setBranchFilter(String(activeBranchId));
    }
  }, [activeBranchId]);

  const {
    data: metaRaw,
    isLoading: isMetaLoading,
  } = useSync(() => fetchInventoryMeta(orgId), [orgId]);

  const {
    data: stocksRaw,
    isLoading: isStocksLoading,
    reload: reloadStocks,
  } = useSync(() => fetchInventoryStocks(orgId), [orgId]);

  const meta = metaRaw ?? EMPTY_INVENTORY_META;
  const stocks = stocksRaw ?? [];
  const isLoading = isMetaLoading || isStocksLoading;
  const currency = workspace?.org.currency ?? "USD";

  const allViewRows = useMemo(
    () => buildStockViewRows({ meta, stocks, branchFilter }),
    [meta, stocks, branchFilter],
  );

  const statusCounts = useMemo(() => {
    let inStock = 0;
    let lowStock = 0;
    let outOfStock = 0;
    for (const row of allViewRows) {
      if (row.healthStatus === "in_stock") inStock++;
      else if (row.healthStatus === "low_stock") lowStock++;
      else outOfStock++;
    }
    return {
      all: allViewRows.length,
      in_stock: inStock,
      low_stock: lowStock,
      out_of_stock: outOfStock,
    };
  }, [allViewRows]);

  const filteredRows = useMemo(() => {
    const needle = debouncedQuery.trim().toLowerCase();
    return allViewRows.filter((row) => {
      if (statusTab !== "all" && row.healthStatus !== statusTab) return false;
      if (
        categoryFilter !== "all" &&
        String(row.categoryId ?? "") !== categoryFilter
      ) {
        return false;
      }
      if (!needle) return true;
      return (
        row.productName.toLowerCase().includes(needle) ||
        row.variantTitle.toLowerCase().includes(needle) ||
        (row.sku ?? "").toLowerCase().includes(needle) ||
        (row.barcode ?? "").toLowerCase().includes(needle) ||
        (row.binLocation ?? "").toLowerCase().includes(needle)
      );
    });
  }, [allViewRows, statusTab, categoryFilter, debouncedQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, safePage, pageSize]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const openAdjustDrawer = (variantId: number | null) => {
    setAdjustVariantId(variantId);
    setAdjustOpen(true);
  };

  const handleExportCsv = () => {
    if (filteredRows.length === 0) return;
    const headers = [
      "Product",
      "Variant",
      "SKU",
      "Barcode",
      "Branch",
      "Category",
      "On Hand",
      "Reserved",
      "Available",
      "Unit",
      "Reorder Point",
      "Bin",
      "Cost Price",
      "Stock Value",
      "Status",
    ];
    const lines = [
      headers.map(escapeCsvCell).join(","),
      ...filteredRows.map((r) =>
        [
          r.productName,
          r.hasVariants ? r.variantTitle : "Single",
          r.sku ?? "",
          r.barcode ?? "",
          r.branchName,
          r.categoryName ?? "",
          r.quantity,
          r.reserved,
          r.available,
          r.unitShortName,
          r.reorderPoint,
          r.binLocation ?? "",
          r.costPrice,
          Number((r.quantity * r.costPrice).toFixed(2)),
          HEALTH_BADGE_MAP[r.healthStatus].label,
        ]
          .map(escapeCsvCell)
          .join(","),
      ),
    ];

    const blob = new Blob(["\uFEFF" + lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `inventory-stock-${branchFilter === "all" ? "all-branches" : branchFilter}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.add({
      title: `Exported ${filteredRows.length} stock rows to CSV.`,
      type: "success",
    });
  };

  const columns = useMemo<ColumnDef<StockViewRow>[]>(() => {
    const cols: ColumnDef<StockViewRow>[] = [
      {
        accessorKey: "productName",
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
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Product / Variant" />
        ),
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="flex items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted/40">
                {item.thumbnail ? (
                  <img
                    src={item.thumbnail}
                    alt={item.productName}
                    className="size-full object-cover"
                  />
                ) : (
                  <Package className="size-4 text-muted-foreground" />
                )}
              </div>
              <div className="flex min-w-0 flex-col">
                <span className="max-w-[260px] truncate font-medium">
                  {item.productName}
                </span>
                <span className="max-w-[260px] truncate text-xs text-muted-foreground">
                  {item.hasVariants ? item.variantTitle : "Single product"}
                  {item.sku ? ` · ${item.sku}` : ""}
                </span>
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "branchName",
        meta: {
          label: "Branch",
          skeleton: () => <Skeleton className="h-4 w-24" />,
        },
        header: "Location",
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="text-sm">{row.original.branchName}</span>
            {row.original.binLocation && (
              <span className="font-mono text-[11px] text-muted-foreground">
                Bin: {row.original.binLocation}
              </span>
            )}
          </div>
        ),
      },
      {
        accessorKey: "quantity",
        meta: {
          label: "On Hand",
          skeleton: () => <Skeleton className="h-4 w-16" />,
        },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="On Hand" />
        ),
        cell: ({ row }) => {
          const item = row.original;
          return (
            <span className="font-mono text-sm font-medium">
              {formatQty(item.quantity, item.allowDecimal)} {item.unitShortName}
            </span>
          );
        },
      },
      {
        accessorKey: "available",
        meta: {
          label: "Available",
          skeleton: () => <Skeleton className="h-4 w-16" />,
        },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Available" />
        ),
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="flex flex-col">
              <span className="font-mono text-sm">
                {formatQty(item.available, item.allowDecimal)}{" "}
                {item.unitShortName}
              </span>
              {item.reserved > 0 && (
                <span className="text-[11px] text-muted-foreground">
                  {formatQty(item.reserved, item.allowDecimal)} reserved
                </span>
              )}
            </div>
          );
        },
      },
      {
        id: "valuation",
        meta: {
          label: "Cost Value",
          skeleton: () => <Skeleton className="h-4 w-20" />,
        },
        header: "Cost Value",
        cell: ({ row }) => {
          const val = row.original.quantity * row.original.costPrice;
          return (
            <span className="font-mono text-sm text-muted-foreground">
              {formatMoney(val, currency)}
            </span>
          );
        },
      },
      {
        accessorKey: "healthStatus",
        meta: {
          label: "Status",
          skeleton: () => <Skeleton className="h-5 w-20 rounded-full" />,
        },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Status" />
        ),
        cell: ({ row }) => {
          const cfg = HEALTH_BADGE_MAP[row.original.healthStatus];
          return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
        },
      },
    ];

    if (canAdjust) {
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
            label={row.original.productName}
            editLabel="Adjust stock"
            onEdit={() => openAdjustDrawer(row.original.variantId)}
          />
        ),
      });
    }

    return cols;
  }, [canAdjust, currency]);

  if (!workspace) return null;
  const { org } = workspace;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h1 className="text-lg font-semibold tracking-tight">Stock Levels</h1>
          <p className="text-sm text-muted-foreground">
            Monitor live quantities, reorder alerts, and branch valuation for{" "}
            {org.name}.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={filteredRows.length === 0}
            onClick={handleExportCsv}
          >
            <Download data-icon="inline-start" />
            Export CSV
          </Button>
          {canAdjust && (
            <Button
              type="button"
              size="sm"
              onClick={() => openAdjustDrawer(null)}
            >
              <Plus data-icon="inline-start" />
              Adjust Stock
            </Button>
          )}
        </div>
      </div>

      <DataTable
        columns={columns}
        data={pagedRows}
        getRowId={(r) => r.key}
        isLoading={isLoading}
        enableColumnVisibility
        pagination={{
          page: safePage,
          pageSize,
          totalItems: filteredRows.length,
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
                  All ({statusCounts.all})
                </TabsTrigger>
                <TabsTrigger value="in_stock" className="px-3">
                  In Stock ({statusCounts.in_stock})
                </TabsTrigger>
                <TabsTrigger value="low_stock" className="px-3">
                  Low ({statusCounts.low_stock})
                </TabsTrigger>
                <TabsTrigger value="out_of_stock" className="px-3">
                  Out ({statusCounts.out_of_stock})
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-52">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search product, SKU, barcode, bin..."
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

              {meta.categories.length > 0 && (
                <Select
                  value={categoryFilter}
                  onValueChange={(v) => {
                    setCategoryFilter(v ?? "all");
                    setPage(1);
                  }}
                >
                  <SelectTrigger size="sm" className="w-36 bg-card">
                    <SelectValue>
                      {categoryFilter === "all"
                        ? "All Categories"
                        : (meta.categories.find(
                            (c) => String(c.id) === categoryFilter,
                          )?.name ?? "Category")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {meta.categories.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>
        }
        emptyState={
          <Empty className="border bg-card py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Boxes />
              </EmptyMedia>
              <EmptyTitle>
                {meta.variants.length === 0
                  ? "No tracked products yet"
                  : "No matching stock items"}
              </EmptyTitle>
              <EmptyDescription>
                {meta.variants.length === 0
                  ? "Add physical or tracked products in the Products app to manage their stock here."
                  : "Try clearing your search or changing branch/status filters."}
              </EmptyDescription>
            </EmptyHeader>
            {meta.variants.length > 0 && (
              <EmptyContent>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setStatusTab("all");
                    setCategoryFilter("all");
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

      <StockAdjustDrawer
        open={adjustOpen}
        orgId={org.id}
        userId={user.id}
        currency={org.currency}
        defaultBranchId={
          branchFilter !== "all" ? Number(branchFilter) : activeBranchId
        }
        branches={meta.branches}
        variants={meta.variants}
        stocks={stocks}
        initialVariantId={adjustVariantId}
        onOpenChange={setAdjustOpen}
        onSaved={() => void reloadStocks()}
      />
    </div>
  );
}
