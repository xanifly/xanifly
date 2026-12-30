import { useEffect, useMemo, useState } from "react";
import {
  Download,
  FileCode2,
  FileJson,
  FileSpreadsheet,
  FileText,
  Loader2,
  Package,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useSync } from "xansync";
import { Auth, Drawer, extractRelationId } from "xanos";
import { InventoryStockModel } from "@xanos/inventory/db";
import { SupplierLinkModel, SupplierModel } from "@xanos/suppliers/db";
import {
  WarrantyModel,
  type WarrantyType,
  type WarrantyUnit,
} from "@xanos/warranty/db";
import { formatWarrantyDuration } from "@xanos/warranty/utils";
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
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  toast,
  type ColumnDef,
  type SortingState,
} from "xanos/ui";
import { ProductModel } from "../../db";
import {
  EMPTY_PAGINATED_PRODUCTS,
  EMPTY_PRODUCT_META,
  exportProducts,
  fetchPaginatedProducts,
  fetchProductPageMeta,
  type PaginatedProductsResult,
  type ProductExportFormat,
  type ProductPageMeta,
  type ProductSortField,
} from "../../lib/catalogData";
import {
  computeVariantMargin,
  formatMoney,
  type ProductRow,
  type ProductVariantRow,
} from "../../lib/productUtils";
import { DeleteConfirmDialog } from "../../partials/DeleteConfirmDialog";
import { ProductDrawer } from "../../partials/ProductDrawer";
import { RowActionsMenu } from "../../partials/RowActionsMenu";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import { productsPermission } from "../../permission";

const STATUS_BADGE_VARIANT: Record<
  ProductRow["status"],
  "success" | "warning" | "secondary"
> = {
  active: "success",
  draft: "warning",
  archived: "secondary",
};

const EXPORT_FORMATS: ReadonlyArray<{
  format: ProductExportFormat;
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
    hint: "Structured data",
    icon: FileJson,
  },
  {
    format: "ndjson",
    label: "NDJSON",
    hint: "Line-delimited",
    icon: FileJson,
  },
  {
    format: "sql",
    label: "SQL",
    hint: "INSERT script",
    icon: FileCode2,
  },
];

export default function ProductsListPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? 0;

  const canCreate = productsPermission.has("create");
  const canEdit = productsPermission.has("edit");
  const canDelete = productsPermission.has("delete");
  const canViewCost = productsPermission.has("view_cost");
  const hasSuppliersApp = Boolean(
    workspace?.org.installedApps.includes("suppliers"),
  );
  const hasWarrantyApp = Boolean(
    workspace?.org.installedApps.includes("warranty"),
  );

  const [statusTab, setStatusTab] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [brandFilter, setBrandFilter] = useState<string>("all");
  const [supplierFilter, setSupplierFilter] = useState<string>(() => {
    if (typeof window === "undefined") return "all";
    const s = new URLSearchParams(window.location.search).get("supplier");
    return s && Number(s) > 0 ? s : "all";
  });
  const [warrantyFilter, setWarrantyFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 250);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [sorting, setSorting] = useState<SortingState>([]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit" | "duplicate">(
    "create",
  );
  const [editingProduct, setEditingProduct] = useState<ProductRow | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<ProductRow | null>(
    null,
  );
  const [bulkDeletingRows, setBulkDeletingRows] = useState<ProductRow[]>([]);
  const [clearBulkRef, setClearBulkRef] = useState<(() => void) | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [exporting, setExporting] = useState(false);

  const sortField: ProductSortField = (() => {
    const first = sorting[0];
    if (!first) return "id";
    if (
      first.id === "name" ||
      first.id === "status" ||
      first.id === "productType"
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

  const { data: metaRaw, reload: reloadMeta } = useSync(
    async (): Promise<ProductPageMeta> => {
      return fetchProductPageMeta(orgId);
    },
    [orgId],
  );

  const { data: suppliersRaw } = useSync(async () => {
    if (!hasSuppliersApp || !orgId) {
      return [] as {
        id: number;
        name: string;
        logo: string | null;
        code: string | null;
        contactPerson: string | null;
        phone: string | null;
        email: string | null;
        city: string | null;
        leadTimeDays: number;
      }[];
    }
    const rows = (await SupplierModel.find({
      where: { organization: orgId },
      select: {
        id: true,
        name: true,
        logo: true,
        code: true,
        contactPerson: true,
        phone: true,
        email: true,
        city: true,
        leadTimeDays: true,
      },
      limit: { take: 500 },
    }).catch(() => [])) as any[];
    return rows.map((r) => ({
      id: Number(r.id),
      name: String(r.name ?? ""),
      logo: typeof r.logo === "string" && r.logo ? r.logo : null,
      code: r.code ? String(r.code) : null,
      contactPerson: r.contactPerson ? String(r.contactPerson) : null,
      phone: r.phone ? String(r.phone) : null,
      email: r.email ? String(r.email) : null,
      city: r.city ? String(r.city) : null,
      leadTimeDays: Number(r.leadTimeDays ?? 0),
    }));
  }, [hasSuppliersApp, orgId]);

  const supplierMap = useMemo(() => {
    const map = new Map<
      number,
      {
        name: string;
        logo: string | null;
        code: string | null;
        contactPerson: string | null;
        phone: string | null;
        email: string | null;
        city: string | null;
        leadTimeDays: number;
      }
    >();
    for (const s of suppliersRaw ?? []) {
      map.set(s.id, s);
    }
    return map;
  }, [suppliersRaw]);

  const meta = metaRaw ?? EMPTY_PRODUCT_META;

  const {
    data: pagedRaw,
    setData: setPaged,
    isLoading: isPageLoading,
    reload: reloadProducts,
  } = useSync(async (): Promise<PaginatedProductsResult> => {
    return fetchPaginatedProducts({
      orgId,
      page,
      pageSize,
      statusTab,
      categoryFilter,
      brandFilter,
      supplierFilter: hasSuppliersApp ? supplierFilter : "all",
      warrantyFilter: hasWarrantyApp ? warrantyFilter : "all",
      searchQuery: debouncedQuery,
      sortField,
      sortDirection,
    });
  }, [
    orgId,
    page,
    pageSize,
    statusTab,
    categoryFilter,
    brandFilter,
    supplierFilter,
    warrantyFilter,
    hasSuppliersApp,
    hasWarrantyApp,
    debouncedQuery,
    sortField,
    sortDirection,
  ]);

  const paged = pagedRaw ?? EMPTY_PAGINATED_PRODUCTS;
  const pageProductIds = useMemo(
    () => paged.products.map((p) => p.id),
    [paged.products],
  );

  const { data: supplierLinksRaw } = useSync(async () => {
    if (!hasSuppliersApp || !orgId || pageProductIds.length === 0) return [];
    return (await SupplierLinkModel.find({
      where: {
        organization: orgId,
        entityType: "product",
        entityId: { in: pageProductIds },
      },
    }).catch(() => [])) as any[];
  }, [hasSuppliersApp, orgId, pageProductIds]);

  const productSupplierIdMap = useMemo(() => {
    const map = new Map<number, number>();
    for (const lk of supplierLinksRaw ?? []) {
      const sid = extractRelationId(lk.supplier);
      if (sid > 0) map.set(Number(lk.entityId), sid);
    }
    return map;
  }, [supplierLinksRaw]);

  const { data: warrantiesRaw } = useSync(async () => {
    if (!hasWarrantyApp || !orgId || pageProductIds.length === 0) return [];
    return (await WarrantyModel.find({
      where: {
        organization: orgId,
        entityType: "product",
        entityId: { in: pageProductIds },
      },
    }).catch(() => [])) as any[];
  }, [hasWarrantyApp, orgId, pageProductIds]);

  const warrantyMap = useMemo(() => {
    const map = new Map<
      number,
      {
        durationValue: number;
        durationUnit: WarrantyUnit;
        warrantyType: WarrantyType;
      }
    >();
    for (const w of warrantiesRaw ?? []) {
      map.set(Number(w.entityId), {
        durationValue: Number(w.durationValue ?? 0),
        durationUnit: (w.durationUnit as WarrantyUnit) || "months",
        warrantyType: (w.warrantyType as WarrantyType) || "brand",
      });
    }
    return map;
  }, [warrantiesRaw]);

  const { data: branchStockRaw, reload: reloadStock } = useSync(async () => {
    if (!orgId || !branchId || pageProductIds.length === 0) return [];
    try {
      return await InventoryStockModel.find({
        where: {
          organization: orgId,
          branch: branchId,
          product: { in: pageProductIds },
        },
      });
    } catch {
      return [];
    }
  }, [orgId, branchId, pageProductIds]);

  const stockByProduct = useMemo(() => {
    const map = new Map<
      number,
      { available: number; hasLow: boolean; hasRecords: boolean }
    >();
    for (const raw of branchStockRaw ?? []) {
      const pId = extractRelationId(raw.product);
      if (!pId) continue;
      const qty = Number(raw.quantity ?? 0);
      const res = Number(raw.reserved ?? 0);
      const avail = Math.max(0, qty - res);
      const reorder = Number(raw.reorderPoint ?? 5);
      const prev = map.get(pId) ?? {
        available: 0,
        hasLow: false,
        hasRecords: false,
      };
      map.set(pId, {
        available: Number((prev.available + avail).toFixed(3)),
        hasLow: prev.hasLow || (avail > 0 && avail <= reorder),
        hasRecords: true,
      });
    }
    return map;
  }, [branchStockRaw]);

  useEffect(() => {
    const onDataChanged = () => {
      reloadProducts();
      reloadStock();
      reloadMeta();
    };
    window.addEventListener("xanifly:data-changed", onDataChanged);
    return () => {
      window.removeEventListener("xanifly:data-changed", onDataChanged);
    };
  }, [reloadProducts, reloadStock, reloadMeta]);

  const unitMap = useMemo(
    () => new Map(meta.units.map((u) => [u.id, u])),
    [meta.units],
  );

  useEffect(() => {
    if (pagedRaw && page > pagedRaw.pages) {
      setPage(Math.max(1, pagedRaw.pages));
    }
  }, [pagedRaw, page]);

  const variantsByProduct = useMemo(() => {
    const map = new Map<number, ProductVariantRow[]>();
    for (const v of paged.variants) {
      const list = map.get(v.productId) ?? [];
      list.push(v);
      map.set(v.productId, list);
    }
    return map;
  }, [paged.variants]);

  const categoryMap = useMemo(
    () => new Map(meta.categories.map((c) => [c.id, c])),
    [meta.categories],
  );
  const brandMap = useMemo(
    () => new Map(meta.brands.map((b) => [b.id, b])),
    [meta.brands],
  );

  const currency = workspace?.org.currency ?? "USD";

  const openCreate = () => {
    Drawer.open(
      "products:create",
      { mode: "create" },
      {
        title: "Add Product",
        onSuccess: () => {
          void reloadProducts();
          void reloadMeta();
        },
      },
    );
  };

  const openProductView = (row: ProductRow) => {
    Drawer.open(
      "products:view",
      {
        product: row,
        variants: variantsByProduct.get(row.id) ?? [],
      },
      {
        title: row.name,
        onSuccess: () => {
          void reloadProducts();
          void reloadMeta();
        },
      },
    );
  };

  const openProduct = (row: ProductRow) => {
    Drawer.open(
      canEdit ? "products:edit" : "products:view",
      {
        mode: "edit",
        product: row,
        variants: variantsByProduct.get(row.id) ?? [],
        readOnly: !canEdit,
      },
      {
        title: canEdit ? "Edit Product" : row.name,
        onSuccess: () => {
          void reloadProducts();
          void reloadMeta();
        },
      },
    );
  };

  const openDuplicate = (row: ProductRow) => {
    Drawer.open(
      "products:create",
      {
        mode: "duplicate",
        product: row,
        variants: variantsByProduct.get(row.id) ?? [],
      },
      {
        title: "Duplicate Product",
        onSuccess: () => {
          void reloadProducts();
          void reloadMeta();
        },
      },
    );
  };

  const columns = useMemo<ColumnDef<ProductRow>[]>(() => {
    const cols: ColumnDef<ProductRow>[] = [
      {
        accessorKey: "name",
        meta: {
          label: "Product",
          skeleton: () => (
            <div className="flex items-center gap-3">
              <Skeleton className="size-10 shrink-0 rounded-md" />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <Skeleton className="h-3.5 w-48" />
                <Skeleton className="h-3 w-28" />
              </div>
            </div>
          ),
        },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Product" />
        ),
        cell: ({ row }) => {
          const product = row.original;
          const categoryName = product.categoryId
            ? categoryMap.get(product.categoryId)?.name
            : null;
          const brandName = product.brandId
            ? brandMap.get(product.brandId)?.name
            : null;
          const vars = variantsByProduct.get(product.id) ?? [];
          const subParts = [
            categoryName,
            brandName,
            product.hasVariants
              ? `${vars.length} ${vars.length === 1 ? "variant" : "variants"}`
              : vars[0]?.sku || null,
          ].filter(Boolean);
          return (
            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted/40">
                {product.thumbnail ? (
                  <img
                    src={product.thumbnail}
                    alt={product.name}
                    className="size-full object-cover"
                  />
                ) : (
                  <Package className="size-4 text-muted-foreground" />
                )}
              </div>
              <div className="flex min-w-0 flex-col">
                <button
                  type="button"
                  onClick={() => openProductView(product)}
                  className="cursor-pointer truncate text-left font-medium hover:underline"
                >
                  {product.name}
                </button>
                <span className="truncate text-xs text-muted-foreground">
                  {subParts.length > 0 ? subParts.join(" · ") : product.productType}
                </span>
              </div>
            </div>
          );
        },
      },
      {
        id: "price",
        enableSorting: false,
        meta: {
          label: "Price",
        },
        header: `Price (${currency})`,
        cell: ({ row }) => {
          const vars = variantsByProduct.get(row.original.id) ?? [];
          const prices = vars.map((v) => v.sellingPrice);
          const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
          const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;
          const priceLabel =
            minPrice === maxPrice
              ? formatMoney(minPrice, currency)
              : `${formatMoney(minPrice, currency)} – ${formatMoney(maxPrice, currency)}`;

          if (!canViewCost) {
            return (
              <span className="font-mono text-xs font-medium">{priceLabel}</span>
            );
          }

          const pricedVars = vars.filter((v) => v.sellingPrice > 0);
          if (pricedVars.length === 0) {
            return (
              <span className="font-mono text-xs font-medium">{priceLabel}</span>
            );
          }
          const metrics = pricedVars.map((v) =>
            computeVariantMargin(v.costPrice, v.sellingPrice),
          );
          const minMargin = Math.min(...metrics.map((m) => m.marginPct));
          const maxMargin = Math.max(...metrics.map((m) => m.marginPct));
          const toneClass =
            minMargin < 0
              ? "text-destructive"
              : minMargin < 20
                ? "text-amber-600 dark:text-amber-400"
                : "text-emerald-600 dark:text-emerald-400";
          const marginLabel =
            Math.abs(maxMargin - minMargin) < 0.05
              ? `${minMargin.toFixed(1)}%`
              : `${minMargin.toFixed(1)}% – ${maxMargin.toFixed(1)}%`;

          return (
            <div className="flex flex-col font-mono">
              <span className="text-xs font-medium">{priceLabel}</span>
              <span className={`text-[11px] ${toneClass}`}>
                {marginLabel} margin
              </span>
            </div>
          );
        },
      },
      ...(hasSuppliersApp
        ? ([
            {
              id: "supplier",
              enableSorting: false,
              meta: { label: "Supplier" },
              header: "Supplier",
              cell: ({ row }) => {
                const sId = productSupplierIdMap.get(row.original.id) ?? null;
                const sup = sId ? supplierMap.get(sId) : null;
                if (!sup) {
                  return <span className="text-xs text-muted-foreground">—</span>;
                }
                return (
                  <TooltipProvider delay={150}>
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!sId) return;
                              Drawer.open(
                                "suppliers:preview",
                                { supplierId: sId },
                                { title: sup.name },
                              );
                            }}
                            className="inline-flex cursor-pointer items-center gap-2 text-left"
                          />
                        }
                      >
                        {sup.logo ? (
                          <img
                            src={sup.logo}
                            alt={sup.name}
                            className="size-5 shrink-0 rounded-full border object-cover"
                          />
                        ) : (
                          <span className="flex size-5 shrink-0 items-center justify-center rounded-full border bg-muted text-[10px] font-semibold text-muted-foreground">
                            {sup.name.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        <span className="truncate text-xs text-foreground hover:underline">
                          {sup.name}
                        </span>
                      </TooltipTrigger>
                      <TooltipContent
                        side="top"
                        sideOffset={8}
                        className="block w-60 rounded-xl border bg-popover p-3 text-popover-foreground shadow-lg [&_[data-slot=tooltip-arrow]]:hidden"
                      >
                        <div className="flex w-full flex-col gap-2">
                          <div className="flex items-center gap-2.5 border-b pb-2">
                            {sup.logo ? (
                              <img
                                src={sup.logo}
                                alt={sup.name}
                                className="size-8 shrink-0 rounded-full border object-cover"
                              />
                            ) : (
                              <span className="flex size-8 shrink-0 items-center justify-center rounded-full border bg-muted text-xs font-semibold text-muted-foreground">
                                {sup.name.slice(0, 1).toUpperCase()}
                              </span>
                            )}
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold text-foreground">
                                {sup.name}
                              </div>
                              {sup.code && (
                                <div className="font-mono text-[10px] text-muted-foreground">
                                  {sup.code}
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="space-y-1 text-[11px]">
                            {sup.contactPerson && (
                              <div className="flex justify-between gap-2">
                                <span className="text-muted-foreground">Contact</span>
                                <span className="truncate font-medium text-foreground">
                                  {sup.contactPerson}
                                </span>
                              </div>
                            )}
                            {sup.phone && (
                              <div className="flex justify-between gap-2">
                                <span className="text-muted-foreground">Phone</span>
                                <span className="font-mono font-medium text-foreground">
                                  {sup.phone}
                                </span>
                              </div>
                            )}
                            {sup.email && (
                              <div className="flex justify-between gap-2">
                                <span className="text-muted-foreground">Email</span>
                                <span className="truncate font-medium text-foreground">
                                  {sup.email}
                                </span>
                              </div>
                            )}
                            {sup.city && (
                              <div className="flex justify-between gap-2">
                                <span className="text-muted-foreground">City</span>
                                <span className="truncate font-medium text-foreground">
                                  {sup.city}
                                </span>
                              </div>
                            )}
                            {sup.leadTimeDays > 0 && (
                              <div className="flex justify-between gap-2">
                                <span className="text-muted-foreground">Lead Time</span>
                                <span className="font-mono font-medium text-foreground">
                                  {sup.leadTimeDays}d
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                );
              },
            },
          ] satisfies ColumnDef<ProductRow>[])
        : []),
      ...(hasWarrantyApp
        ? ([
            {
              id: "warranty",
              enableSorting: false,
              meta: { label: "Warranty" },
              header: "Warranty",
              cell: ({ row }) => {
                const w = warrantyMap.get(row.original.id);
                if (!w || w.durationValue <= 0) {
                  return <span className="text-xs text-muted-foreground">—</span>;
                }
                const durationLabel = formatWarrantyDuration(
                  w.durationValue,
                  w.durationUnit,
                );
                const typeLabel =
                  w.warrantyType === "replacement"
                    ? "Replacement"
                    : w.warrantyType === "service"
                      ? "Service"
                      : "Brand";
                return (
                  <div className="flex flex-col">
                    <span className="whitespace-nowrap text-xs font-medium text-foreground">
                      {durationLabel}
                    </span>
                    <span className="whitespace-nowrap text-[11px] text-muted-foreground">
                      {typeLabel}
                    </span>
                  </div>
                );
              },
            },
          ] satisfies ColumnDef<ProductRow>[])
        : []),
      {
        id: "stock",
        enableSorting: false,
        meta: {
          label: "Stock",
          skeleton: () => <Skeleton className="h-5 w-16 rounded-full" />,
        },
        header: "Stock",
        cell: ({ row }) => {
          const product = row.original;
          if (!product.trackInventory || product.productType === "service") {
            return (
              <span className="text-xs text-muted-foreground">Untracked</span>
            );
          }
          const summary = stockByProduct.get(product.id);
          const available = summary?.available ?? 0;
          const unitShort = product.unitId
            ? (unitMap.get(product.unitId)?.shortName ?? "pcs")
            : "pcs";
          if (available <= 0) {
            return (
              <Badge variant="destructive" className="font-mono text-[11px]">
                0 {unitShort}
              </Badge>
            );
          }
          if (summary?.hasLow) {
            return (
              <Badge variant="warning" className="font-mono text-[11px]">
                {available} {unitShort}
              </Badge>
            );
          }
          return (
            <Badge variant="success" className="font-mono text-[11px]">
              {available} {unitShort}
            </Badge>
          );
        },
      },
      {
        accessorKey: "status",
        meta: {
          label: "Status",
          skeleton: () => <Skeleton className="h-5 w-14 rounded-full" />,
        },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Status" />
        ),
        cell: ({ row }) => (
          <Badge
            variant={STATUS_BADGE_VARIANT[row.original.status]}
            className="capitalize"
          >
            {row.original.status}
          </Badge>
        ),
      },
    ];

    if (canEdit || canCreate || canDelete) {
      cols.push({
        id: "actions",
        enableSorting: false,
        enableHiding: false,
        meta: {
          headerClassName: "w-12 text-right",
          cellClassName: "text-right",
        },
        header: () => null,
        cell: ({ row }) => {
          const product = row.original;
          return (
            <RowActionsMenu
              label={product.name}
              editLabel="Edit product"
              duplicateLabel="Duplicate"
              onEdit={canEdit ? () => openProduct(product) : undefined}
              onDuplicate={canCreate ? () => openDuplicate(product) : undefined}
              onDelete={
                canDelete ? () => setDeletingProduct(product) : undefined
              }
            />
          );
        },
      });
    }

    return cols;
  }, [
    categoryMap,
    brandMap,
    unitMap,
    variantsByProduct,
    stockByProduct,
    currency,
    canCreate,
    canEdit,
    canDelete,
    canViewCost,
    hasSuppliersApp,
    hasWarrantyApp,
    supplierMap,
    productSupplierIdMap,
    warrantyMap,
  ]);

  if (!workspace) return null;
  const { org } = workspace;

  const hasActiveFilters =
    statusTab !== "all" ||
    categoryFilter !== "all" ||
    brandFilter !== "all" ||
    supplierFilter !== "all" ||
    warrantyFilter !== "all" ||
    query.trim().length > 0;

  const handleSaved = (
    saved: ProductRow,
    savedVariants: ProductVariantRow[],
    isNew: boolean,
  ) => {
    setPaged((prev) => {
      if (!prev) return prev;
      const otherVariants = prev.variants.filter(
        (v) => v.productId !== saved.id,
      );
      if (isNew && page === 1 && !hasActiveFilters) {
        return {
          ...prev,
          total: prev.total + 1,
          products: [saved, ...prev.products].slice(0, pageSize),
          variants: [...otherVariants, ...savedVariants],
        };
      }
      return {
        ...prev,
        products: prev.products.map((p) => (p.id === saved.id ? saved : p)),
        variants: [...otherVariants, ...savedVariants],
      };
    });
    reloadMeta();
    reloadStock();
    reloadProducts();
  };

  const handleExport = async (format: ProductExportFormat) => {
    setExporting(true);
    try {
      await exportProducts({
        orgId,
        orgName: org.name,
        format,
        statusTab,
        categoryFilter,
        brandFilter,
        searchQuery: debouncedQuery,
      });
      toast.add({
        title: `Exported products as ${format.toUpperCase()}.`,
        type: "success",
      });
    } catch (err) {
      toast.add({
        title:
          err instanceof Error ? err.message : "Failed to export products.",
        type: "error",
      });
    } finally {
      setExporting(false);
    }
  };

  const handleBulkStatus = async (
    rows: ProductRow[],
    nextStatus: "active" | "draft" | "archived",
    clearSelection: () => void,
  ) => {
    const ids = rows.map((r) => r.id);
    if (ids.length === 0) return;
    setBulkBusy(true);
    try {
      await ProductModel.update({
        where: { id: { in: ids } },
        data: { status: nextStatus },
      });
      toast.add({
        title: `Updated ${ids.length} products to ${nextStatus}.`,
        type: "success",
      });
      clearSelection();
      reloadMeta();
      reloadProducts();
    } catch (err) {
      toast.add({
        title:
          err instanceof Error ? err.message : "Failed to update products.",
        type: "error",
      });
    } finally {
      setBulkBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (deletingProduct) {
      setDeleting(true);
      try {
        await ProductModel.delete({ where: { id: deletingProduct.id } });
        toast.add({
          title: `${deletingProduct.name} deleted.`,
          type: "success",
        });
        setDeletingProduct(null);
        reloadMeta();
        reloadProducts();
      } catch (err) {
        toast.add({
          title:
            err instanceof Error ? err.message : "Failed to delete product.",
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
        await ProductModel.delete({ where: { id: { in: ids } } });
        toast.add({
          title: `Deleted ${ids.length} products.`,
          type: "success",
        });
        clearBulkRef?.();
        setBulkDeletingRows([]);
        setClearBulkRef(null);
        reloadMeta();
        reloadProducts();
      } catch (err) {
        toast.add({
          title:
            err instanceof Error ? err.message : "Failed to delete products.",
          type: "error",
        });
      } finally {
        setDeleting(false);
      }
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="All Products"
        description={
          <>
            Manage product catalog, variants, SKUs, and pricing for {org.name}.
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
                    aria-label="Export products"
                    title="Export products"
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
                  <DropdownMenuLabel>Export products as</DropdownMenuLabel>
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

            {canCreate && (
              <Button
                type="button"
                size="sm"
                responsiveIcon
                aria-label="Add Product"
                title="Add Product"
                onClick={openCreate}
              >
                <Plus data-icon="inline-start" />
                <span className="hidden sm:inline">Add Product</span>
              </Button>
            )}
          </>
        }
      />

      <DataTable
        columns={columns}
        data={paged.products}
        getRowId={(row) => String(row.id)}
        isLoading={isPageLoading}
        enableRowSelection={canEdit || canDelete}
        enableColumnVisibility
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
          onPageSizeChange: (nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          },
        }}
        toolbar={
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <Tabs
              value={statusTab}
              onValueChange={(next) => {
                setStatusTab(next);
                setPage(1);
              }}
            >
              <TabsList variant="line">
                <TabsTrigger value="all" className="px-3">
                  All ({meta.totalProducts})
                </TabsTrigger>
                <TabsTrigger value="active" className="px-3">
                  Active
                </TabsTrigger>
                <TabsTrigger value="draft" className="px-3">
                  Draft
                </TabsTrigger>
                <TabsTrigger value="archived" className="px-3">
                  Archived
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-56">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search name, SKU, barcode..."
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                  className="h-8 bg-card pl-8 text-sm"
                />
              </div>

              {meta.categories.length > 0 && (
                <Select
                  value={categoryFilter}
                  onValueChange={(v) => {
                    setCategoryFilter(v ?? "all");
                    setPage(1);
                  }}
                >
                  <SelectTrigger size="sm" className="w-40 bg-card">
                    <SelectValue>
                      {categoryFilter === "all"
                        ? "All Categories"
                        : (meta.categories.find(
                            (c) => String(c.id) === categoryFilter,
                          )?.name ?? "All Categories")}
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

              {meta.brands.length > 0 && (
                <Select
                  value={brandFilter}
                  onValueChange={(v) => {
                    setBrandFilter(v ?? "all");
                    setPage(1);
                  }}
                >
                  <SelectTrigger size="sm" className="w-36 bg-card">
                    <SelectValue>
                      {brandFilter === "all"
                        ? "All Brands"
                        : (meta.brands.find((b) => String(b.id) === brandFilter)
                            ?.name ?? "All Brands")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Brands</SelectItem>
                    {meta.brands.map((b) => (
                      <SelectItem key={b.id} value={String(b.id)}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {hasSuppliersApp && (suppliersRaw?.length ?? 0) > 0 && (
                <Select
                  value={supplierFilter}
                  onValueChange={(v) => {
                    setSupplierFilter(v ?? "all");
                    setPage(1);
                  }}
                >
                  <SelectTrigger size="sm" className="w-36 bg-card">
                    <SelectValue>
                      {supplierFilter === "all"
                        ? "All Suppliers"
                        : (supplierMap.get(Number(supplierFilter))?.name ??
                          "All Suppliers")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Suppliers</SelectItem>
                    {(suppliersRaw ?? []).map((s) => (
                      <SelectItem key={s.id} value={String(s.id)}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {hasWarrantyApp && (
                <Select
                  value={warrantyFilter}
                  onValueChange={(v) => {
                    setWarrantyFilter(v ?? "all");
                    setPage(1);
                  }}
                >
                  <SelectTrigger size="sm" className="w-36 bg-card">
                    <SelectValue>
                      {warrantyFilter === "with"
                        ? "With Warranty"
                        : warrantyFilter === "without"
                          ? "No Warranty"
                          : "All Warranties"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Warranties</SelectItem>
                    <SelectItem value="with">With Warranty</SelectItem>
                    <SelectItem value="without">No Warranty</SelectItem>
                  </SelectContent>
                </Select>
              )}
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
                  Set Active
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={bulkBusy}
                  onClick={() =>
                    void handleBulkStatus(selectedRows, "draft", clearSelection)
                  }
                >
                  Set Draft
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
                <Package />
              </EmptyMedia>
              <EmptyTitle>
                {meta.totalProducts === 0
                  ? "No products yet"
                  : "No matching products"}
              </EmptyTitle>
              <EmptyDescription>
                {meta.totalProducts === 0
                  ? "Add your first product with single pricing or multiple variants."
                  : "Try clearing your search or category/status filters."}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              {meta.totalProducts === 0 ? (
                canCreate && (
                  <Button type="button" size="sm" onClick={openCreate}>
                    <Plus data-icon="inline-start" />
                    Add Product
                  </Button>
                )
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setStatusTab("all");
                    setCategoryFilter("all");
                    setBrandFilter("all");
                    setQuery("");
                    setPage(1);
                  }}
                >
                  Reset filters
                </Button>
              )}
            </EmptyContent>
          </Empty>
        }
      />

      <DeleteConfirmDialog
        open={Boolean(deletingProduct) || bulkDeletingRows.length > 0}
        title={
          deletingProduct
            ? `Delete ${deletingProduct.name}?`
            : `Delete ${bulkDeletingRows.length} selected products?`
        }
        description="This will permanently delete the selected product(s) and all of their variants."
        busy={deleting}
        onOpenChange={(open) => {
          if (!open) {
            setDeletingProduct(null);
            setBulkDeletingRows([]);
            setClearBulkRef(null);
          }
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
