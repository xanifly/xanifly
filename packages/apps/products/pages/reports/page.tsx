import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  DollarSign,
  Layers,
  Package,
  TrendingUp,
} from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
import { Auth, orgBranchHref } from "xanos";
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
  Skeleton,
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
  fetchCatalogBundle,
  getProductHealthIssues,
  type CatalogBundle,
  type ProductHealthIssue,
} from "../../lib/catalogData";
import {
  formatMoney,
  type ProductRow,
  type ProductVariantRow,
} from "../../lib/productUtils";
import { ProductDrawer } from "../../partials/ProductDrawer";
import { productsPermission } from "../../permission";

const ISSUE_LABELS: Record<ProductHealthIssue, string> = {
  missing_thumbnail: "No photo",
  uncategorized: "No category",
  zero_price: "Zero price",
  missing_sku: "Missing SKU",
};

const CATEGORY_CHART_CONFIG = {
  count: {
    label: "Products",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig;

const BRAND_CHART_CONFIG = {
  count: {
    label: "Products",
    color: "var(--chart-4)",
  },
} satisfies ChartConfig;

const PRICING_CHART_CONFIG = {
  avgSell: {
    label: "Avg Selling",
    color: "var(--chart-1)",
  },
  avgCost: {
    label: "Avg Cost",
    color: "var(--chart-2)",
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

function shortLabel(input: string, max = 18): string {
  return input.length > max ? `${input.slice(0, max - 1)}…` : input;
}

export default function ProductReportsPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const canEdit = productsPermission.has("edit");

  const [mixTab, setMixTab] = useState<"status" | "type">("status");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductRow | null>(null);

  const {
    data: bundle,
    setData: setBundle,
    isLoading,
  } = useSync(async (): Promise<CatalogBundle> => {
    return fetchCatalogBundle(orgId);
  }, [orgId]);

  const data = bundle ?? EMPTY_CATALOG_BUNDLE;
  const stats = useMemo(() => computeCatalogStats(data), [data]);

  const categoryChartData = useMemo(() => {
    const groups = new Map<
      number | null,
      { name: string; count: number; sellSum: number; costSum: number; pricedCount: number }
    >();

    for (const c of data.categories) {
      groups.set(c.id, {
        name: c.name,
        count: 0,
        sellSum: 0,
        costSum: 0,
        pricedCount: 0,
      });
    }

    for (const p of data.products) {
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
        label: shortLabel(g.name, 18),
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
  }, [data.products, data.categories, stats.variantsByProduct]);

  const brandChartData = useMemo(() => {
    const counts = new Map<number | null, number>();
    for (const p of data.products) {
      counts.set(p.brandId, (counts.get(p.brandId) ?? 0) + 1);
    }
    const items: Array<{ name: string; label: string; count: number }> = [];
    for (const b of data.brands) {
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
  }, [data.products, data.brands]);

  const mixChartData = useMemo(() => {
    if (mixTab === "status") {
      return [
        {
          key: "active",
          name: "Active",
          value: stats.activeCount,
          fill: "var(--color-active)",
        },
        {
          key: "draft",
          name: "Draft",
          value: stats.draftCount,
          fill: "var(--color-draft)",
        },
        {
          key: "archived",
          name: "Archived",
          value: stats.archivedCount,
          fill: "var(--color-archived)",
        },
      ].filter((d) => d.value > 0);
    }
    return [
      {
        key: "physical",
        name: "Physical",
        value: stats.physicalCount,
        fill: "var(--color-physical)",
      },
      {
        key: "digital",
        name: "Digital",
        value: stats.digitalCount,
        fill: "var(--color-digital)",
      },
      {
        key: "service",
        name: "Service",
        value: stats.serviceCount,
        fill: "var(--color-service)",
      },
    ].filter((d) => d.value > 0);
  }, [mixTab, stats]);

  const topMarginProducts = useMemo(() => {
    return data.products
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
      .slice(0, 6);
  }, [data.products, stats.variantsByProduct]);

  const incompleteProducts = useMemo(() => {
    return data.products
      .map((product) => {
        const vars = stats.variantsByProduct.get(product.id) ?? [];
        const issues = getProductHealthIssues(product, vars);
        return issues.length > 0 ? { product, issues } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .slice(0, 6);
  }, [data.products, stats.variantsByProduct]);

  if (!workspace) return null;
  const { org, branch } = workspace;
  const listHref = `${orgBranchHref(org.oid, branch.bid)}/products`;

  const openProduct = (row: ProductRow) => {
    setEditingProduct(row);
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
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h1 className="text-lg font-semibold tracking-tight">
            Product Reports
          </h1>
          <p className="text-sm text-muted-foreground">
            Catalog distribution, pricing margins, and data health for{" "}
            {org.name}.
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => navigate(listHref)}
        >
          <ArrowLeft data-icon="inline-start" />
          All Products
        </Button>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24 rounded-xl" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-12">
            <Skeleton className="h-80 rounded-xl lg:col-span-7" />
            <Skeleton className="h-80 rounded-xl lg:col-span-5" />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-72 rounded-xl" />
            <Skeleton className="h-72 rounded-xl" />
          </div>
        </div>
      ) : data.products.length === 0 ? (
        <Empty className="border bg-card py-12">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Package />
            </EmptyMedia>
            <EmptyTitle>No catalog data yet</EmptyTitle>
            <EmptyDescription>
              Add products to view category charts, pricing margins, and catalog
              health analytics.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => navigate(listHref)}
            >
              Go to All Products
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <>
          {/* Row 1: Summary KPI Cards */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="gap-1.5 py-4 shadow-none">
              <CardHeader className="pb-0">
                <CardDescription className="flex items-center justify-between text-xs">
                  <span>Total Products</span>
                  <Package className="size-3.5" />
                </CardDescription>
                <CardTitle className="text-2xl font-semibold tabular-nums">
                  {data.products.length}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {stats.activeCount} active · {stats.draftCount} draft ·{" "}
                {stats.archivedCount} archived
              </CardContent>
            </Card>

            <Card className="gap-1.5 py-4 shadow-none">
              <CardHeader className="pb-0">
                <CardDescription className="flex items-center justify-between text-xs">
                  <span>Variants & SKUs</span>
                  <Layers className="size-3.5" />
                </CardDescription>
                <CardTitle className="text-2xl font-semibold tabular-nums">
                  {data.variants.length}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {stats.multiVariantProducts} multi-variant ·{" "}
                {stats.singleVariantProducts} single
              </CardContent>
            </Card>

            <Card className="gap-1.5 py-4 shadow-none">
              <CardHeader className="pb-0">
                <CardDescription className="flex items-center justify-between text-xs">
                  <span>Avg Selling Price</span>
                  <DollarSign className="size-3.5" />
                </CardDescription>
                <CardTitle className="font-mono text-2xl font-semibold tabular-nums">
                  {formatMoney(stats.avgSellingPrice, org.currency)}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Avg cost {formatMoney(stats.avgCostPrice, org.currency)}
              </CardContent>
            </Card>

            <Card className="gap-1.5 py-4 shadow-none">
              <CardHeader className="pb-0">
                <CardDescription className="flex items-center justify-between text-xs">
                  <span>Avg Gross Margin</span>
                  <TrendingUp className="size-3.5" />
                </CardDescription>
                <CardTitle className="text-2xl font-semibold tabular-nums">
                  {stats.avgMarginPct.toFixed(1)}%
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                +{formatMoney(stats.avgProfit, org.currency)} avg profit / unit
              </CardContent>
            </Card>
          </div>

          {/* Row 2: Category Bar Chart & Catalog Mix Donut Chart */}
          <div className="grid gap-4 lg:grid-cols-12">
            <Card className="shadow-none lg:col-span-7">
              <CardHeader>
                <CardTitle className="text-sm font-semibold">
                  Products by Category
                </CardTitle>
                <CardDescription className="text-xs">
                  Distribution across {data.categories.length} categories
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer
                  config={CATEGORY_CHART_CONFIG}
                  className="h-64 w-full aspect-auto"
                >
                  <BarChart
                    data={categoryChartData}
                    layout="vertical"
                    margin={{ left: 4, right: 28, top: 4, bottom: 4 }}
                  >
                    <CartesianGrid horizontal={false} />
                    <YAxis
                      dataKey="label"
                      type="category"
                      tickLine={false}
                      axisLine={false}
                      width={132}
                      tickMargin={8}
                    />
                    <XAxis type="number" hide />
                    <ChartTooltip
                      cursor={{ fill: "var(--muted)", opacity: 0.35 }}
                      content={
                        <ChartTooltipContent
                          labelKey="name"
                          indicator="line"
                        />
                      }
                    />
                    <Bar
                      dataKey="count"
                      fill="var(--color-count)"
                      radius={6}
                      barSize={20}
                    >
                      <LabelList
                        dataKey="count"
                        position="right"
                        className="fill-muted-foreground font-mono text-[11px]"
                      />
                    </Bar>
                  </BarChart>
                </ChartContainer>
              </CardContent>
            </Card>

            <Card className="shadow-none lg:col-span-5">
              <CardHeader className="flex-row items-start justify-between gap-2 space-y-0">
                <div className="flex flex-col gap-1">
                  <CardTitle className="text-sm font-semibold">
                    Catalog Mix
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Breakdown by {mixTab === "status" ? "status" : "type"}
                  </CardDescription>
                </div>

                <Tabs
                  value={mixTab}
                  onValueChange={(v) =>
                    setMixTab(v === "type" ? "type" : "status")
                  }
                >
                  <TabsList className="h-7">
                    <TabsTrigger value="status" className="px-2 text-xs">
                      Status
                    </TabsTrigger>
                    <TabsTrigger value="type" className="px-2 text-xs">
                      Type
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </CardHeader>
              <CardContent>
                <ChartContainer
                  config={MIX_CHART_CONFIG}
                  className="mx-auto h-64 w-full aspect-auto"
                >
                  <PieChart>
                    <ChartTooltip
                      cursor={false}
                      content={<ChartTooltipContent hideLabel />}
                    />
                    <Pie
                      data={mixChartData}
                      dataKey="value"
                      nameKey="key"
                      innerRadius={56}
                      outerRadius={84}
                      paddingAngle={3}
                      strokeWidth={2}
                    >
                      {mixChartData.map((entry) => (
                        <Cell key={entry.key} fill={entry.fill} />
                      ))}
                    </Pie>
                    <text
                      x="50%"
                      y="43%"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      className="fill-foreground text-2xl font-semibold tabular-nums"
                    >
                      {data.products.length}
                    </text>
                    <text
                      x="50%"
                      y="52%"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      className="fill-muted-foreground text-[11px]"
                    >
                      Products
                    </text>
                    <ChartLegend
                      content={<ChartLegendContent nameKey="key" />}
                    />
                  </PieChart>
                </ChartContainer>
              </CardContent>
            </Card>
          </div>

          {/* Row 3: Price vs Cost Comparison & Brand Distribution Charts */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="shadow-none">
              <CardHeader>
                <CardTitle className="text-sm font-semibold">
                  Avg Price vs Cost by Category ({org.currency})
                </CardTitle>
                <CardDescription className="text-xs">
                  Compare average selling price against cost across categories
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer
                  config={PRICING_CHART_CONFIG}
                  className="h-64 w-full aspect-auto"
                >
                  <BarChart
                    data={categoryChartData.slice(0, 6)}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid vertical={false} />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                      tickFormatter={(v: string) => shortLabel(v, 10)}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      width={44}
                      tickFormatter={(v: number) => `${v}`}
                    />
                    <ChartTooltip
                      cursor={{ fill: "var(--muted)", opacity: 0.35 }}
                      content={<ChartTooltipContent labelKey="name" />}
                    />
                    <ChartLegend content={<ChartLegendContent />} />
                    <Bar
                      dataKey="avgSell"
                      fill="var(--color-avgSell)"
                      radius={[5, 5, 0, 0]}
                    />
                    <Bar
                      dataKey="avgCost"
                      fill="var(--color-avgCost)"
                      radius={[5, 5, 0, 0]}
                    />
                  </BarChart>
                </ChartContainer>
              </CardContent>
            </Card>

            <Card className="shadow-none">
              <CardHeader>
                <CardTitle className="text-sm font-semibold">
                  Products by Brand
                </CardTitle>
                <CardDescription className="text-xs">
                  {data.brands.length} brands · {data.units.length} units ·{" "}
                  {stats.trackedCount} inventory-tracked
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer
                  config={BRAND_CHART_CONFIG}
                  className="h-64 w-full aspect-auto"
                >
                  <BarChart
                    data={brandChartData}
                    margin={{ top: 18, right: 8, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid vertical={false} />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      width={32}
                      allowDecimals={false}
                    />
                    <ChartTooltip
                      cursor={{ fill: "var(--muted)", opacity: 0.35 }}
                      content={
                        <ChartTooltipContent
                          labelKey="name"
                          indicator="line"
                        />
                      }
                    />
                    <Bar
                      dataKey="count"
                      fill="var(--color-count)"
                      radius={[6, 6, 0, 0]}
                      barSize={32}
                    >
                      <LabelList
                        dataKey="count"
                        position="top"
                        className="fill-muted-foreground font-mono text-[11px]"
                      />
                    </Bar>
                  </BarChart>
                </ChartContainer>
              </CardContent>
            </Card>
          </div>

          {/* Row 4: Actionable Lists (Top Margin & Catalog Health) */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="shadow-none">
              <CardHeader>
                <CardTitle className="text-sm font-semibold">
                  Top Margin Products
                </CardTitle>
                <CardDescription className="text-xs">
                  Highest gross profit percentage · Click a row to edit
                </CardDescription>
              </CardHeader>
              <CardContent>
                {topMarginProducts.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Set selling and cost prices to analyze product margins.
                  </p>
                ) : (
                  <div className="divide-y rounded-lg border">
                    {topMarginProducts.map(
                      ({ product, avgSell, profit, marginPct }) => (
                        <button
                          key={product.id}
                          type="button"
                          onClick={() => openProduct(product)}
                          className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-muted/30"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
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
                            <div className="flex min-w-0 flex-col">
                              <span className="truncate text-xs font-medium">
                                {product.name}
                              </span>
                              <span className="font-mono text-[11px] text-muted-foreground">
                                Sell {formatMoney(avgSell, org.currency)} · +
                                {formatMoney(profit, org.currency)}
                              </span>
                            </div>
                          </div>

                          <Badge
                            variant={marginPct >= 25 ? "success" : "secondary"}
                            className="shrink-0 font-mono text-[11px]"
                          >
                            {marginPct.toFixed(1)}%
                          </Badge>
                        </button>
                      ),
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="shadow-none">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                  {stats.attentionProductIds.size > 0 ? (
                    <AlertTriangle className="size-4 text-amber-500" />
                  ) : (
                    <CheckCircle2 className="size-4 text-emerald-500" />
                  )}
                  Catalog Health
                </CardTitle>
                <CardDescription className="text-xs">
                  {stats.attentionProductIds.size} items have missing or
                  incomplete fields
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                    <span className="text-muted-foreground">No photo</span>
                    <span className="font-mono font-medium">
                      {stats.missingThumbnailCount}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                    <span className="text-muted-foreground">Uncategorized</span>
                    <span className="font-mono font-medium">
                      {stats.uncategorizedCount}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                    <span className="text-muted-foreground">Zero price</span>
                    <span className="font-mono font-medium">
                      {stats.zeroPriceProductCount}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                    <span className="text-muted-foreground">Missing SKU</span>
                    <span className="font-mono font-medium">
                      {stats.missingSkuProductCount}
                    </span>
                  </div>
                </div>

                {incompleteProducts.length > 0 ? (
                  <div className="divide-y rounded-lg border">
                    {incompleteProducts.map(({ product, issues }) => (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => openProduct(product)}
                        className="flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left transition-colors hover:bg-muted/30"
                      >
                        <span className="truncate text-xs font-medium">
                          {product.name}
                        </span>
                        <div className="flex shrink-0 flex-wrap justify-end gap-1">
                          {issues.slice(0, 2).map((issue) => (
                            <Badge
                              key={issue}
                              variant="outline"
                              className="text-[10px] font-normal"
                            >
                              {ISSUE_LABELS[issue]}
                            </Badge>
                          ))}
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Every product has a thumbnail, category, SKU, and selling
                    price configured.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}

      <ProductDrawer
        open={drawerOpen}
        orgId={org.id}
        userId={user.id}
        currency={org.currency}
        product={editingProduct}
        variants={
          editingProduct
            ? (stats.variantsByProduct.get(editingProduct.id) ?? [])
            : []
        }
        categories={data.categories}
        brands={data.brands}
        units={data.units}
        readOnly={Boolean(editingProduct && !canEdit)}
        onOpenChange={setDrawerOpen}
        onSaved={handleSaved}
      />
    </div>
  );
}
