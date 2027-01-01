import {
  InventoryMovementModel,
  InventoryStockModel,
} from "@xanos/inventory/db";
import {
  ProductBrandModel,
  ProductCategoryModel,
  ProductModel,
  ProductUnitModel,
  ProductVariantModel,
} from "../db";
import { type ProductSettingsData } from "./productSettings";
import { generateSku, slugify } from "./productUtils";

export type RawImportRow = {
  rowNumber: number;
  name: string;
  sku: string;
  barcode: string;
  productType: string;
  category: string;
  brand: string;
  unit: string;
  sellingPrice: string;
  costPrice: string;
  regularPrice: string;
  openingStock: string;
  weight: string;
  taxRate: string;
  shortDescription: string;
  tags: string;
  status: string;
};

export type ValidatedImportRow = {
  rowNumber: number;
  raw: RawImportRow;
  valid: boolean;
  errors: string[];
  parsed: {
    name: string;
    sku: string;
    barcode: string;
    productType: "physical" | "digital" | "service";
    category: string;
    brand: string;
    unit: string;
    sellingPrice: number;
    costPrice: number;
    regularPrice: number | null;
    openingStock: number;
    weight: number | null;
    taxRate: number;
    shortDescription: string;
    tags: string[];
    status: "active" | "draft" | "archived";
  };
};

export type ImportRunResult = {
  created: number;
  skipped: number;
  failed: number;
  errors: Array<{ rowNumber: number; name: string; reason: string }>;
};

export const PRODUCT_IMPORT_HEADERS = [
  "name",
  "sku",
  "barcode",
  "productType",
  "category",
  "brand",
  "unit",
  "sellingPrice",
  "costPrice",
  "regularPrice",
  "openingStock",
  "weight",
  "taxRate",
  "shortDescription",
  "tags",
  "status",
] as const;

export const PRODUCT_IMPORT_SAMPLE_CSV = [
  PRODUCT_IMPORT_HEADERS.join(","),
  [
    "Cotton Polo Shirt",
    "",
    "",
    "physical",
    "Clothing",
    "Xanifly",
    "pcs",
    "850",
    "500",
    "990",
    "25",
    "0.25",
    "0",
    "Breathable 100% cotton polo shirt",
    "polo;cotton;summer",
    "active",
  ].join(","),
  [
    "Social Media Marketing Guide",
    "",
    "",
    "digital",
    "Ebooks",
    "",
    "",
    "499",
    "0",
    "699",
    "0",
    "",
    "0",
    "Complete PDF guide for online stores",
    "ebook;marketing",
    "active",
  ].join(","),
].join("\n");

export function downloadSampleCsv(): void {
  const blob = new Blob([PRODUCT_IMPORT_SAMPLE_CSV], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "products-import-template.csv";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** Zero-dependency RFC-4180 CSV parser (handles quoted fields & escaped quotes). */
export function parseCsvMatrix(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const cleaned = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i]!;
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(field.trim());
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
      field = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      row.push(field.trim());
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((c) => c !== "")) rows.push(row);
  return rows;
}

function normalizeHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function pickCell(
  cells: string[],
  headerIndex: Map<string, number>,
  aliases: string[],
): string {
  for (const alias of aliases) {
    const idx = headerIndex.get(normalizeHeader(alias));
    if (idx !== undefined && idx >= 0 && idx < cells.length) {
      return (cells[idx] ?? "").trim();
    }
  }
  return "";
}

export function parseProductImportCsv(text: string): RawImportRow[] {
  const matrix = parseCsvMatrix(text);
  if (matrix.length < 2) return [];
  const headers = matrix[0]!;
  const headerIndex = new Map<string, number>();
  headers.forEach((h, i) => headerIndex.set(normalizeHeader(h), i));

  const out: RawImportRow[] = [];
  for (let r = 1; r < matrix.length; r++) {
    const cells = matrix[r]!;
    if (!cells.some((c) => c.trim() !== "")) continue;
    out.push({
      rowNumber: r + 1,
      name: pickCell(cells, headerIndex, ["name", "productName", "title"]),
      sku: pickCell(cells, headerIndex, ["sku", "code"]),
      barcode: pickCell(cells, headerIndex, ["barcode", "barCode", "ean"]),
      productType: pickCell(cells, headerIndex, [
        "productType",
        "type",
        "itemType",
      ]),
      category: pickCell(cells, headerIndex, ["category", "categoryName"]),
      brand: pickCell(cells, headerIndex, ["brand", "brandName"]),
      unit: pickCell(cells, headerIndex, ["unit", "unitName"]),
      sellingPrice: pickCell(cells, headerIndex, [
        "sellingPrice",
        "price",
        "salePrice",
      ]),
      costPrice: pickCell(cells, headerIndex, ["costPrice", "cost", "buyPrice"]),
      regularPrice: pickCell(cells, headerIndex, [
        "regularPrice",
        "mrp",
        "comparePrice",
      ]),
      openingStock: pickCell(cells, headerIndex, [
        "openingStock",
        "stock",
        "qty",
        "quantity",
      ]),
      weight: pickCell(cells, headerIndex, ["weight", "weightKg"]),
      taxRate: pickCell(cells, headerIndex, ["taxRate", "tax", "vat"]),
      shortDescription: pickCell(cells, headerIndex, [
        "shortDescription",
        "shortDesc",
        "summary",
      ]),
      tags: pickCell(cells, headerIndex, ["tags"]),
      status: pickCell(cells, headerIndex, ["status"]),
    });
  }
  return out;
}

export function validateImportRows(
  rows: RawImportRow[],
  settings: ProductSettingsData,
): ValidatedImportRow[] {
  const seenSkus = new Set<string>();

  return rows.map((raw) => {
    const errors: string[] = [];
    const name = raw.name.trim();
    if (!name) errors.push("Name is required");

    const sellingNum = Number(raw.sellingPrice);
    if (raw.sellingPrice === "" || !Number.isFinite(sellingNum) || sellingNum < 0) {
      errors.push("Valid sellingPrice is required");
    }

    const costNum = raw.costPrice === "" ? 0 : Number(raw.costPrice);
    if (!Number.isFinite(costNum) || costNum < 0) {
      errors.push("Invalid costPrice");
    }

    const regNum =
      raw.regularPrice === "" ? null : Number(raw.regularPrice);
    if (regNum !== null && (!Number.isFinite(regNum) || regNum < 0)) {
      errors.push("Invalid regularPrice");
    }

    const stockNum = raw.openingStock === "" ? 0 : Number(raw.openingStock);
    if (!Number.isFinite(stockNum) || stockNum < 0) {
      errors.push("Invalid openingStock");
    }

    const weightNum = raw.weight === "" ? null : Number(raw.weight);
    if (weightNum !== null && (!Number.isFinite(weightNum) || weightNum < 0)) {
      errors.push("Invalid weight");
    }

    const taxNum =
      raw.taxRate === "" ? settings.defaultTaxRate : Number(raw.taxRate);
    if (!Number.isFinite(taxNum) || taxNum < 0 || taxNum > 100) {
      errors.push("taxRate must be 0-100");
    }

    const typeRaw = raw.productType.trim().toLowerCase();
    let productType: "physical" | "digital" | "service" =
      settings.defaultProductType;
    if (typeRaw === "physical" || typeRaw === "digital" || typeRaw === "service") {
      productType = typeRaw;
    } else if (typeRaw !== "") {
      errors.push("productType must be physical, digital, or service");
    }

    const statusRaw = raw.status.trim().toLowerCase();
    let status: "active" | "draft" | "archived" = settings.defaultStatus;
    if (statusRaw === "active" || statusRaw === "draft" || statusRaw === "archived") {
      status = statusRaw;
    } else if (statusRaw !== "") {
      errors.push("status must be active, draft, or archived");
    }

    const sku = raw.sku.trim();
    if (sku) {
      const key = sku.toLowerCase();
      if (seenSkus.has(key)) {
        errors.push(`Duplicate SKU in file: ${sku}`);
      } else {
        seenSkus.add(key);
      }
    }

    const tags = raw.tags
      ? raw.tags
          .split(/[;|]/)
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

    return {
      rowNumber: raw.rowNumber,
      raw,
      valid: errors.length === 0,
      errors,
      parsed: {
        name,
        sku,
        barcode: raw.barcode.trim(),
        productType,
        category: raw.category.trim(),
        brand: raw.brand.trim(),
        unit: raw.unit.trim(),
        sellingPrice: Number.isFinite(sellingNum) ? Math.max(0, sellingNum) : 0,
        costPrice: Number.isFinite(costNum) ? Math.max(0, costNum) : 0,
        regularPrice: regNum !== null && Number.isFinite(regNum) ? Math.max(0, regNum) : null,
        openingStock: Number.isFinite(stockNum) ? Math.max(0, stockNum) : 0,
        weight: weightNum !== null && Number.isFinite(weightNum) ? Math.max(0, weightNum) : null,
        taxRate: Number.isFinite(taxNum) ? Math.min(100, Math.max(0, taxNum)) : 0,
        shortDescription: raw.shortDescription.trim().slice(0, 200),
        tags,
        status,
      },
    };
  });
}

function unwrapId(res: unknown): number {
  const row = Array.isArray(res) ? res[0] : res;
  return Number((row as any)?.id ?? (row as any)?.insertId ?? 0);
}

export async function runProductImport({
  orgId,
  branchId,
  userId,
  rows,
  settings,
  hasInventoryApp,
  createMissingMeta = true,
  skipDuplicateSkus = true,
  onProgress,
}: {
  orgId: number;
  branchId: number;
  userId: number;
  rows: ValidatedImportRow[];
  settings: ProductSettingsData;
  hasInventoryApp: boolean;
  createMissingMeta?: boolean;
  skipDuplicateSkus?: boolean;
  onProgress?: (done: number, total: number) => void;
}): Promise<ImportRunResult> {
  const result: ImportRunResult = {
    created: 0,
    skipped: 0,
    failed: 0,
    errors: [],
  };

  const validRows = rows.filter((r) => r.valid);
  if (validRows.length === 0) return result;

  // Load existing meta maps and existing SKUs in one parallel batch
  const [catsRaw, brandsRaw, unitsRaw, existingVariantsRaw] = await Promise.all([
    ProductCategoryModel.find({
      where: { organization: orgId },
      select: { id: true, name: true },
    }).catch(() => []),
    ProductBrandModel.find({
      where: { organization: orgId },
      select: { id: true, name: true },
    }).catch(() => []),
    ProductUnitModel.find({
      where: { organization: orgId },
      select: { id: true, name: true, shortName: true },
    }).catch(() => []),
    ProductVariantModel.find({
      where: { organization: orgId },
      select: { id: true, sku: true },
    }).catch(() => []),
  ]);

  const categoryMap = new Map<string, number>();
  for (const c of catsRaw as any[]) {
    categoryMap.set(String(c.name ?? "").trim().toLowerCase(), Number(c.id));
  }
  const brandMap = new Map<string, number>();
  for (const b of brandsRaw as any[]) {
    brandMap.set(String(b.name ?? "").trim().toLowerCase(), Number(b.id));
  }
  const unitMap = new Map<string, number>();
  for (const u of unitsRaw as any[]) {
    const id = Number(u.id);
    if (u.name) unitMap.set(String(u.name).trim().toLowerCase(), id);
    if (u.shortName) unitMap.set(String(u.shortName).trim().toLowerCase(), id);
  }
  const existingSkus = new Set<string>();
  for (const v of existingVariantsRaw as any[]) {
    if (v.sku) existingSkus.add(String(v.sku).trim().toLowerCase());
  }

  const resolveCategoryId = async (label: string): Promise<number | null> => {
    const key = label.trim().toLowerCase();
    if (!key) return null;
    if (categoryMap.has(key)) return categoryMap.get(key)!;
    if (!createMissingMeta) return null;
    const created = await ProductCategoryModel.create({
      data: {
        organization: orgId,
        name: label.trim(),
        slug: slugify(label.trim()) || `cat-${Date.now()}`,
        status: "active",
      },
    }).catch(() => null);
    const id = unwrapId(created);
    if (id > 0) {
      categoryMap.set(key, id);
      return id;
    }
    return null;
  };

  const resolveBrandId = async (label: string): Promise<number | null> => {
    const key = label.trim().toLowerCase();
    if (!key) return null;
    if (brandMap.has(key)) return brandMap.get(key)!;
    if (!createMissingMeta) return null;
    const created = await ProductBrandModel.create({
      data: {
        organization: orgId,
        name: label.trim(),
        slug: slugify(label.trim()) || `brand-${Date.now()}`,
        status: "active",
      },
    }).catch(() => null);
    const id = unwrapId(created);
    if (id > 0) {
      brandMap.set(key, id);
      return id;
    }
    return null;
  };

  const resolveUnitId = async (label: string): Promise<number | null> => {
    const key = label.trim().toLowerCase();
    if (!key) return settings.defaultUnitId;
    if (unitMap.has(key)) return unitMap.get(key)!;
    if (!createMissingMeta) return settings.defaultUnitId;
    const created = await ProductUnitModel.create({
      data: {
        organization: orgId,
        name: label.trim(),
        shortName: label.trim().slice(0, 12),
        allowDecimal: false,
      },
    }).catch(() => null);
    const id = unwrapId(created);
    if (id > 0) {
      unitMap.set(key, id);
      return id;
    }
    return settings.defaultUnitId;
  };

  for (let i = 0; i < validRows.length; i++) {
    const row = validRows[i]!;
    const p = row.parsed;

    try {
      const skuToUse =
        p.sku ||
        (settings.autoGenerateSku
          ? generateSku(p.name, undefined, settings.skuPrefix)
          : "");

      if (skuToUse && skipDuplicateSkus && existingSkus.has(skuToUse.toLowerCase())) {
        result.skipped++;
        onProgress?.(i + 1, validRows.length);
        continue;
      }

      const [categoryId, brandId, unitId] = await Promise.all([
        resolveCategoryId(p.category),
        resolveBrandId(p.brand),
        resolveUnitId(p.unit),
      ]);

      const shouldTrack =
        hasInventoryApp &&
        p.productType === "physical" &&
        (p.openingStock > 0 ? true : settings.defaultTrackInventory);

      const createdProduct = await ProductModel.create({
        data: {
          organization: orgId,
          category: categoryId,
          brand: brandId,
          unit: unitId,
          name: p.name,
          slug: slugify(p.name) || `product-${Date.now()}-${i}`,
          shortDescription: p.shortDescription || null,
          description: null,
          productType: p.productType,
          hasVariants: false,
          trackInventory: shouldTrack,
          taxRate: p.taxRate,
          tags: p.tags,
          options: [],
          status: p.status,
          createdBy: userId || null,
        },
      });
      const productId = unwrapId(createdProduct);
      if (!productId) throw new Error("Failed to create product record");

      const createdVariant = await ProductVariantModel.create({
        data: {
          organization: orgId,
          product: productId,
          title: "Default",
          optionValues: [],
          sku: skuToUse || null,
          barcode:
            hasInventoryApp && p.productType === "physical" && p.barcode
              ? p.barcode
              : null,
          costPrice: p.costPrice,
          sellingPrice: p.sellingPrice,
          regularPrice: p.regularPrice,
          weight: p.productType === "physical" ? p.weight : null,
          isDefault: true,
          sortOrder: 0,
          status: "active",
        },
      });
      const variantId = unwrapId(createdVariant);
      if (skuToUse) existingSkus.add(skuToUse.toLowerCase());

      if (shouldTrack && variantId > 0 && p.openingStock > 0 && branchId > 0) {
        await InventoryStockModel.create({
          data: {
            organization: orgId,
            branch: branchId,
            product: productId,
            variant: variantId,
            quantity: p.openingStock,
            reserved: 0,
            reorderPoint: 5,
            binLocation: null,
          },
        }).catch(() => {});
        await InventoryMovementModel.create({
          data: {
            organization: orgId,
            branch: branchId,
            product: productId,
            variant: variantId,
            type: "opening",
            quantityChange: p.openingStock,
            quantityBefore: 0,
            quantityAfter: p.openingStock,
            unitCost: p.costPrice,
            reason: "Bulk CSV Import",
            referenceType: "manual",
            referenceId: productId,
            createdBy: userId || null,
          },
        }).catch(() => {});
      }

      result.created++;
    } catch (err: any) {
      result.failed++;
      result.errors.push({
        rowNumber: row.rowNumber,
        name: p.name,
        reason: err?.message || "Failed to import row",
      });
    }

    onProgress?.(i + 1, validRows.length);
  }

  return result;
}
