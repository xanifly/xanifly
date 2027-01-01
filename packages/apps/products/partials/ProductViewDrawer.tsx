import {
  Box,
  Layers,
  Package,
  Pencil,
  Printer,
  Tag,
} from "lucide-react";
import { navigate } from "xanix";
import { Drawer, orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  sanitizeBasicHtml,
  ScrollArea,
  Skeleton,
} from "xanos/ui";
import {
  computeDiscountPct,
  computeVariantMargin,
  type ProductBrandRow,
  type ProductCategoryRow,
  type ProductRow,
  type ProductUnitRow,
  type ProductVariantRow,
} from "../lib/productUtils";

type ProductViewDrawerProps = {
  loading?: boolean;
  product: ProductRow | null;
  variants: ProductVariantRow[];
  categories: ProductCategoryRow[];
  brands: ProductBrandRow[];
  units: ProductUnitRow[];
  currency: string;
  canEdit?: boolean;
  onClose: () => void;
};

function formatCurrency(amount: number, currency: string): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "BDT",
      maximumFractionDigits: safe % 1 === 0 ? 0 : 2,
    }).format(safe);
  } catch {
    return `${currency || "BDT"} ${safe.toLocaleString()}`;
  }
}

export function ProductViewDrawer({
  loading = false,
  product,
  variants,
  categories,
  brands,
  units,
  currency,
  canEdit = false,
  onClose,
}: ProductViewDrawerProps) {
  const workspace = useUserBranchWorkspace();
  const hasInventoryApp = Boolean(
    workspace?.org.installedApps.includes("inventory"),
  );
  if (loading) {
    return (
      <div className="flex h-full min-h-0 flex-1 flex-col gap-5 p-6">
        <div className="flex items-start gap-4">
          <Skeleton className="size-20 shrink-0 rounded-2xl" />
          <div className="flex-1 space-y-2 pt-1">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-3.5 w-32" />
            <div className="flex gap-1.5 pt-1">
              <Skeleton className="h-5 w-16 rounded-full" />
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Skeleton className="h-20 rounded-xl" />
          <Skeleton className="h-20 rounded-xl" />
        </div>
        <div className="space-y-2.5">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-14 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="flex h-full flex-1 flex-col items-center justify-center px-6 py-12 text-center">
        <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
          <Package className="size-6" />
        </div>
        <div className="text-sm font-semibold">Product not found</div>
        <p className="mt-1 max-w-xs text-xs text-muted-foreground">
          This product may have been removed or is not available in your catalog.
        </p>
        <Button variant="outline" size="sm" className="mt-4" onClick={onClose}>
          Close
        </Button>
      </div>
    );
  }

  const category = product.categoryId
    ? categories.find((c) => c.id === product.categoryId)
    : null;
  const brand = product.brandId
    ? brands.find((b) => b.id === product.brandId)
    : null;
  const unit = product.unitId
    ? units.find((u) => u.id === product.unitId)
    : null;

  const activeVariants = variants.length > 0 ? variants : [];
  const defaultVariant =
    activeVariants.find((v) => v.isDefault) ?? activeVariants[0] ?? null;

  const prices = activeVariants.map((v) => v.sellingPrice);
  const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
  const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;
  const priceLabel =
    prices.length === 0
      ? "—"
      : minPrice === maxPrice
        ? formatCurrency(minPrice, currency)
        : `${formatCurrency(minPrice, currency)} – ${formatCurrency(maxPrice, currency)}`;

  const statusTone =
    product.status === "active"
      ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
      : product.status === "draft"
        ? "bg-amber-500/12 text-amber-700 dark:text-amber-400"
        : "bg-muted text-muted-foreground";

  const margin = defaultVariant
    ? computeVariantMargin(defaultVariant.costPrice, defaultVariant.sellingPrice)
    : null;
  const discountPct = defaultVariant
    ? computeDiscountPct(defaultVariant.sellingPrice, defaultVariant.regularPrice)
    : null;

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <ScrollArea className="min-h-0 flex-1 px-6 py-5">
        <div className="flex flex-col gap-5">
          {/* Header Hero */}
          <div className="flex items-start gap-4">
            <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border/60 bg-muted">
              {product.thumbnail ? (
                <img
                  src={product.thumbnail}
                  alt={product.name}
                  className="size-full object-cover"
                />
              ) : (
                <Package className="size-8 text-muted-foreground/60" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold leading-snug tracking-tight">
                  {product.name}
                </h2>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold capitalize ${statusTone}`}
                >
                  {product.status}
                </span>
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <Badge variant="outline" className="h-5 px-2 text-[10.5px] capitalize">
                  {product.productType}
                </Badge>
                {category && (
                  <Badge variant="secondary" className="h-5 px-2 text-[10.5px]">
                    {category.name}
                  </Badge>
                )}
                {brand && (
                  <Badge variant="secondary" className="h-5 px-2 text-[10.5px]">
                    {brand.name}
                  </Badge>
                )}
                {unit && (
                  <span className="text-[11px] text-muted-foreground">
                    Unit: {unit.shortName}
                  </span>
                )}
              </div>

              {product.shortDescription && (
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  {product.shortDescription}
                </p>
              )}
            </div>
          </div>

          {/* Pricing & Info KPI Cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-2 rounded-xl border border-border/60 bg-gradient-to-br from-emerald-500/[0.06] to-transparent p-3.5">
              <span className="text-[11px] font-medium text-muted-foreground">
                Selling Price
              </span>
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="text-[18px] font-bold leading-none tabular-nums tracking-tight">
                  {priceLabel}
                </span>
                {discountPct !== null && (
                  <span className="rounded-md bg-rose-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                    -{discountPct}%
                  </span>
                )}
              </div>
              {defaultVariant?.regularPrice &&
                defaultVariant.regularPrice > defaultVariant.sellingPrice && (
                  <span className="text-[11px] text-muted-foreground line-through tabular-nums">
                    {formatCurrency(defaultVariant.regularPrice, currency)}
                  </span>
                )}
            </div>

            <div className="flex flex-col gap-2 rounded-xl border border-border/60 bg-gradient-to-br from-blue-500/[0.06] to-transparent p-3.5">
              <span className="text-[11px] font-medium text-muted-foreground">
                Cost &amp; Margin
              </span>
              <div className="text-[18px] font-bold leading-none tabular-nums tracking-tight">
                {defaultVariant
                  ? formatCurrency(defaultVariant.costPrice, currency)
                  : "—"}
              </div>
              {margin && defaultVariant && defaultVariant.sellingPrice > 0 && (
                <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {margin.marginPct}% margin ({formatCurrency(margin.profit, currency)})
                </span>
              )}
            </div>
          </div>

          {/* Meta details */}
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-card px-3 py-2.5">
              <Box className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="text-muted-foreground">Inventory:</span>
              <span className="ml-auto font-medium">
                {product.trackInventory ? "Tracked" : "Untracked"}
              </span>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-card px-3 py-2.5">
              <Layers className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="text-muted-foreground">Tax Rate:</span>
              <span className="ml-auto font-medium tabular-nums">
                {product.taxRate}%
              </span>
            </div>
          </div>

          {/* Variants */}
          {activeVariants.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Variants ({activeVariants.length})
                </h3>
              </div>
              <div className="flex flex-col gap-2">
                {activeVariants.map((variant) => {
                  const vDiscount = computeDiscountPct(
                    variant.sellingPrice,
                    variant.regularPrice,
                  );
                  return (
                    <div
                      key={variant.id}
                      className="flex items-center gap-3 rounded-xl border border-border/60 bg-card px-3.5 py-2.5"
                    >
                      {variant.image ? (
                        <img
                          src={variant.image}
                          alt={variant.title}
                          className="size-10 shrink-0 rounded-lg border border-border/60 object-cover"
                        />
                      ) : (
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                          <Package className="size-4" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-[13px] font-medium">
                            {variant.title}
                          </span>
                          {variant.status !== "active" && (
                            <span className="rounded bg-muted px-1.5 py-0 text-[10px] font-medium capitalize text-muted-foreground">
                              {variant.status}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
                          {variant.sku && (
                            <span className="font-mono">SKU: {variant.sku}</span>
                          )}
                          {variant.barcode && (
                            <span className="font-mono">
                              Bar: {variant.barcode}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="shrink-0 text-right tabular-nums">
                        <div className="text-[13px] font-semibold">
                          {formatCurrency(variant.sellingPrice, currency)}
                        </div>
                        <div className="text-[10.5px] text-muted-foreground">
                          Cost {formatCurrency(variant.costPrice, currency)}
                          {vDiscount !== null ? ` · -${vDiscount}%` : ""}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Full Description */}
          {product.description && (
            <div className="space-y-1.5 border-t pt-4">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Description
              </h3>
              {/<[a-z][\s\S]*>/i.test(product.description) ? (
                <div
                  className="text-xs leading-relaxed text-muted-foreground [&_a]:text-primary [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-4 [&_strong]:font-semibold [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:pl-4"
                  dangerouslySetInnerHTML={{
                    __html: sanitizeBasicHtml(product.description),
                  }}
                />
              ) : (
                <p className="whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
                  {product.description}
                </p>
              )}
            </div>
          )}

          {/* Tags */}
          {product.tags.length > 0 && (
            <div className="space-y-2 border-t pt-4">
              <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Tag className="size-3" />
                Tags
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {product.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Footer */}
      <div className="flex shrink-0 items-center justify-end gap-2 border-t bg-card px-6 py-3.5">
        <Button variant="outline" size="sm" onClick={onClose}>
          Close
        </Button>
        {hasInventoryApp && product.productType === "physical" && workspace && (
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => {
              onClose();
              const query = product.id ? `?product=${product.id}` : "";
              navigate(
                `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/inventory/labels${query}`,
              );
            }}
          >
            <Printer className="size-3.5" />
            Print Label
          </Button>
        )}
        {canEdit && (
          <Button
            size="sm"
            className="gap-1.5"
            onClick={() => {
              onClose();
              Drawer.open("products:edit", {
                product,
                variants: activeVariants,
              });
            }}
          >
            <Pencil className="size-3.5" />
            Edit Product
          </Button>
        )}
      </div>
    </div>
  );
}
