import { extractRelationId } from "xanos";
import type {
  ProductOptionGroup,
  ProductVariantOptionValue,
} from "../db";

export type ProductCategoryRow = {
  id: number;
  parentId: number | null;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  status: "active" | "inactive";
};

export type ProductBrandRow = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  logo: string | null;
  status: "active" | "inactive";
};

export type ProductUnitRow = {
  id: number;
  name: string;
  shortName: string;
  allowDecimal: boolean;
  status: "active" | "inactive";
};

export type ProductAttributeRow = {
  id: number;
  name: string;
  slug: string;
  values: string[];
  status: "active" | "inactive";
};

export type ProductVariantRow = {
  id: number;
  productId: number;
  title: string;
  optionValues: ProductVariantOptionValue[];
  sku: string | null;
  barcode: string | null;
  costPrice: number;
  sellingPrice: number;
  regularPrice: number | null;
  weight: number | null;
  image: string | null;
  isDefault: boolean;
  sortOrder: number;
  status: "active" | "inactive";
};

export type ProductRow = {
  id: number;
  categoryId: number | null;
  brandId: number | null;
  supplierId: number | null;
  unitId: number | null;
  name: string;
  slug: string;
  shortDescription: string | null;
  description: string | null;
  productType: "physical" | "digital" | "service";
  hasVariants: boolean;
  trackInventory: boolean;
  taxRate: number;
  warrantyDays: number;
  warrantyType: "none" | "brand" | "replacement" | "service";
  tags: string[];
  options: ProductOptionGroup[];
  thumbnail: string | null;
  status: "active" | "draft" | "archived";
};

export function computeVariantMargin(
  costPrice: number,
  sellingPrice: number,
): {
  profit: number;
  marginPct: number;
  markupPct: number | null;
} {
  const profit = Number((sellingPrice - costPrice).toFixed(2));
  const marginPct =
    sellingPrice > 0 ? Number(((profit / sellingPrice) * 100).toFixed(1)) : 0;
  const markupPct =
    costPrice > 0 ? Number(((profit / costPrice) * 100).toFixed(1)) : null;
  return { profit, marginPct, markupPct };
}

export function computeDiscountPct(
  sellingPrice: number,
  regularPrice: number | null | undefined,
): number | null {
  if (
    regularPrice === null ||
    regularPrice === undefined ||
    !Number.isFinite(regularPrice) ||
    regularPrice <= sellingPrice ||
    sellingPrice <= 0
  ) {
    return null;
  }
  return Number((((regularPrice - sellingPrice) / regularPrice) * 100).toFixed(1));
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 180);
}

export function generateSku(name: string, variantTitle?: string): string {
  const prefix = (name || "PRD")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "")
    .slice(0, 4)
    .padEnd(3, "X");
  const suffix =
    variantTitle && variantTitle !== "Default"
      ? variantTitle
          .split(/[/,-]+/)
          .map((part) =>
            part
              .trim()
              .toUpperCase()
              .replace(/[^A-Z0-9]+/g, "")
              .slice(0, 3),
          )
          .filter(Boolean)
          .join("-")
          .slice(0, 8)
      : "";
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return [prefix, suffix, rand].filter(Boolean).join("-");
}

export function generateBarcode(): string {
  let digits = "";
  for (let i = 0; i < 12; i++) {
    digits += Math.floor(Math.random() * 10);
  }
  return digits.startsWith("0") ? `8${digits.slice(1)}` : digits;
}

export function formatMoney(amount: number, currency = "USD"): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function parseJsonArray<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function unwrapMutationRow<T>(raw: T | readonly T[]): T {
  return Array.isArray(raw) ? (raw[0] as T) : (raw as T);
}

export function mapCategoryRow(rawInput: any): ProductCategoryRow {
  const raw = unwrapMutationRow(rawInput) ?? {};
  const parentId = raw.parent ? extractRelationId(raw.parent) : 0;
  return {
    id: Number(raw.id),
    parentId: parentId > 0 ? parentId : null,
    name: String(raw.name ?? ""),
    slug: String(raw.slug ?? ""),
    description: raw.description ? String(raw.description) : null,
    image: typeof raw.image === "string" ? raw.image : null,
    status: raw.status === "inactive" ? "inactive" : "active",
  };
}

export function mapBrandRow(rawInput: any): ProductBrandRow {
  const raw = unwrapMutationRow(rawInput) ?? {};
  return {
    id: Number(raw.id),
    name: String(raw.name ?? ""),
    slug: String(raw.slug ?? ""),
    description: raw.description ? String(raw.description) : null,
    logo: typeof raw.logo === "string" ? raw.logo : null,
    status: raw.status === "inactive" ? "inactive" : "active",
  };
}

export function mapUnitRow(rawInput: any): ProductUnitRow {
  const raw = unwrapMutationRow(rawInput) ?? {};
  return {
    id: Number(raw.id),
    name: String(raw.name ?? ""),
    shortName: String(raw.shortName ?? ""),
    allowDecimal: Boolean(raw.allowDecimal),
    status: raw.status === "inactive" ? "inactive" : "active",
  };
}

export function mapAttributeRow(rawInput: any): ProductAttributeRow {
  const raw = unwrapMutationRow(rawInput) ?? {};
  return {
    id: Number(raw.id),
    name: String(raw.name ?? ""),
    slug: String(raw.slug ?? ""),
    values: parseJsonArray<string>(raw.values),
    status: raw.status === "inactive" ? "inactive" : "active",
  };
}

export function mapProductRow(rawInput: any): ProductRow {
  const raw = unwrapMutationRow(rawInput) ?? {};
  const categoryId = raw.category ? extractRelationId(raw.category) : 0;
  const brandId = raw.brand ? extractRelationId(raw.brand) : 0;
  const unitId = raw.unit ? extractRelationId(raw.unit) : 0;
  return {
    id: Number(raw.id),
    categoryId: categoryId > 0 ? categoryId : null,
    brandId: brandId > 0 ? brandId : null,
    supplierId: raw.supplier ? extractRelationId(raw.supplier) || null : null,
    unitId: unitId > 0 ? unitId : null,
    name: String(raw.name ?? ""),
    slug: String(raw.slug ?? ""),
    shortDescription: raw.shortDescription
      ? String(raw.shortDescription)
      : null,
    description: raw.description ? String(raw.description) : null,
    productType:
      raw.productType === "digital" || raw.productType === "service"
        ? raw.productType
        : "physical",
    hasVariants: Boolean(raw.hasVariants),
    trackInventory:
      raw.trackInventory === undefined ? true : Boolean(raw.trackInventory),
    taxRate: Number(raw.taxRate ?? 0),
    warrantyDays: Math.max(0, Math.round(Number(raw.warrantyDays ?? 0) || 0)),
    warrantyType:
      raw.warrantyType === "brand" ||
      raw.warrantyType === "replacement" ||
      raw.warrantyType === "service"
        ? raw.warrantyType
        : "none",
    tags: parseJsonArray<string>(raw.tags),
    options: parseJsonArray<ProductOptionGroup>(raw.options),
    thumbnail: typeof raw.thumbnail === "string" ? raw.thumbnail : null,
    status:
      raw.status === "draft" || raw.status === "archived"
        ? raw.status
        : "active",
  };
}

export function mapVariantRow(rawInput: any): ProductVariantRow {
  const raw = unwrapMutationRow(rawInput) ?? {};
  return {
    id: Number(raw.id),
    productId: extractRelationId(raw.product),
    title: String(raw.title ?? "Default"),
    optionValues: parseJsonArray<ProductVariantOptionValue>(raw.optionValues),
    sku: raw.sku ? String(raw.sku) : null,
    barcode: raw.barcode ? String(raw.barcode) : null,
    costPrice: Number(raw.costPrice ?? 0),
    sellingPrice: Number(raw.sellingPrice ?? 0),
    regularPrice:
      raw.regularPrice !== null && raw.regularPrice !== undefined
        ? Number(raw.regularPrice)
        : null,
    weight:
      raw.weight !== null && raw.weight !== undefined
        ? Number(raw.weight)
        : null,
    image: typeof raw.image === "string" ? raw.image : null,
    isDefault: Boolean(raw.isDefault),
    sortOrder: Number(raw.sortOrder ?? 0),
    status: raw.status === "inactive" ? "inactive" : "active",
  };
}

export function buildVariantCombinations(
  groups: readonly ProductOptionGroup[],
): Array<{ title: string; optionValues: ProductVariantOptionValue[] }> {
  const validGroups = groups
    .map((g) => ({
      name: g.name.trim(),
      values: g.values.map((v) => v.trim()).filter(Boolean),
    }))
    .filter((g) => g.name.length > 0 && g.values.length > 0);

  if (validGroups.length === 0) return [];

  let acc: Array<ProductVariantOptionValue[]> = [[]];
  for (const group of validGroups) {
    const next: Array<ProductVariantOptionValue[]> = [];
    for (const prefix of acc) {
      for (const value of group.values) {
        next.push([...prefix, { name: group.name, value }]);
      }
    }
    acc = next;
  }

  return acc.map((optionValues) => ({
    title: optionValues.map((item) => item.value).join(" / "),
    optionValues,
  }));
}
