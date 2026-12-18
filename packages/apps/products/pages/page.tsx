import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  CheckCircle2,
  Clock,
  DollarSign,
  ImageOff,
  Layers,
  Package,
  Plus,
  Sparkles,
  Tag,
  TrendingUp,
  Warehouse,
} from "lucide-react";
import { navigate } from "xanix";
import { Auth, extractRelationId, orgBranchHref } from "xanos";
import { useSync } from "xansync";
import { InventoryStockModel } from "@xanos/inventory/db";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Bar,
  BarChart,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardSparkline,
  CardTitle,
  CartesianGrid,
  Cell,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  LabelList,
  Pie,
  PieChart,
  SectionPageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
  XAxis,
  YAxis,
  type ChartConfig,
} from "xanos/ui";
import {
  computeCatalogStats,
  EMPTY_CATALOG_BUNDLE,
  EMPTY_PRODUCT_META,
  fetchCatalogBundle,
  fetchProductPageMeta,
  getProductHealthIssues,
  type CatalogBundle,
  type ProductHealthIssue,
  type ProductPageMeta,
} from "../lib/catalogData";
import {
  formatMoney,
  type ProductRow,
  type ProductVariantRow,
} from "../lib/productUtils";
import { ProductDrawer } from "../partials/ProductDrawer";
import { productsPermission } from "../permission";

const ISSUE_LABELS: Record<ProductHealthIssue, string> = {
  missing_thumbnail: "No photo",
  uncategorized: "No category",
  zero_price: "Zero price",
  missing_sku: "Missing SKU",
};

const STATUS_BADGE_VARIANT: Record<
  ProductRow["status"],
  "success" | "warning" | "secondary"
> = {
  active: "success",
  draft: "warning",
  archived: "secondary",
};

const CATEGORY_CHART_CONFIG = {
  count: {
    label: "Products",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig;

const PRICING_CHART_CONFIG = {
  avgSell: {
    label: "Avg Selling",
    color: "var(--chart-2)",
  },
  avgCost: {
    label: "Avg Cost",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig;

const BRAND_CHART_CONFIG = {
  count: {
    label: "Products",
    color: "var(--chart-4)",
  },
} satisfies ChartConfig;

const MIX_CHART_CONFIG = {
  active: { label: "Active", color: "var(--chart-2)" },
  draft: { label: "Draft", color: "var(--chart-3)" },
  archived: { label: "Archived", color: "var(--chart-1)" },
  physical: { label: "Physical", color: "var(--chart-1)" },
  digital: { label: "Digital", color: "var(--chart-4)" },
  service: { label: "Service", color: "var(--chart-3)" },
} satisfies ChartConfig;

type OverviewTab =
  "attention" | "recent" | "top_margin" | "top_stock" | "draft_archived";

function shortLabel(input: string, max = 16): string {
  return input.length > max ? `${input.slice(0, max - 1)}…` : input;
}

function buildBuckets(values: readonly number[], bucketCount = 8): number[] {
  if (values.length === 0) return [0, 0];
  if (values.length <= bucketCount) return [...values];
  const step = values.length / bucketCount;
  const out: number[] = [];
  for (let i = 0; i < bucketCount; i++) {
    const start = Math.floor(i * step);
    const end = Math.max(start + 1, Math.floor((i + 1) * step));
    const slice = values.slice(start, end);
    const sum = slice.reduce((acc, v) => acc + v, 0);
    out.push(Number((sum / slice.length).toFixed(2)));
  }
  return out;
}

export default function ProductsOverviewPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? 0;

  const canCreate = productsPermission.has("create");
  const canEdit = productsPermission.has("edit");
  const canViewCost = productsPermission.has("view_cost");

  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [mixTab, setMixTab] = useState<"status" | "type">("status");
  const [overviewTab, setOverviewTab] = useState<OverviewTab>("attention");
  const tableSectionRef = useRef<HTMLDivElement | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [editingProduct, setEditingProduct] = useState<ProductRow | null>(null);

  const jumpToTab = (tab: OverviewTab) => {
    setOverviewTab(tab);
    tableSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  };

  const {
    data: bundleRaw,
    setData: setBundle,
    isLoading: isBundleLoading,
    reload: reloadBundle,
  } = useSync(async (): Promise<CatalogBundle> => {
    return fetchCatalogBundle(orgId);
  }, [orgId]);

  const { data: metaRaw, reload: reloadMeta } =
    useSync(async (): Promise<ProductPageMeta> => {
      return fetchProductPageMeta(orgId);
    }, [orgId]);

  const {
    data: branchStockRaw,
    isLoading: isStockLoading,
    reload: reloadStock,
  } = useSync(async () => {
    if (!orgId || !branchId) return [];
    try {
      return await InventoryStockModel.find({
        where: { organization: orgId, branch: branchId },
      });
    } catch {
      return [];
    }
  }, [orgId, branchId]);

  const bundle = bundleRaw ?? EMPTY_CATALOG_BUNDLE;
  const meta = metaRaw ?? EMPTY_PRODUCT_META;
  const isLoading = isBundleLoading || isStockLoading;

  const scopedBundle = useMemo<CatalogBundle>(() => {
    if (categoryFilter === "all") return bundle;
    const catId = Number(categoryFilter);
    const products = bundle.products.filter((p) => p.categoryId === catId);
    const productIdSet = new Set(products.map((p) => p.id));
    const variants = bundle.variants.filter((v) =>
      productIdSet.has(v.productId),
    );
    return {
      ...bundle,
      products,
      variants,
    };
  }, [bundle, categoryFilter]);

  const stats = useMemo(
    () => computeCatalogStats(scopedBundle),
    [scopedBundle],
  );

  const categoryMap = useMemo(
    () => new Map(bundle.categories.map((c) => [c.id, c])),
    [bundle.categories],
  );
  const unitMap = useMemo(
    () => new Map(bundle.units.map((u) => [u.id, u])),
    [bundle.units],
  );
  const allVariantsByProduct = useMemo(() => {
    const map = new Map<number, ProductVariantRow[]>();
    for (const v of bundle.variants) {
      const list = map.get(v.productId) ?? [];
      list.push(v);
      map.set(v.productId, list);
    }
    return map;
  }, [bundle.variants]);

  const stockSummary = useMemo(() => {
    const variantById = new Map(scopedBundle.variants.map((v) => [v.id, v]));
    const scopedProductIds = new Set(scopedBundle.products.map((p) => p.id));
    const byProduct = new Map<
      number,
      { qty: number; costValue: number; retailValue: number }
    >();

    let totalUnits = 0;
    let totalCostValue = 0;
    let totalRetailValue = 0;

    for (const raw of branchStockRaw ?? []) {
      const pId = extractRelationId(raw.product);
      const vId = extractRelationId(raw.variant);
      if (!pId || !scopedProductIds.has(pId)) continue;
      const qty = Number(raw.quantity ?? 0);
      if (qty <= 0) continue;

      const variant = vId
        ? variantById.get(vId)
        : (stats.variantsByProduct.get(pId) ?? [])[0];
      const costPrice = variant?.costPrice ?? 0;
      const sellPrice = variant?.sellingPrice ?? 0;
      const costVal = qty * costPrice;
      const retailVal = qty * sellPrice;

      totalUnits += qty;
      totalCostValue += costVal;
      totalRetailValue += retailVal;

      const prev = byProduct.get(pId) ?? {
        qty: 0,
        costValue: 0,
        retailValue: 0,
      };
      byProduct.set(pId, {
        qty: Number((prev.qty + qty).toFixed(3)),
        costValue: prev.costValue + costVal,
        retailValue: prev.retailValue + retailVal,
      });
    }

    return {
      totalUnits,
      totalCostValue,
      totalRetailValue,
      byProduct,
    };
  }, [branchStockRaw, scopedBundle, stats.variantsByProduct]);

  const categoryChartData = useMemo(() => {
    const groups = new Map<
      number | null,
      {
        name: string;
        count: number;
        sellSum: number;
        costSum: number;
        pricedCount: number;
      }
    >();

    for (const c of bundle.categories) {
      groups.set(c.id, {
        name: c.name,
        count: 0,
        sellSum: 0,
        costSum: 0,
        pricedCount: 0,
      });
    }

    for (const p of scopedBundle.products) {
      const key = p.categoryId ?? null;
      if (!groups.has(key)) {
        groups.set(key, {
          name: "Uncategorized",
          count: 0,
          sellSum: 0,
          costSum: 0,
          pricedCount: 0,
        });
      }
      const entry = groups.get(key)!;
      entry.count++;

      const vars = stats.variantsByProduct.get(p.id) ?? [];
      for (const v of vars) {
        if (v.sellingPrice > 0) {
          entry.sellSum += v.sellingPrice;
          entry.costSum += v.costPrice;
          entry.pricedCount++;
        }
      }
    }

    return Array.from(groups.values())
      .filter((g) => g.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 8)
      .map((g) => ({
        name: g.name,
        label: shortLabel(g.name, 12),
        count: g.count,
        avgSell:
          g.pricedCount > 0
            ? Number((g.sellSum / g.pricedCount).toFixed(2))
            : 0,
        avgCost:
          g.pricedCount > 0
            ? Number((g.costSum / g.pricedCount).toFixed(2))
            : 0,
      }));
  }, [scopedBundle.products, bundle.categories, stats.variantsByProduct]);

  const brandChartData = useMemo(() => {
    const counts = new Map<number | null, number>();
    for (const p of scopedBundle.products) {
      counts.set(p.brandId, (counts.get(p.brandId) ?? 0) + 1);
    }
    const items: Array<{ name: string; label: string; count: number }> = [];
    for (const b of bundle.brands) {
      const count = counts.get(b.id) ?? 0;
      if (count > 0) {
        items.push({ name: b.name, label: shortLabel(b.name, 12), count });
      }
    }
    const noBrand = counts.get(null) ?? 0;
    if (noBrand > 0) {
      items.push({ name: "No brand", label: "No brand", count: noBrand });
    }
    return items.sort((a, b) => b.count - a.count).slice(0, 8);
  }, [scopedBundle.products, bundle.brands]);

  const mixChartData = useMemo(() => {
    if (mixTab === "status") {
      return [
        {
          key: "active",
          label: "Active",
          value: stats.activeCount,
          fill: "var(--color-active)",
        },
        {
          key: "draft",
          label: "Draft",
          value: stats.draftCount,
          fill: "var(--color-draft)",
        },
        {
          key: "archived",
          label: "Archived",
          value: stats.archivedCount,
          fill: "var(--color-archived)",
        },
      ].filter((d) => d.value > 0);
    }
    return [
      {
        key: "physical",
        label: "Physical",
        value: stats.physicalCount,
        fill: "var(--color-physical)",
      },
      {
        key: "digital",
        label: "Digital",
        value: stats.digitalCount,
        fill: "var(--color-digital)",
      },
      {
        key: "service",
        label: "Service",
        value: stats.serviceCount,
        fill: "var(--color-service)",
      },
    ].filter((d) => d.value > 0);
  }, [mixTab, stats]);

  const incompleteProducts = useMemo(() => {
    return scopedBundle.products
      .map((product) => {
        const vars = stats.variantsByProduct.get(product.id) ?? [];
        const issues = getProductHealthIssues(product, vars);
        return issues.length > 0 ? { product, vars, issues } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [scopedBundle.products, stats.variantsByProduct]);

  const recentProducts = useMemo(
    () => scopedBundle.products.slice(0, 10),
    [scopedBundle.products],
  );

  const topMarginProducts = useMemo(() => {
    return scopedBundle.products
      .map((product) => {
        const vars = stats.variantsByProduct.get(product.id) ?? [];
        const priced = vars.filter((v) => v.sellingPrice > 0);
        if (priced.length === 0) return null;
        const avgSell =
          priced.reduce((s, v) => s + v.sellingPrice, 0) / priced.length;
        const avgCost =
          priced.reduce((s, v) => s + v.costPrice, 0) / priced.length;
        const profit = avgSell - avgCost;
        const marginPct = avgSell > 0 ? (profit / avgSell) * 100 : 0;
        return { product, avgSell, avgCost, profit, marginPct };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.marginPct - a.marginPct || b.profit - a.profit)
      .slice(0, 10);
  }, [scopedBundle.products, stats.variantsByProduct]);

  const topStockProducts = useMemo(() => {
    return scopedBundle.products
      .map((product) => {
        const entry = stockSummary.byProduct.get(product.id);
        if (!entry || entry.qty <= 0) return null;
        return {
          product,
          qty: entry.qty,
          costValue: entry.costValue,
          retailValue: entry.retailValue,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.retailValue - a.retailValue || b.qty - a.qty)
      .slice(0, 10);
  }, [scopedBundle.products, stockSummary.byProduct]);

  const draftArchivedProducts = useMemo(
    () =>
      scopedBundle.products.filter((p) => p.status !== "active").slice(0, 10),
    [scopedBundle.products],
  );

  const sparklines = useMemo(() => {
    const ordered = [...scopedBundle.products].reverse();
    let pCount = 0;
    let vCount = 0;
    const prodCum: number[] = [];
    const varCum: number[] = [];
    const sellPrices: number[] = [];
    const margins: number[] = [];
    const costVals: number[] = [];
    const retailVals: number[] = [];

    for (const p of ordered) {
      pCount += 1;
      prodCum.push(pCount);
      const vars = stats.variantsByProduct.get(p.id) ?? [];
      vCount += Math.max(1, vars.length);
      varCum.push(vCount);

      const priced = vars.filter((v) => v.sellingPrice > 0);
      if (priced.length > 0) {
        const s =
          priced.reduce((sum, v) => sum + v.sellingPrice, 0) / priced.length;
        const c =
          priced.reduce((sum, v) => sum + v.costPrice, 0) / priced.length;
        sellPrices.push(s);
        margins.push(s > 0 ? ((s - c) / s) * 100 : 0);
      }

      const st = stockSummary.byProduct.get(p.id);
      costVals.push(st?.costValue ?? 0);
      retailVals.push(st?.retailValue ?? 0);
    }

    return {
      products: buildBuckets(prodCum),
      variants: buildBuckets(varCum),
      sellingPrice: buildBuckets(sellPrices),
      margin: buildBuckets(margins),
      costValue: buildBuckets(costVals),
      retailValue: buildBuckets(retailVals),
    };
  }, [scopedBundle.products, stats.variantsByProduct, stockSummary.byProduct]);

  if (!workspace) return null;

  const { org, branch } = workspace;
  const currency = org.currency ?? "USD";
  const baseHref = `${orgBranchHref(org.oid, branch.bid)}/products`;
  const listHref = `${baseHref}/list`;

  const scopeLabel =
    categoryFilter === "all"
      ? `${branch.name} · All Categories`
      : `${branch.name} · ${categoryMap.get(Number(categoryFilter))?.name ?? "Category"}`;

  const openCreate = () => {
    setEditingProduct(null);
    setDrawerMode("create");
    setDrawerOpen(true);
  };

  const openEdit = (product: ProductRow) => {
    setEditingProduct(product);
    setDrawerMode("edit");
    setDrawerOpen(true);
  };

  const handleSaved = (
    saved: ProductRow,
    savedVariants: ProductVariantRow[],
    isNew: boolean,
  ) => {
    setBundle((prev) => {
      const current = prev ?? EMPTY_CATALOG_BUNDLE;
      const nextProducts = isNew
        ? [saved, ...current.products]
        : current.products.map((p) => (p.id === saved.id ? saved : p));
      const otherVariants = current.variants.filter(
        (v) => v.productId !== saved.id,
      );
      return {
        ...current,
        products: nextProducts,
        variants: [...otherVariants, ...savedVariants],
      };
    });
    reloadMeta();
    reloadStock();
    reloadBundle();
  };

  const tabMoreHref =
    overviewTab === "attention" ||
    overviewTab === "recent" ||
    overviewTab === "top_margin" ||
    overviewTab === "draft_archived"
      ? listHref
      : `${orgBranchHref(org.oid, branch.bid)}/inventory/stock`;

  const tabMoreLabel =
    overviewTab === "top_stock" ? "Stock Levels" : "All Products";

  return (
    <div className="flex flex-col gap-6">
      {/* Header + Category Filter + Quick Actions */}
      <SectionPageHeader
        title="Products Overview"
        description={
          <>
            {scopeLabel} · {scopedBundle.products.length} products
          </>
        }
        actions={
          <>
            <Button
              type="button"
              size="sm"
              variant="outline"
              responsiveIcon
              aria-label="All Products"
              title="All Products"
              onClick={() => navigate(listHref)}
            >
              <Package data-icon="inline-start" />
              <span className="hidden sm:inline">All Products</span>
            </Button>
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
      >
        {bundle.categories.length > 0 && (
          <Select
            value={categoryFilter}
            onValueChange={(v) => setCategoryFilter(v ?? "all")}
          >
            <SelectTrigger size="sm" className="w-40 bg-card">
              <SelectValue>
                {categoryFilter === "all"
                  ? "All Categories"
                  : (categoryMap.get(Number(categoryFilter))?.name ??
                    "Category")}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {bundle.categories.map((c) => (
                <SelectItem key={c.id} value={String(c.id)}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </SectionPageHeader>

      {!isLoading && bundle.products.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Package />
            </EmptyMedia>
            <EmptyTitle>No products yet</EmptyTitle>
            <EmptyDescription>
              Add your first product to unlock catalog valuation, margin charts,
              and health insights.
            </EmptyDescription>
          </EmptyHeader>
          {canCreate && (
            <EmptyContent>
              <Button type="button" size="sm" onClick={openCreate}>
                <Plus data-icon="inline-start" />
                Add Product
              </Button>
            </EmptyContent>
          )}
        </Empty>
      ) : (
        <>
          {/* Section 1A: Catalog & Valuation KPI Cards */}
          <div
            className={
              canViewCost
                ? "grid grid-cols-2 gap-3 sm:gap-3.5 lg:grid-cols-3 2xl:grid-cols-6"
                : "grid grid-cols-2 gap-3 sm:gap-3.5 lg:grid-cols-4"
            }
          >
            <Card className="relative gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]">
              <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  Total Products
                </CardTitle>
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-500/10 text-slate-600 dark:text-slate-300 sm:size-8">
                  <Package className="size-3.5 sm:size-4" />
                </span>
              </CardHeader>
              <CardContent className="relative z-10">
                {isLoading ? (
                  <Skeleton className="h-6 w-16 sm:h-7 sm:w-20" />
                ) : (
                  <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                    {scopedBundle.products.length}
                  </div>
                )}
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
                  {stats.activeCount} active · {stats.draftCount} draft
                </p>
              </CardContent>
              {!isLoading && (
                <CardSparkline
                  values={sparklines.products}
                  color="var(--chart-1)"
                />
              )}
            </Card>

            <Card className="relative gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]">
              <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  Variants &amp; SKUs
                </CardTitle>
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sky-500/12 text-sky-600 dark:text-sky-400 sm:size-8">
                  <Layers className="size-3.5 sm:size-4" />
                </span>
              </CardHeader>
              <CardContent className="relative z-10">
                {isLoading ? (
                  <Skeleton className="h-6 w-16 sm:h-7 sm:w-20" />
                ) : (
                  <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                    {scopedBundle.variants.length}
                  </div>
                )}
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
                  {stats.multiVariantProducts} multi-variant ·{" "}
                  {stats.singleVariantProducts} single
                </p>
              </CardContent>
              {!isLoading && (
                <CardSparkline
                  values={sparklines.variants}
                  color="var(--chart-4)"
                />
              )}
            </Card>

            {canViewCost && (
              <Card className="relative gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]">
                <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
                  <CardTitle className="text-xs font-medium text-muted-foreground">
                    Catalog Cost Value
                  </CardTitle>
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-500/12 text-amber-600 dark:text-amber-400 sm:size-8">
                    <Warehouse className="size-3.5 sm:size-4" />
                  </span>
                </CardHeader>
                <CardContent className="relative z-10">
                  {isLoading ? (
                    <Skeleton className="h-6 w-20 sm:h-7 sm:w-24" />
                  ) : (
                    <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                      {formatMoney(stockSummary.totalCostValue, currency)}
                    </div>
                  )}
                  <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
                    {stockSummary.totalUnits} units in {branch.name}
                  </p>
                </CardContent>
                {!isLoading && (
                  <CardSparkline
                    values={sparklines.costValue}
                    color="var(--chart-3)"
                  />
                )}
              </Card>
            )}

            <Card className="relative gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]">
              <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  Catalog Retail Value
                </CardTitle>
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 sm:size-8">
                  <Sparkles className="size-3.5 sm:size-4" />
                </span>
              </CardHeader>
              <CardContent className="relative z-10">
                {isLoading ? (
                  <Skeleton className="h-6 w-20 sm:h-7 sm:w-24" />
                ) : (
                  <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                    {formatMoney(stockSummary.totalRetailValue, currency)}
                  </div>
                )}
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
                  {canViewCost
                    ? `Est. profit ${formatMoney(stockSummary.totalRetailValue - stockSummary.totalCostValue, currency)}`
                    : `${stockSummary.totalUnits} units in ${branch.name}`}
                </p>
              </CardContent>
              {!isLoading && (
                <CardSparkline
                  values={sparklines.retailValue}
                  color="var(--chart-2)"
                />
              )}
            </Card>

            <Card className="relative gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]">
              <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  Avg Selling Price
                </CardTitle>
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-violet-500/12 text-violet-600 dark:text-violet-400 sm:size-8">
                  <Tag className="size-3.5 sm:size-4" />
                </span>
              </CardHeader>
              <CardContent className="relative z-10">
                {isLoading ? (
                  <Skeleton className="h-6 w-20 sm:h-7 sm:w-24" />
                ) : (
                  <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                    {formatMoney(stats.avgSellingPrice, currency)}
                  </div>
                )}
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
                  {canViewCost
                    ? `Avg cost ${formatMoney(stats.avgCostPrice, currency)}`
                    : "Catalog selling average"}
                </p>
              </CardContent>
              {!isLoading && (
                <CardSparkline
                  values={sparklines.sellingPrice}
                  color="var(--chart-4)"
                />
              )}
            </Card>

            {canViewCost && (
              <Card className="relative gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]">
                <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
                  <CardTitle className="text-xs font-medium text-muted-foreground">
                    Avg Gross Margin
                  </CardTitle>
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 sm:size-8">
                    <TrendingUp className="size-3.5 sm:size-4" />
                  </span>
                </CardHeader>
                <CardContent className="relative z-10">
                  {isLoading ? (
                    <Skeleton className="h-6 w-16 sm:h-7 sm:w-20" />
                  ) : (
                    <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                      {stats.avgMarginPct.toFixed(1)}%
                    </div>
                  )}
                  <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
                    +{formatMoney(stats.avgProfit, currency)} avg / unit
                  </p>
                </CardContent>
                {!isLoading && (
                  <CardSparkline
                    values={sparklines.margin}
                    color="var(--chart-2)"
                  />
                )}
              </Card>
            )}
          </div>

          {/* Section 1B: 4 Operational & Catalog Health Cards (Click to Inspect) */}
          <div className="grid grid-cols-2 gap-3 sm:gap-3.5 lg:grid-cols-4">
            <Card
              role="button"
              tabIndex={0}
              onClick={() => jumpToTab("attention")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  jumpToTab("attention");
                }
              }}
              className="cursor-pointer gap-1.5 [--card-spacing:--spacing(3.5)] transition-colors hover:ring-foreground/15 sm:gap-2 sm:[--card-spacing:--spacing(5)]"
            >
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  Needs Attention
                </CardTitle>
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-500/12 text-amber-600 dark:text-amber-400 sm:size-8">
                  <AlertTriangle className="size-3.5 sm:size-4" />
                </span>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-6 w-12 sm:h-7 sm:w-14" />
                ) : (
                  <div className="font-mono text-xl font-semibold sm:text-2xl">
                    {incompleteProducts.length}
                  </div>
                )}
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
                  Missing photo, category, SKU, or price
                </p>
              </CardContent>
            </Card>

            <Card
              role="button"
              tabIndex={0}
              onClick={() => jumpToTab("attention")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  jumpToTab("attention");
                }
              }}
              className="cursor-pointer gap-1.5 [--card-spacing:--spacing(3.5)] transition-colors hover:ring-foreground/15 sm:gap-2 sm:[--card-spacing:--spacing(5)]"
            >
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  Missing Photos
                </CardTitle>
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-400 sm:size-8">
                  <ImageOff className="size-3.5 sm:size-4" />
                </span>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-6 w-12 sm:h-7 sm:w-14" />
                ) : (
                  <div className="font-mono text-xl font-semibold sm:text-2xl">
                    {stats.missingThumbnailCount}
                  </div>
                )}
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
                  Products without thumbnail image
                </p>
              </CardContent>
            </Card>

            <Card
              role="button"
              tabIndex={0}
              onClick={() => jumpToTab("attention")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  jumpToTab("attention");
                }
              }}
              className="cursor-pointer gap-1.5 [--card-spacing:--spacing(3.5)] transition-colors hover:ring-foreground/15 sm:gap-2 sm:[--card-spacing:--spacing(5)]"
            >
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  Zero / Unset Price
                </CardTitle>
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-orange-500/12 text-orange-600 dark:text-orange-400 sm:size-8">
                  <DollarSign className="size-3.5 sm:size-4" />
                </span>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-6 w-12 sm:h-7 sm:w-14" />
                ) : (
                  <div className="font-mono text-xl font-semibold sm:text-2xl">
                    {stats.zeroPriceProductCount}
                  </div>
                )}
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
                  Items missing a valid selling price
                </p>
              </CardContent>
            </Card>

            <Card
              role="button"
              tabIndex={0}
              onClick={() => jumpToTab("draft_archived")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  jumpToTab("draft_archived");
                }
              }}
              className="cursor-pointer gap-1.5 [--card-spacing:--spacing(3.5)] transition-colors hover:ring-foreground/15 sm:gap-2 sm:[--card-spacing:--spacing(5)]"
            >
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  Draft &amp; Archived
                </CardTitle>
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-purple-500/12 text-purple-600 dark:text-purple-400 sm:size-8">
                  <Archive className="size-3.5 sm:size-4" />
                </span>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-6 w-12 sm:h-7 sm:w-14" />
                ) : (
                  <div className="font-mono text-xl font-semibold sm:text-2xl">
                    {stats.draftCount + stats.archivedCount}
                  </div>
                )}
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
                  {stats.draftCount} draft · {stats.archivedCount} archived
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Section 2: 2x2 Grid of 4 Informative Charts */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Chart 1: Products by Category */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-sm font-medium">
                    Products by Category
                  </CardTitle>
                  <CardDescription>
                    Distribution across {bundle.categories.length} categories
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 gap-1 px-2 text-xs text-muted-foreground"
                  onClick={() => navigate(`${baseHref}/categories`)}
                >
                  Categories
                  <ArrowRight className="size-3" />
                </Button>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-[220px] w-full rounded-lg" />
                ) : categoryChartData.length === 0 ? (
                  <div className="flex h-[220px] items-center justify-center text-xs text-muted-foreground">
                    No category distribution to chart yet.
                  </div>
                ) : (
                  <ChartContainer
                    config={CATEGORY_CHART_CONFIG}
                    className="h-[220px] w-full"
                  >
                    <BarChart data={categoryChartData}>
                      <CartesianGrid vertical={false} />
                      <XAxis
                        dataKey="label"
                        tickLine={false}
                        axisLine={false}
                        fontSize={11}
                      />
                      <YAxis
                        allowDecimals={false}
                        tickLine={false}
                        axisLine={false}
                        fontSize={12}
                      />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Bar
                        dataKey="count"
                        fill="var(--color-count)"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ChartContainer>
                )}
              </CardContent>
            </Card>

            {/* Chart 2: Category Avg Pricing */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-sm font-medium">
                    Avg Pricing by Category
                  </CardTitle>
                  <CardDescription>
                    {canViewCost
                      ? `Average selling vs cost price per category (${currency})`
                      : `Average selling price per category (${currency})`}
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 gap-1 px-2 text-xs text-muted-foreground"
                  onClick={() => navigate(listHref)}
                >
                  All Products
                  <ArrowRight className="size-3" />
                </Button>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-[220px] w-full rounded-lg" />
                ) : categoryChartData.every(
                    (c) => c.avgSell === 0 && (!canViewCost || c.avgCost === 0),
                  ) ? (
                  <div className="flex h-[220px] items-center justify-center text-xs text-muted-foreground">
                    Add pricing to compare category averages.
                  </div>
                ) : (
                  <ChartContainer
                    config={PRICING_CHART_CONFIG}
                    className="h-[220px] w-full"
                  >
                    <BarChart data={categoryChartData}>
                      <CartesianGrid vertical={false} />
                      <XAxis
                        dataKey="label"
                        tickLine={false}
                        axisLine={false}
                        fontSize={11}
                      />
                      <YAxis tickLine={false} axisLine={false} fontSize={12} />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <ChartLegend content={<ChartLegendContent />} />
                      {canViewCost && (
                        <Bar
                          dataKey="avgCost"
                          fill="var(--color-avgCost)"
                          radius={[4, 4, 0, 0]}
                        />
                      )}
                      <Bar
                        dataKey="avgSell"
                        fill="var(--color-avgSell)"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ChartContainer>
                )}
              </CardContent>
            </Card>

            {/* Chart 3: Catalog Mix Donut */}
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm font-medium">
                    Catalog Mix
                  </CardTitle>
                  <CardDescription>
                    Breakdown by publishing status and product type
                  </CardDescription>
                </div>
                <Tabs
                  value={mixTab}
                  onValueChange={(v) => setMixTab(v as "status" | "type")}
                >
                  <TabsList className="h-7">
                    <TabsTrigger value="status" className="px-2.5 text-xs">
                      Status
                    </TabsTrigger>
                    <TabsTrigger value="type" className="px-2.5 text-xs">
                      Type
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-[220px] w-full rounded-lg" />
                ) : mixChartData.length === 0 ? (
                  <div className="flex h-[220px] items-center justify-center text-xs text-muted-foreground">
                    No catalog mix data available.
                  </div>
                ) : (
                  <ChartContainer
                    config={MIX_CHART_CONFIG}
                    className="h-[220px] w-full"
                  >
                    <PieChart>
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Pie
                        data={mixChartData}
                        dataKey="value"
                        nameKey="label"
                        innerRadius={48}
                        outerRadius={80}
                        paddingAngle={3}
                      >
                        {mixChartData.map((entry) => (
                          <Cell key={entry.key} fill={entry.fill} />
                        ))}
                        <LabelList
                          dataKey="value"
                          position="outside"
                          fontSize={11}
                        />
                      </Pie>
                      <ChartLegend
                        content={<ChartLegendContent nameKey="key" />}
                      />
                    </PieChart>
                  </ChartContainer>
                )}
              </CardContent>
            </Card>

            {/* Chart 4: Top Brands */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-sm font-medium">
                    Top Brands
                  </CardTitle>
                  <CardDescription>
                    Products distributed across {bundle.brands.length} brands
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 gap-1 px-2 text-xs text-muted-foreground"
                  onClick={() => navigate(`${baseHref}/brands`)}
                >
                  Brands
                  <ArrowRight className="size-3" />
                </Button>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-[220px] w-full rounded-lg" />
                ) : brandChartData.length === 0 ? (
                  <div className="flex h-[220px] items-center justify-center text-xs text-muted-foreground">
                    Assign brands to products to see brand distribution.
                  </div>
                ) : (
                  <ChartContainer
                    config={BRAND_CHART_CONFIG}
                    className="h-[220px] w-full"
                  >
                    <BarChart data={brandChartData}>
                      <CartesianGrid vertical={false} />
                      <XAxis
                        dataKey="label"
                        tickLine={false}
                        axisLine={false}
                        fontSize={11}
                      />
                      <YAxis
                        allowDecimals={false}
                        tickLine={false}
                        axisLine={false}
                        fontSize={12}
                      />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Bar
                        dataKey="count"
                        fill="var(--color-count)"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ChartContainer>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Section 3: Clean Single Tabbed Inspection Table */}
          <Card ref={tableSectionRef} className="gap-0 pb-0">
            <CardHeader className="flex flex-col items-stretch justify-between gap-2.5 border-b pb-3 sm:flex-row sm:items-center">
              <Tabs
                value={overviewTab}
                onValueChange={(v) => setOverviewTab(v as OverviewTab)}
                className="min-w-0 flex-1"
              >
                <TabsList variant="line">
                  <TabsTrigger value="attention" className="px-3">
                    Needs Attention ({incompleteProducts.length})
                  </TabsTrigger>
                  <TabsTrigger value="recent" className="px-3">
                    Recently Added ({recentProducts.length})
                  </TabsTrigger>
                  {canViewCost && (
                    <TabsTrigger value="top_margin" className="px-3">
                      Highest Margin ({topMarginProducts.length})
                    </TabsTrigger>
                  )}
                  <TabsTrigger value="top_stock" className="px-3">
                    Top Stock Value ({topStockProducts.length})
                  </TabsTrigger>
                  <TabsTrigger value="draft_archived" className="px-3">
                    Draft &amp; Archived ({draftArchivedProducts.length})
                  </TabsTrigger>
                </TabsList>
              </Tabs>

              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 shrink-0 self-end gap-1 px-2 text-xs text-muted-foreground sm:self-auto"
                onClick={() => navigate(tabMoreHref)}
              >
                {tabMoreLabel}
                <ArrowRight className="size-3" />
              </Button>
            </CardHeader>

            <CardContent className="px-0">
              {isLoading ? (
                <div className="flex flex-col gap-3 p-5">
                  {Array.from({ length: 5 }, (_, i) => (
                    <Skeleton key={i} className="h-10 w-full rounded-md" />
                  ))}
                </div>
              ) : overviewTab === "attention" ? (
                incompleteProducts.length === 0 ? (
                  <Empty className="py-10">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <CheckCircle2 />
                      </EmptyMedia>
                      <EmptyTitle>Catalog data is healthy</EmptyTitle>
                      <EmptyDescription>
                        All products have photos, categories, SKUs, and valid
                        selling prices.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <Table className="[&_th:first-child]:pl-5 [&_td:first-child]:pl-5 [&_th:last-child]:pr-5 [&_td:last-child]:pr-5">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Product</TableHead>
                        <TableHead>Issues</TableHead>
                        <TableHead>Variants</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {incompleteProducts
                        .slice(0, 10)
                        .map(({ product, vars, issues }) => (
                          <TableRow key={product.id}>
                            <TableCell>
                              <div className="flex items-center gap-2.5">
                                <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted/40">
                                  {product.thumbnail ? (
                                    <img
                                      src={product.thumbnail}
                                      alt={product.name}
                                      className="size-full object-cover"
                                    />
                                  ) : (
                                    <Package className="size-3.5 text-muted-foreground" />
                                  )}
                                </div>
                                <div className="flex flex-col">
                                  <span className="font-medium">
                                    {product.name}
                                  </span>
                                  <span className="text-xs text-muted-foreground">
                                    {product.categoryId
                                      ? (categoryMap.get(product.categoryId)
                                          ?.name ?? "Uncategorized")
                                      : "Uncategorized"}
                                  </span>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-1">
                                {issues.map((issue) => (
                                  <Badge key={issue} variant="warning">
                                    {ISSUE_LABELS[issue]}
                                  </Badge>
                                ))}
                              </div>
                            </TableCell>
                            <TableCell className="font-mono text-xs text-muted-foreground">
                              {Math.max(1, vars.length)}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={STATUS_BADGE_VARIANT[product.status]}
                                className="capitalize"
                              >
                                {product.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => openEdit(product)}
                              >
                                {canEdit ? "Fix" : "View"}
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                )
              ) : overviewTab === "recent" ? (
                recentProducts.length === 0 ? (
                  <Empty className="py-10">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <Package />
                      </EmptyMedia>
                      <EmptyTitle>No products added yet</EmptyTitle>
                      <EmptyDescription>
                        New products added to your catalog will appear here.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <Table className="[&_th:first-child]:pl-5 [&_td:first-child]:pl-5 [&_th:last-child]:pr-5 [&_td:last-child]:pr-5">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Product</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Selling Price</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {recentProducts.map((product) => {
                        const vars =
                          stats.variantsByProduct.get(product.id) ?? [];
                        const firstVar = vars[0];
                        return (
                          <TableRow key={product.id}>
                            <TableCell>
                              <div className="flex items-center gap-2.5">
                                <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted/40">
                                  {product.thumbnail ? (
                                    <img
                                      src={product.thumbnail}
                                      alt={product.name}
                                      className="size-full object-cover"
                                    />
                                  ) : (
                                    <Package className="size-3.5 text-muted-foreground" />
                                  )}
                                </div>
                                <div className="flex flex-col">
                                  <span className="font-medium">
                                    {product.name}
                                  </span>
                                  <span className="text-xs text-muted-foreground">
                                    {product.hasVariants
                                      ? `${vars.length} variants`
                                      : firstVar?.sku || "Single SKU"}
                                  </span>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {product.categoryId
                                ? (categoryMap.get(product.categoryId)?.name ??
                                  "Uncategorized")
                                : "Uncategorized"}
                            </TableCell>
                            <TableCell className="font-mono text-xs font-medium">
                              {firstVar
                                ? formatMoney(firstVar.sellingPrice, currency)
                                : "—"}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={STATUS_BADGE_VARIANT[product.status]}
                                className="capitalize"
                              >
                                {product.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => openEdit(product)}
                              >
                                {canEdit ? "Edit" : "View"}
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )
              ) : overviewTab === "top_margin" ? (
                topMarginProducts.length === 0 ? (
                  <Empty className="py-10">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <TrendingUp />
                      </EmptyMedia>
                      <EmptyTitle>No priced products yet</EmptyTitle>
                      <EmptyDescription>
                        Add cost and selling prices to see profit margin
                        leaders.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <Table className="[&_th:first-child]:pl-5 [&_td:first-child]:pl-5 [&_th:last-child]:pr-5 [&_td:last-child]:pr-5">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Product</TableHead>
                        <TableHead>Avg Cost</TableHead>
                        <TableHead>Avg Selling</TableHead>
                        <TableHead>Profit / Unit</TableHead>
                        <TableHead className="text-right">Margin</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {topMarginProducts.map(
                        ({ product, avgCost, avgSell, profit, marginPct }) => (
                          <TableRow key={product.id}>
                            <TableCell className="font-medium">
                              {product.name}
                            </TableCell>
                            <TableCell className="font-mono text-xs text-muted-foreground">
                              {formatMoney(avgCost, currency)}
                            </TableCell>
                            <TableCell className="font-mono text-xs font-medium">
                              {formatMoney(avgSell, currency)}
                            </TableCell>
                            <TableCell className="font-mono text-xs text-emerald-600 dark:text-emerald-400">
                              +{formatMoney(profit, currency)}
                            </TableCell>
                            <TableCell className="text-right">
                              <Badge
                                variant={
                                  marginPct >= 30
                                    ? "success"
                                    : marginPct >= 10
                                      ? "secondary"
                                      : "warning"
                                }
                                className="font-mono"
                              >
                                {marginPct.toFixed(1)}%
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ),
                      )}
                    </TableBody>
                  </Table>
                )
              ) : overviewTab === "top_stock" ? (
                topStockProducts.length === 0 ? (
                  <Empty className="py-10">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <Warehouse />
                      </EmptyMedia>
                      <EmptyTitle>
                        No stocked products in {branch.name}
                      </EmptyTitle>
                      <EmptyDescription>
                        Add stock in Inventory to view per-product stock
                        valuation here.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <Table className="[&_th:first-child]:pl-5 [&_td:first-child]:pl-5 [&_th:last-child]:pr-5 [&_td:last-child]:pr-5">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Product</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>On Hand</TableHead>
                        {canViewCost && <TableHead>Cost Value</TableHead>}
                        <TableHead className="text-right">
                          Retail Value
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {topStockProducts.map(
                        ({ product, qty, costValue, retailValue }) => {
                          const unit = product.unitId
                            ? (unitMap.get(product.unitId)?.shortName ?? "pcs")
                            : "pcs";
                          return (
                            <TableRow key={product.id}>
                              <TableCell className="font-medium">
                                {product.name}
                              </TableCell>
                              <TableCell className="text-sm text-muted-foreground">
                                {product.categoryId
                                  ? (categoryMap.get(product.categoryId)
                                      ?.name ?? "Uncategorized")
                                  : "Uncategorized"}
                              </TableCell>
                              <TableCell className="font-mono text-xs">
                                {qty} {unit}
                              </TableCell>
                              {canViewCost && (
                                <TableCell className="font-mono text-xs font-medium">
                                  {formatMoney(costValue, currency)}
                                </TableCell>
                              )}
                              <TableCell className="text-right font-mono text-xs font-medium text-emerald-600 dark:text-emerald-400">
                                {formatMoney(retailValue, currency)}
                              </TableCell>
                            </TableRow>
                          );
                        },
                      )}
                    </TableBody>
                  </Table>
                )
              ) : draftArchivedProducts.length === 0 ? (
                <Empty className="py-10">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <Clock />
                    </EmptyMedia>
                    <EmptyTitle>No draft or archived products</EmptyTitle>
                    <EmptyDescription>
                      Every product in this catalog scope is currently active.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <Table className="[&_th:first-child]:pl-5 [&_td:first-child]:pl-5 [&_th:last-child]:pr-5 [&_td:last-child]:pr-5">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Variants</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {draftArchivedProducts.map((product) => {
                      const vars =
                        stats.variantsByProduct.get(product.id) ?? [];
                      return (
                        <TableRow key={product.id}>
                          <TableCell className="font-medium">
                            {product.name}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {product.categoryId
                              ? (categoryMap.get(product.categoryId)?.name ??
                                "Uncategorized")
                              : "Uncategorized"}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {Math.max(1, vars.length)}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={STATUS_BADGE_VARIANT[product.status]}
                              className="capitalize"
                            >
                              {product.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => openEdit(product)}
                            >
                              {canEdit ? "Edit" : "View"}
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}

      <ProductDrawer
        open={drawerOpen}
        mode={drawerMode}
        orgId={org.id}
        userId={user.id}
        currency={currency}
        product={editingProduct}
        variants={
          editingProduct
            ? (allVariantsByProduct.get(editingProduct.id) ?? [])
            : []
        }
        categories={meta.categories}
        brands={meta.brands}
        units={meta.units}
        attributes={meta.attributes}
        readOnly={drawerMode === "edit" && Boolean(editingProduct && !canEdit)}
        onOpenChange={setDrawerOpen}
        onSaved={handleSaved}
        onAttributeCreated={() => reloadMeta()}
        onMetaCreated={() => reloadMeta()}
      />
    </div>
  );
}
