import { extractRelationId } from "xanos";
import { SupplierLinkModel } from "@xanos/suppliers/db";
import { WarrantyModel } from "@xanos/warranty/db";
import {
  ProductAttributeModel,
  ProductBrandModel,
  ProductCategoryModel,
  ProductModel,
  ProductUnitModel,
  ProductVariantModel,
} from "../db";
import {
  mapAttributeRow,
  mapBrandRow,
  mapCategoryRow,
  mapProductRow,
  mapUnitRow,
  mapVariantRow,
  type ProductAttributeRow,
  type ProductBrandRow,
  type ProductCategoryRow,
  type ProductRow,
  type ProductUnitRow,
  type ProductVariantRow,
} from "./productUtils";

export type CatalogBundle = {
  products: ProductRow[];
  variants: ProductVariantRow[];
  categories: ProductCategoryRow[];
  brands: ProductBrandRow[];
  units: ProductUnitRow[];
};

export const EMPTY_CATALOG_BUNDLE: CatalogBundle = {
  products: [],
  variants: [],
  categories: [],
  brands: [],
  units: [],
};

export async function fetchCatalogBundle(
  orgId: number,
): Promise<CatalogBundle> {
  if (!orgId) return EMPTY_CATALOG_BUNDLE;

  const [prodRaw, varRaw, catRaw, brandRaw, unitRaw] = await Promise.all([
    ProductModel.find({
      where: { organization: orgId },
      order: { id: "desc" },
    }),
    ProductVariantModel.find({
      where: { organization: orgId },
      order: { sortOrder: "asc", id: "asc" },
    }),
    ProductCategoryModel.find({
      where: { organization: orgId },
      order: { name: "asc" },
    }),
    ProductBrandModel.find({
      where: { organization: orgId },
      order: { name: "asc" },
    }),
    ProductUnitModel.find({
      where: { organization: orgId },
      order: { name: "asc" },
    }),
  ]);

  return {
    products: prodRaw.map(mapProductRow),
    variants: varRaw.map(mapVariantRow),
    categories: catRaw.map(mapCategoryRow),
    brands: brandRaw.map(mapBrandRow),
    units: unitRaw.map(mapUnitRow),
  };
}

export type ProductHealthIssue =
  | "missing_thumbnail"
  | "uncategorized"
  | "zero_price"
  | "missing_sku";

export function getProductHealthIssues(
  product: ProductRow,
  variants: readonly ProductVariantRow[],
): ProductHealthIssue[] {
  const issues: ProductHealthIssue[] = [];
  if (!product.thumbnail) issues.push("missing_thumbnail");
  if (!product.categoryId) issues.push("uncategorized");
  if (
    variants.length === 0 ||
    variants.some((v) => Number(v.sellingPrice) <= 0)
  ) {
    issues.push("zero_price");
  }
  if (variants.length === 0 || variants.some((v) => !v.sku?.trim())) {
    issues.push("missing_sku");
  }
  return issues;
}

export function computeCatalogStats(bundle: CatalogBundle) {
  const variantsByProduct = new Map<number, ProductVariantRow[]>();
  for (const v of bundle.variants) {
    const list = variantsByProduct.get(v.productId) ?? [];
    list.push(v);
    variantsByProduct.set(v.productId, list);
  }

  let activeCount = 0;
  let draftCount = 0;
  let archivedCount = 0;
  let multiVariantProducts = 0;
  let physicalCount = 0;
  let digitalCount = 0;
  let serviceCount = 0;
  let trackedCount = 0;

  let missingThumbnailCount = 0;
  let uncategorizedCount = 0;
  let zeroPriceProductCount = 0;
  let missingSkuProductCount = 0;
  const attentionProductIds = new Set<number>();

  for (const p of bundle.products) {
    if (p.status === "active") activeCount++;
    else if (p.status === "draft") draftCount++;
    else archivedCount++;

    if (p.hasVariants) multiVariantProducts++;
    if (p.productType === "physical") physicalCount++;
    else if (p.productType === "digital") digitalCount++;
    else serviceCount++;

    if (p.trackInventory) trackedCount++;

    const pVars = variantsByProduct.get(p.id) ?? [];
    const issues = getProductHealthIssues(p, pVars);
    if (issues.length > 0) attentionProductIds.add(p.id);
    if (issues.includes("missing_thumbnail")) missingThumbnailCount++;
    if (issues.includes("uncategorized")) uncategorizedCount++;
    if (issues.includes("zero_price")) zeroPriceProductCount++;
    if (issues.includes("missing_sku")) missingSkuProductCount++;
  }

  const pricedVariants = bundle.variants.filter((v) => v.sellingPrice > 0);
  const avgSellingPrice =
    pricedVariants.length > 0
      ? pricedVariants.reduce((sum, v) => sum + v.sellingPrice, 0) /
        pricedVariants.length
      : 0;
  const avgCostPrice =
    pricedVariants.length > 0
      ? pricedVariants.reduce((sum, v) => sum + v.costPrice, 0) /
        pricedVariants.length
      : 0;
  const avgProfit = avgSellingPrice - avgCostPrice;
  const avgMarginPct =
    avgSellingPrice > 0 ? (avgProfit / avgSellingPrice) * 100 : 0;

  const missingBarcodeCount = bundle.variants.filter(
    (v) => !v.barcode?.trim(),
  ).length;

  return {
    variantsByProduct,
    activeCount,
    draftCount,
    archivedCount,
    multiVariantProducts,
    singleVariantProducts: bundle.products.length - multiVariantProducts,
    physicalCount,
    digitalCount,
    serviceCount,
    trackedCount,
    avgSellingPrice,
    avgCostPrice,
    avgProfit,
    avgMarginPct,
    missingThumbnailCount,
    uncategorizedCount,
    zeroPriceProductCount,
    missingSkuProductCount,
    missingBarcodeCount,
    attentionProductIds,
  };
}

export type ProductPageMeta = {
  categories: ProductCategoryRow[];
  brands: ProductBrandRow[];
  units: ProductUnitRow[];
  attributes: ProductAttributeRow[];
  totalProducts: number;
};

export const EMPTY_PRODUCT_META: ProductPageMeta = {
  categories: [],
  brands: [],
  units: [],
  attributes: [],
  totalProducts: 0,
};

export async function fetchProductPageMeta(
  orgId: number,
): Promise<ProductPageMeta> {
  if (!orgId) return EMPTY_PRODUCT_META;

  const [catRaw, brandRaw, unitRaw, attrRaw, totalProducts] = await Promise.all(
    [
      ProductCategoryModel.find({
        where: { organization: orgId },
        order: { name: "asc" },
      }),
      ProductBrandModel.find({
        where: { organization: orgId },
        order: { name: "asc" },
      }),
      ProductUnitModel.find({
        where: { organization: orgId },
        order: { name: "asc" },
      }),
      ProductAttributeModel.find({
        where: { organization: orgId },
        order: { name: "asc" },
      }),
      ProductModel.count({ organization: orgId }),
    ],
  );

  return {
    categories: catRaw.map(mapCategoryRow),
    brands: brandRaw.map(mapBrandRow),
    units: unitRaw.map(mapUnitRow),
    attributes: attrRaw.map(mapAttributeRow),
    totalProducts,
  };
}

export type PaginatedProductsResult = {
  products: ProductRow[];
  variants: ProductVariantRow[];
  total: number;
  page: number;
  pages: number;
};

export const EMPTY_PAGINATED_PRODUCTS: PaginatedProductsResult = {
  products: [],
  variants: [],
  total: 0,
  page: 1,
  pages: 1,
};

export type ProductQueryFilters = {
  orgId: number;
  statusTab: string;
  categoryFilter: string;
  brandFilter: string;
  supplierFilter?: string;
  warrantyFilter?: string;
  searchQuery: string;
};

export async function buildProductWhereClause({
  orgId,
  statusTab,
  categoryFilter,
  brandFilter,
  supplierFilter = "all",
  warrantyFilter = "all",
  searchQuery,
}: ProductQueryFilters): Promise<Record<string, any>> {
  const andClauses: Record<string, any>[] = [{ organization: orgId }];

  if (statusTab !== "all") {
    andClauses.push({ status: statusTab });
  }
  if (categoryFilter !== "all") {
    andClauses.push({ category: Number(categoryFilter) });
  }
  if (brandFilter !== "all") {
    andClauses.push({ brand: Number(brandFilter) });
  }
  if (supplierFilter !== "all") {
    const links = (await SupplierLinkModel.find({
      select: { id: true, entityId: true },
      where: {
        organization: orgId,
        supplier: Number(supplierFilter),
        entityType: "product",
      },
    }).catch(() => [])) as any[];
    const supProductIds = Array.from(
      new Set(
        (links ?? [])
          .map((l) => Number(l.entityId ?? 0))
          .filter((id) => id > 0),
      ),
    );
    andClauses.push({
      id: { in: supProductIds.length > 0 ? supProductIds : [-1] },
    });
  }
  if (warrantyFilter === "with" || warrantyFilter === "without") {
    const wRows = (await WarrantyModel.find({
      select: { id: true, entityId: true },
      where: {
        organization: orgId,
        entityType: "product",
      },
    }).catch(() => [])) as any[];
    const warrantyProductIds = Array.from(
      new Set(
        (wRows ?? [])
          .map((w) => Number(w.entityId ?? 0))
          .filter((id) => id > 0),
      ),
    );
    if (warrantyFilter === "with") {
      andClauses.push({
        id: { in: warrantyProductIds.length > 0 ? warrantyProductIds : [-1] },
      });
    } else if (warrantyProductIds.length > 0) {
      andClauses.push({
        id: { notIn: warrantyProductIds },
      });
    }
  }

  const needle = searchQuery.trim();
  if (needle) {
    const skuHits = await ProductVariantModel.find({
      select: { id: true, product: { id: true } },
      where: {
        organization: orgId,
        OR: [
          { sku: { contains: needle } },
          { barcode: { contains: needle } },
        ],
      },
    });
    const matchedProductIds = Array.from(
      new Set(
        skuHits.map((r) => extractRelationId(r.product)).filter((id) => id > 0),
      ),
    );
    andClauses.push({
      OR: [
        { name: { contains: needle } },
        { slug: { contains: needle } },
        ...(matchedProductIds.length > 0
          ? [{ id: { in: matchedProductIds } }]
          : []),
      ],
    });
  }

  return andClauses.length === 1 ? andClauses[0]! : { AND: andClauses };
}

export type ProductSortField = "id" | "name" | "status" | "productType";

export async function fetchPaginatedProducts({
  orgId,
  page,
  pageSize,
  statusTab,
  categoryFilter,
  brandFilter,
  supplierFilter = "all",
  warrantyFilter = "all",
  searchQuery,
  sortField = "id",
  sortDirection = "desc",
}: ProductQueryFilters & {
  page: number;
  pageSize: number;
  sortField?: ProductSortField;
  sortDirection?: "asc" | "desc";
}): Promise<PaginatedProductsResult> {
  if (!orgId) return EMPTY_PAGINATED_PRODUCTS;

  const where = await buildProductWhereClause({
    orgId,
    statusTab,
    categoryFilter,
    brandFilter,
    supplierFilter,
    warrantyFilter,
    searchQuery,
  });

  const paged = await ProductModel.paginate({
    where,
    order: { [sortField]: sortDirection },
    page,
    perpage: pageSize,
  });

  const products = paged.results.map(mapProductRow);
  const pageProductIds = products.map((p) => p.id);

  const variantsRaw =
    pageProductIds.length > 0
      ? await ProductVariantModel.find({
          where: {
            organization: orgId,
            product: { in: pageProductIds },
          },
          order: { sortOrder: "asc", id: "asc" },
        })
      : [];

  return {
    products,
    variants: variantsRaw.map(mapVariantRow),
    total: paged.total,
    page: paged.page,
    pages: paged.pages,
  };
}

export type ProductExportFormat = "csv" | "tsv" | "json" | "ndjson" | "sql";

export async function exportProducts({
  orgId,
  orgName,
  format,
  statusTab,
  categoryFilter,
  brandFilter,
  searchQuery,
}: ProductQueryFilters & {
  orgName: string;
  format: ProductExportFormat;
}) {
  const where = await buildProductWhereClause({
    orgId,
    statusTab,
    categoryFilter,
    brandFilter,
    searchQuery,
  });
  const safeSlug = orgName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return ProductModel.export({
    where,
    select: {
      id: true,
      name: true,
      slug: true,
      productType: true,
      status: true,
      taxRate: true,
      hasVariants: true,
      trackInventory: true,
      tags: true,
      createdAt: true,
    },
    headers: {
      id: "ID",
      name: "Product Name",
      slug: "Slug",
      productType: "Type",
      status: "Status",
      taxRate: "Tax (%)",
      hasVariants: "Has Variants",
      trackInventory: "Track Inventory",
      tags: "Tags",
      createdAt: "Created At",
    },
    order: { id: "desc" },
    format,
    bom: format === "csv",
    pretty: format === "json",
    filename: `${safeSlug || "products"}-catalog.${format}`,
    trigger: true,
  });
}
