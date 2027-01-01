import { extractRelationId } from "xanos";
import {
  BranchModel,
  NotificationModel,
  OrganizationModel,
  UserModel,
} from "xanos/db";
import {
  ProductCategoryModel,
  ProductModel,
  ProductUnitModel,
  ProductVariantModel,
} from "@xanos/products/db";
import {
  InventoryMovementModel,
  InventoryStockModel,
  StockAuditItemModel,
  StockAuditModel,
  StockTransferItemModel,
  StockTransferModel,
  type InventoryMovementType,
  type InventoryReferenceType,
} from "../db";
import {
  computeStockHealth,
  generateAuditNumber,
  generateTransferNumber,
  mapAuditItemRow,
  mapAuditRow,
  mapBranchOption,
  mapMovementRow,
  mapStockRow,
  mapTransferItemRow,
  mapTransferRow,
  matchesVariantSearch,
  unwrapMutationRow,
  type BranchOption,
  type InventoryMovementRow,
  type InventoryStockRow,
  type StockAuditItemRow,
  type StockAuditRow,
  type StockTransferItemRow,
  type StockTransferRow,
  type StockViewRow,
  type TrackedVariantMeta,
  type UserSummary,
} from "./inventoryUtils";

export type InventoryMetaBundle = {
  branches: BranchOption[];
  categories: { id: number; name: string }[];
  variants: TrackedVariantMeta[];
  users: UserSummary[];
};

export const EMPTY_INVENTORY_META: InventoryMetaBundle = {
  branches: [],
  categories: [],
  variants: [],
  users: [],
};

const INVENTORY_META_TTL_MS = 45_000;
const inventoryMetaCache = new Map<
  number,
  { expiresAt: number; data: InventoryMetaBundle }
>();
const inventoryMetaInflight = new Map<number, Promise<InventoryMetaBundle>>();

export function invalidateInventoryMetaCache(orgId?: number): void {
  if (orgId) {
    inventoryMetaCache.delete(orgId);
    inventoryMetaInflight.delete(orgId);
  } else {
    inventoryMetaCache.clear();
    inventoryMetaInflight.clear();
  }
}

export async function fetchInventoryMeta(
  orgId: number,
): Promise<InventoryMetaBundle> {
  if (!orgId) return EMPTY_INVENTORY_META;

  const cached = inventoryMetaCache.get(orgId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const inflight = inventoryMetaInflight.get(orgId);
  if (inflight) return inflight;

  const promise = loadInventoryMetaFresh(orgId)
    .then((data) => {
      inventoryMetaCache.set(orgId, {
        expiresAt: Date.now() + INVENTORY_META_TTL_MS,
        data,
      });
      return data;
    })
    .finally(() => {
      inventoryMetaInflight.delete(orgId);
    });

  inventoryMetaInflight.set(orgId, promise);
  return promise;
}

async function loadInventoryMetaFresh(
  orgId: number,
): Promise<InventoryMetaBundle> {
  if (!orgId) return EMPTY_INVENTORY_META;

  const [branchesRaw, productsRaw, variantsRaw, catsRaw, unitsRaw, usersRaw] =
    await Promise.all([
      BranchModel.find({
        where: { organization: orgId, status: "active" },
        select: { id: true, bid: true, name: true, isMain: true, status: true },
        order: { isMain: "desc", name: "asc" },
      }),
      ProductModel.find({
        where: { organization: orgId },
        select: {
          id: true,
          name: true,
          slug: true,
          hasVariants: true,
          trackInventory: true,
          productType: true,
          status: true,
          thumbnail: true,
          category: true,
          unit: true,
        },
        order: { id: "desc" },
      }),
      ProductVariantModel.find({
        where: { organization: orgId },
        select: {
          id: true,
          product: true,
          title: true,
          sku: true,
          barcode: true,
          image: true,
          costPrice: true,
          sellingPrice: true,
          status: true,
          isDefault: true,
          sortOrder: true,
        },
        order: { sortOrder: "asc", id: "asc" },
      }),
      ProductCategoryModel.find({
        where: { organization: orgId },
        select: { id: true, name: true },
        order: { name: "asc" },
      }),
      ProductUnitModel.find({
        where: { organization: orgId },
        select: { id: true, shortName: true, allowDecimal: true },
      }),
      UserModel.find({
        select: { id: true, name: true, email: true },
        order: { id: "asc" },
      }),
    ]);

  const catMap = new Map<number, string>();
  for (const c of catsRaw) {
    catMap.set(Number(c.id), String(c.name ?? ""));
  }

  const unitMap = new Map<number, { shortName: string; allowDecimal: boolean }>();
  for (const u of unitsRaw) {
    unitMap.set(Number(u.id), {
      shortName: String(u.shortName ?? "pcs"),
      allowDecimal: Boolean(u.allowDecimal),
    });
  }

  const productMap = new Map<
    number,
    {
      name: string;
      slug: string;
      hasVariants: boolean;
      trackInventory: boolean;
      productType: string;
      status: string;
      thumbnail: string | null;
      categoryId: number | null;
      unitId: number | null;
    }
  >();

  for (const p of productsRaw) {
    const catId = p.category ? extractRelationId(p.category) : 0;
    const unitId = p.unit ? extractRelationId(p.unit) : 0;
    productMap.set(Number(p.id), {
      name: String(p.name ?? ""),
      slug: String(p.slug ?? ""),
      hasVariants: Boolean(p.hasVariants),
      trackInventory: Boolean(p.trackInventory ?? true),
      productType: String(p.productType ?? "physical"),
      status: String(p.status ?? "active"),
      thumbnail: p.thumbnail ? String(p.thumbnail) : null,
      categoryId: catId > 0 ? catId : null,
      unitId: unitId > 0 ? unitId : null,
    });
  }

  const variants: TrackedVariantMeta[] = [];
  for (const v of variantsRaw) {
    const productId = extractRelationId(v.product);
    const prod = productMap.get(productId);
    if (!prod) continue;
    if (!prod.trackInventory || prod.productType === "service") continue;
    if (prod.status === "archived") continue;

    const unitInfo = prod.unitId ? unitMap.get(prod.unitId) : undefined;
    variants.push({
      variantId: Number(v.id),
      productId,
      productName: prod.name,
      productSlug: prod.slug,
      variantTitle: String(v.title ?? "Default"),
      hasVariants: prod.hasVariants,
      sku: v.sku ? String(v.sku) : null,
      barcode: v.barcode ? String(v.barcode) : null,
      costPrice: Number(v.costPrice ?? 0),
      sellingPrice: Number(v.sellingPrice ?? 0),
      thumbnail: prod.thumbnail,
      variantImage: v.image ? String(v.image) : null,
      categoryId: prod.categoryId,
      categoryName: prod.categoryId ? (catMap.get(prod.categoryId) ?? null) : null,
      unitShortName: unitInfo?.shortName ?? "pcs",
      allowDecimal: unitInfo?.allowDecimal ?? false,
    });
  }

  return {
    branches: branchesRaw.map(mapBranchOption),
    categories: catsRaw.map((c) => ({
      id: Number(c.id),
      name: String(c.name ?? ""),
    })),
    variants,
    users: usersRaw.map((u) => ({
      id: Number(u.id),
      name: String(u.name ?? "User"),
      email: String(u.email ?? ""),
    })),
  };
}

export async function fetchInventoryStocks(
  orgId: number,
): Promise<InventoryStockRow[]> {
  if (!orgId) return [];
  const rows = await InventoryStockModel.find({
    where: { organization: orgId },
    select: {
      id: true,
      branch: true,
      product: true,
      variant: true,
      quantity: true,
      reserved: true,
      reorderPoint: true,
      binLocation: true,
      updatedAt: true,
    },
    order: { id: "asc" },
  });
  return rows.map(mapStockRow);
}

export function buildStockViewRows({
  meta,
  stocks,
  branchFilter,
}: {
  meta: InventoryMetaBundle;
  stocks: readonly InventoryStockRow[];
  branchFilter: string;
}): StockViewRow[] {
  const branchMap = new Map(meta.branches.map((b) => [b.id, b]));
  const targetBranchId =
    branchFilter !== "all" ? Number(branchFilter) : null;

  const stockByVariant = new Map<number, InventoryStockRow[]>();
  for (const s of stocks) {
    if (targetBranchId && s.branchId !== targetBranchId) continue;
    const list = stockByVariant.get(s.variantId) ?? [];
    list.push(s);
    stockByVariant.set(s.variantId, list);
  }

  return meta.variants.map((v) => {
    const matching = stockByVariant.get(v.variantId) ?? [];
    if (targetBranchId) {
      const rec = matching[0];
      const quantity = rec ? rec.quantity : 0;
      const reserved = rec ? rec.reserved : 0;
      const available = Math.max(0, quantity - reserved);
      const reorderPoint = rec ? rec.reorderPoint : 5;
      return {
        key: `${targetBranchId}-${v.variantId}`,
        stockId: rec?.id ?? null,
        branchId: targetBranchId,
        branchName: branchMap.get(targetBranchId)?.name ?? "Branch",
        productId: v.productId,
        variantId: v.variantId,
        productName: v.productName,
        variantTitle: v.variantTitle,
        hasVariants: v.hasVariants,
        sku: v.sku,
        barcode: v.barcode,
        thumbnail: v.variantImage ?? v.thumbnail,
        categoryId: v.categoryId,
        categoryName: v.categoryName,
        unitShortName: v.unitShortName,
        allowDecimal: v.allowDecimal,
        costPrice: v.costPrice,
        sellingPrice: v.sellingPrice,
        quantity,
        reserved,
        available,
        reorderPoint,
        binLocation: rec?.binLocation ?? null,
        updatedAt: rec?.updatedAt ?? null,
        healthStatus: computeStockHealth(available, reorderPoint),
      };
    }

    const quantity = matching.reduce((sum, s) => sum + s.quantity, 0);
    const reserved = matching.reduce((sum, s) => sum + s.reserved, 0);
    const available = Math.max(0, quantity - reserved);
    const reorderPoint =
      matching.length > 0
        ? Math.max(...matching.map((s) => s.reorderPoint))
        : 5;

    const latestUpdatedAt = matching.reduce<string | null>((latest, row) => {
      if (!row.updatedAt) return latest;
      if (!latest || row.updatedAt > latest) return row.updatedAt;
      return latest;
    }, null);

    return {
      key: `all-${v.variantId}`,
      stockId: null,
      branchId: null,
      branchName:
        matching.length > 0
          ? `${matching.length} branch${matching.length === 1 ? "" : "es"}`
          : "No stock",
      productId: v.productId,
      variantId: v.variantId,
      productName: v.productName,
      variantTitle: v.variantTitle,
      hasVariants: v.hasVariants,
      sku: v.sku,
      barcode: v.barcode,
      thumbnail: v.variantImage ?? v.thumbnail,
      categoryId: v.categoryId,
      categoryName: v.categoryName,
      unitShortName: v.unitShortName,
      allowDecimal: v.allowDecimal,
      costPrice: v.costPrice,
      sellingPrice: v.sellingPrice,
      quantity,
      reserved,
      available,
      reorderPoint,
      binLocation: null,
      updatedAt: latestUpdatedAt,
      healthStatus: computeStockHealth(available, reorderPoint),
    };
  });
}

export async function adjustVariantStock({
  orgId,
  branchId,
  productId,
  variantId,
  userId,
  mode,
  type,
  quantityInput,
  reorderPoint,
  binLocation,
  unitCost,
  reason,
  referenceType = "manual",
  referenceId = null,
}: {
  orgId: number;
  branchId: number;
  productId: number;
  variantId: number;
  userId: number;
  mode: "add" | "subtract" | "set";
  type: InventoryMovementType;
  quantityInput: number;
  reorderPoint?: number;
  binLocation?: string | null;
  unitCost?: number | null;
  reason?: string | null;
  referenceType?: InventoryReferenceType;
  referenceId?: number | null;
}): Promise<InventoryStockRow> {
  if (!Number.isFinite(quantityInput) || quantityInput < 0) {
    throw new Error("Quantity must be a non-negative number.");
  }

  const existingRaw = await InventoryStockModel.findOne({
    where: {
      organization: orgId,
      branch: branchId,
      variant: variantId,
    },
  });

  const before = existingRaw ? Number(existingRaw.quantity ?? 0) : 0;
  let after: number;
  if (mode === "add") {
    after = Number((before + quantityInput).toFixed(3));
  } else if (mode === "subtract") {
    if (quantityInput > before) {
      throw new Error(
        `Insufficient stock (${before} available, cannot deduct ${quantityInput}).`,
      );
    }
    after = Number((before - quantityInput).toFixed(3));
  } else {
    after = Number(quantityInput.toFixed(3));
  }

  const change = Number((after - before).toFixed(3));
  const nextReorder =
    reorderPoint !== undefined
      ? reorderPoint
      : existingRaw
        ? Number(existingRaw.reorderPoint ?? 5)
        : 5;
  const nextBin =
    binLocation !== undefined
      ? binLocation?.trim() || null
      : existingRaw?.binLocation
        ? String(existingRaw.binLocation)
        : null;

  let stockId: number;
  if (existingRaw) {
    await InventoryStockModel.update({
      where: { id: Number(existingRaw.id) },
      data: {
        quantity: after,
        reorderPoint: nextReorder,
        binLocation: nextBin,
      },
    });
    stockId = Number(existingRaw.id);
  } else {
    const created = await InventoryStockModel.create({
      data: {
        organization: orgId,
        branch: branchId,
        product: productId,
        variant: variantId,
        quantity: after,
        reserved: 0,
        reorderPoint: nextReorder,
        binLocation: nextBin,
      },
    });
    stockId = Number(unwrapMutationRow(created)?.id ?? 0);
  }

  if (change !== 0 || !existingRaw) {
    await InventoryMovementModel.create({
      data: {
        organization: orgId,
        branch: branchId,
        product: productId,
        variant: variantId,
        type,
        quantityChange: change,
        quantityBefore: before,
        quantityAfter: after,
        unitCost: unitCost ?? null,
        reason: reason?.trim() || null,
        referenceType,
        referenceId,
        createdBy: userId || null,
      },
    });
  }

  // Trigger an in-app low/out-of-stock notification when stock crosses below alert point
  const crossedThreshold = before > nextReorder && after <= nextReorder;
  const hitZero = before > 0 && after <= 0;
  if (crossedThreshold || hitZero) {
    try {
      const [orgRow, branchRow, prodRow, varRow] = await Promise.all([
        OrganizationModel.findById(orgId),
        BranchModel.findById(branchId),
        ProductModel.findById(productId),
        ProductVariantModel.findById(variantId),
      ]);
      const ownerId = orgRow ? extractRelationId(orgRow.owner) : 0;
      if (ownerId) {
        const prodName = String(prodRow?.name ?? `Product #${productId}`);
        const varTitle =
          prodRow?.hasVariants && varRow?.title
            ? ` · ${String(varRow.title)}`
            : "";
        const branchName = String(branchRow?.name ?? `Branch #${branchId}`);
        const oid = orgRow?.oid ? String(orgRow.oid) : "";
        const bid = branchRow?.bid ? String(branchRow.bid) : "";
        await NotificationModel.create({
          data: {
            user: ownerId,
            organization: orgId,
            branch: branchId,
            type: after <= 0 ? "inventory_out_of_stock" : "inventory_low_stock",
            channel: "in_app",
            title:
              after <= 0
                ? `Out of stock: ${prodName}${varTitle}`
                : `Low stock alert: ${prodName}${varTitle}`,
            message: `${branchName} has ${after} remaining (alert threshold ≤ ${nextReorder}).`,
            actionUrl: oid && bid ? `/${oid}/${bid}/inventory/stock` : null,
            metadata: { productId, variantId, branchId, after, nextReorder },
          },
        });
      }
    } catch {
      // Best-effort notification: never fail stock adjustments
    }
  }

  const fresh = stockId ? await InventoryStockModel.findById(stockId) : null;
  return mapStockRow(
    fresh ?? {
      id: stockId,
      branch: branchId,
      product: productId,
      variant: variantId,
      quantity: after,
      reserved: existingRaw ? Number(existingRaw.reserved ?? 0) : 0,
      reorderPoint: nextReorder,
      binLocation: nextBin,
    },
  );
}

export type PaginatedMovementsResult = {
  movements: InventoryMovementRow[];
  total: number;
  page: number;
  pages: number;
};

export const EMPTY_PAGINATED_MOVEMENTS: PaginatedMovementsResult = {
  movements: [],
  total: 0,
  page: 1,
  pages: 1,
};

export type MovementDirectionTab =
  | "all"
  | "in"
  | "out"
  | "loss"
  | "adjustment"
  | "transfers";

export type MovementSortField = "id" | "createdAt" | "quantityChange" | "type";

const DIRECTION_TAB_TYPES: Record<
  Exclude<MovementDirectionTab, "all">,
  InventoryMovementType[]
> = {
  in: ["stock_in", "opening", "return", "transfer_in"],
  out: ["sale", "transfer_out"],
  loss: ["damage", "lost", "expired"],
  adjustment: ["adjustment"],
  transfers: ["transfer_in", "transfer_out"],
};

function buildMovementWhere({
  orgId,
  branchFilter,
  typeFilter,
  directionTab = "all",
  matchedVariantIds,
}: {
  orgId: number;
  branchFilter: string;
  typeFilter: string;
  directionTab?: MovementDirectionTab;
  matchedVariantIds?: number[];
}): Record<string, any> {
  const andClauses: Record<string, any>[] = [{ organization: orgId }];

  if (branchFilter !== "all") {
    andClauses.push({ branch: Number(branchFilter) });
  }
  if (directionTab !== "all") {
    andClauses.push({ type: { in: DIRECTION_TAB_TYPES[directionTab] } });
  }
  if (typeFilter !== "all") {
    andClauses.push({ type: typeFilter });
  }
  if (matchedVariantIds) {
    andClauses.push({
      variant:
        matchedVariantIds.length > 0 ? { in: matchedVariantIds } : -1,
    });
  }

  return andClauses.length === 1 ? andClauses[0]! : { AND: andClauses };
}

export async function fetchPaginatedMovements({
  orgId,
  page,
  pageSize,
  branchFilter,
  typeFilter,
  directionTab = "all",
  searchQuery,
  allVariants,
  sortField = "id",
  sortDirection = "desc",
}: {
  orgId: number;
  page: number;
  pageSize: number;
  branchFilter: string;
  typeFilter: string;
  directionTab?: MovementDirectionTab;
  searchQuery: string;
  allVariants: readonly TrackedVariantMeta[];
  sortField?: MovementSortField;
  sortDirection?: "asc" | "desc";
}): Promise<PaginatedMovementsResult> {
  if (!orgId) return EMPTY_PAGINATED_MOVEMENTS;

  const needle = searchQuery.trim();
  const matchedVariantIds = needle
    ? allVariants
        .filter((v) => matchesVariantSearch(v, needle))
        .map((v) => v.variantId)
    : undefined;

  const where = buildMovementWhere({
    orgId,
    branchFilter,
    typeFilter,
    directionTab,
    matchedVariantIds,
  });

  const paged = await InventoryMovementModel.paginate({
    where,
    order: { [sortField]: sortDirection },
    page,
    perpage: pageSize,
  });

  return {
    movements: paged.results.map(mapMovementRow),
    total: paged.total,
    page: paged.page,
    pages: paged.pages,
  };
}

export type InventoryExportFormat = "csv" | "tsv" | "json" | "ndjson" | "sql";

export async function exportMovements({
  orgId,
  orgName,
  format,
  branchFilter,
  typeFilter,
  directionTab = "all",
  searchQuery,
  allVariants,
}: {
  orgId: number;
  orgName: string;
  format: InventoryExportFormat;
  branchFilter: string;
  typeFilter: string;
  directionTab?: MovementDirectionTab;
  searchQuery: string;
  allVariants: readonly TrackedVariantMeta[];
}) {
  const needle = searchQuery.trim();
  const matchedVariantIds = needle
    ? allVariants
        .filter((v) => matchesVariantSearch(v, needle))
        .map((v) => v.variantId)
    : undefined;

  const where = buildMovementWhere({
    orgId,
    branchFilter,
    typeFilter,
    directionTab,
    matchedVariantIds,
  });
  const safeSlug = orgName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return InventoryMovementModel.export({
    where,
    select: {
      id: true,
      type: true,
      quantityChange: true,
      quantityBefore: true,
      quantityAfter: true,
      unitCost: true,
      reason: true,
      referenceType: true,
      createdAt: true,
    },
    headers: {
      id: "ID",
      type: "Type",
      quantityChange: "Change",
      quantityBefore: "Before",
      quantityAfter: "After",
      unitCost: "Unit Cost",
      reason: "Reason",
      referenceType: "Source",
      createdAt: "Date",
    },
    order: { id: "desc" },
    format,
    bom: format === "csv",
    pretty: format === "json",
    filename: `${safeSlug || "inventory"}-movements.${format}`,
    trigger: true,
  });
}

export async function fetchMovementsInRange({
  orgId,
  branchId,
  from,
  to,
}: {
  orgId: number;
  branchId?: number | null;
  from?: string;
  to?: string;
}): Promise<InventoryMovementRow[]> {
  if (!orgId) return [];
  const andClauses: Record<string, any>[] = [{ organization: orgId }];
  if (branchId && branchId > 0) {
    andClauses.push({ branch: branchId });
  }
  if (from) {
    andClauses.push({
      createdAt: { gte: new Date(`${from}T00:00:00.000`) },
    });
  }
  if (to) {
    andClauses.push({
      createdAt: { lte: new Date(`${to}T23:59:59.999`) },
    });
  }
  const where = andClauses.length === 1 ? andClauses[0]! : { AND: andClauses };
  const rows = await InventoryMovementModel.find({
    where,
    select: {
      id: true,
      branch: true,
      product: true,
      variant: true,
      type: true,
      quantityChange: true,
      quantityBefore: true,
      quantityAfter: true,
      unitCost: true,
      reason: true,
      referenceType: true,
      referenceId: true,
      createdBy: true,
      createdAt: true,
    },
    order: { id: "desc" },
  });
  return rows.map(mapMovementRow);
}

export type DamagedProductSummary = {
  variantId: number;
  label: string;
  sku: string | null;
  unitShortName: string;
  allowDecimal: boolean;
  damagedQty: number;
  lossValue: number;
  incidents: number;
  lastType: "damage" | "lost" | "expired";
  lastDate: string | null;
  lastReason: string | null;
};

export type DailyMovementSeriesPoint = {
  dateKey: string;
  label: string;
  stockIn: number;
  returns: number;
  outAndLoss: number;
};

export type LossBreakdownPoint = {
  type: "damage" | "lost" | "expired";
  label: string;
  qty: number;
  lossValue: number;
  incidents: number;
};

export type MovementsSummary = {
  newStockQty: number;
  newStockCount: number;
  newStockCost: number;
  stockInQty: number;
  stockInValue: number;
  stockInCount: number;
  stockOutQty: number;
  stockOutValue: number;
  stockOutCount: number;
  returnQty: number;
  returnCount: number;
  damagedQty: number;
  damageCount: number;
  damageLoss: number;
  lossBreakdown: LossBreakdownPoint[];
  transferInQty: number;
  transferOutQty: number;
  salesQty: number;
  adjustmentNetQty: number;
  adjustmentValue: number;
  adjustmentCount: number;
  fastMovingVariantIds: number[];
  highAdjustmentVariantIds: number[];
  activeVariantIds: number[];
  damagedProducts: DamagedProductSummary[];
  dailySeries: DailyMovementSeriesPoint[];
};

export function summarizeMovements(
  movements: readonly InventoryMovementRow[],
  variantMap: ReadonlyMap<number, TrackedVariantMeta>,
): MovementsSummary {
  let newStockQty = 0;
  let newStockCount = 0;
  let newStockCost = 0;
  let stockInQty = 0;
  let stockInValue = 0;
  let stockInCount = 0;
  let stockOutQty = 0;
  let stockOutValue = 0;
  let stockOutCount = 0;
  let returnQty = 0;
  let returnCount = 0;
  let damagedQty = 0;
  let damageCount = 0;
  let damageLoss = 0;
  let transferInQty = 0;
  let transferOutQty = 0;
  let salesQty = 0;
  let adjustmentNetQty = 0;
  let adjustmentValue = 0;
  let adjustmentCount = 0;

  const lossBuckets: Record<
    "damage" | "lost" | "expired",
    { label: string; qty: number; lossValue: number; incidents: number }
  > = {
    damage: { label: "Damaged", qty: 0, lossValue: 0, incidents: 0 },
    lost: { label: "Lost / Missing", qty: 0, lossValue: 0, incidents: 0 },
    expired: { label: "Expired", qty: 0, lossValue: 0, incidents: 0 },
  };

  const outByVariant = new Map<number, number>();
  const manualAdjCountByVariant = new Map<number, number>();
  const activeVariantSet = new Set<number>();
  const damagedByVariant = new Map<number, DamagedProductSummary>();
  const byDay = new Map<
    string,
    { stockIn: number; returns: number; outAndLoss: number }
  >();

  for (const m of movements) {
    const absQty = Math.abs(m.quantityChange);
    const v = variantMap.get(m.variantId);
    const unitCost = m.unitCost ?? v?.costPrice ?? 0;
    activeVariantSet.add(m.variantId);

    let dayBucket: {
      stockIn: number;
      returns: number;
      outAndLoss: number;
    } | null = null;
    if (m.createdAt) {
      const parsed = new Date(m.createdAt);
      if (!Number.isNaN(parsed.getTime())) {
        const y = parsed.getFullYear();
        const mo = String(parsed.getMonth() + 1).padStart(2, "0");
        const da = String(parsed.getDate()).padStart(2, "0");
        const key = `${y}-${mo}-${da}`;
        dayBucket = byDay.get(key) ?? {
          stockIn: 0,
          returns: 0,
          outAndLoss: 0,
        };
        byDay.set(key, dayBucket);
      }
    }

    if (m.type === "stock_in" || m.type === "opening") {
      const added = Math.max(0, m.quantityChange);
      const val = added * unitCost;
      newStockQty += added;
      newStockCount += 1;
      newStockCost += val;
      stockInQty += added;
      stockInValue += val;
      stockInCount += 1;
      if (dayBucket) dayBucket.stockIn += added;
    } else if (m.type === "return") {
      const ret = Math.max(0, m.quantityChange);
      returnQty += ret;
      returnCount += 1;
      stockInQty += ret;
      stockInValue += ret * unitCost;
      stockInCount += 1;
      if (dayBucket) dayBucket.returns += ret;
    } else if (
      m.type === "damage" ||
      m.type === "lost" ||
      m.type === "expired"
    ) {
      damagedQty += absQty;
      damageCount += 1;
      const loss = absQty * unitCost;
      damageLoss += loss;
      manualAdjCountByVariant.set(
        m.variantId,
        (manualAdjCountByVariant.get(m.variantId) ?? 0) + 1,
      );
      if (dayBucket) dayBucket.outAndLoss += absQty;

      const bucket = lossBuckets[m.type];
      bucket.qty = Number((bucket.qty + absQty).toFixed(3));
      bucket.lossValue = Number((bucket.lossValue + loss).toFixed(2));
      bucket.incidents += 1;

      const label = v
        ? v.hasVariants
          ? `${v.productName} · ${v.variantTitle}`
          : v.productName
        : `Product #${m.productId}`;
      const existing = damagedByVariant.get(m.variantId);
      if (existing) {
        existing.damagedQty = Number((existing.damagedQty + absQty).toFixed(3));
        existing.lossValue = Number((existing.lossValue + loss).toFixed(2));
        existing.incidents += 1;
      } else {
        damagedByVariant.set(m.variantId, {
          variantId: m.variantId,
          label,
          sku: v?.sku ?? null,
          unitShortName: v?.unitShortName ?? "pcs",
          allowDecimal: v?.allowDecimal ?? false,
          damagedQty: Number(absQty.toFixed(3)),
          lossValue: Number(loss.toFixed(2)),
          incidents: 1,
          lastType: m.type,
          lastDate: m.createdAt,
          lastReason: m.reason,
        });
      }
    } else if (m.type === "transfer_in") {
      const added = Math.max(0, m.quantityChange);
      transferInQty += added;
      stockInQty += added;
      stockInValue += added * unitCost;
      stockInCount += 1;
      if (dayBucket) dayBucket.stockIn += added;
    } else if (m.type === "transfer_out") {
      transferOutQty += absQty;
      stockOutQty += absQty;
      stockOutValue += absQty * unitCost;
      stockOutCount += 1;
      outByVariant.set(
        m.variantId,
        (outByVariant.get(m.variantId) ?? 0) + absQty,
      );
      if (dayBucket) dayBucket.outAndLoss += absQty;
    } else if (m.type === "sale") {
      salesQty += absQty;
      stockOutQty += absQty;
      stockOutValue += absQty * unitCost;
      stockOutCount += 1;
      outByVariant.set(
        m.variantId,
        (outByVariant.get(m.variantId) ?? 0) + absQty,
      );
      if (dayBucket) dayBucket.outAndLoss += absQty;
    } else if (m.type === "adjustment") {
      adjustmentNetQty += m.quantityChange;
      adjustmentValue += m.quantityChange * unitCost;
      adjustmentCount += 1;
      manualAdjCountByVariant.set(
        m.variantId,
        (manualAdjCountByVariant.get(m.variantId) ?? 0) + 1,
      );
      if (dayBucket) {
        if (m.quantityChange >= 0) dayBucket.stockIn += m.quantityChange;
        else dayBucket.outAndLoss += absQty;
      }
    }
  }

  const fastMovingVariantIds = Array.from(outByVariant.entries())
    .filter(([, qty]) => qty >= 10)
    .map(([id]) => id);
  const highAdjustmentVariantIds = Array.from(manualAdjCountByVariant.entries())
    .filter(([, cnt]) => cnt >= 3)
    .map(([id]) => id);

  const damagedProducts = Array.from(damagedByVariant.values()).sort(
    (a, b) => b.damagedQty - a.damagedQty || b.lossValue - a.lossValue,
  );

  const lossBreakdown: LossBreakdownPoint[] = (
    ["damage", "lost", "expired"] as const
  ).map((type) => ({
    type,
    label: lossBuckets[type].label,
    qty: lossBuckets[type].qty,
    lossValue: lossBuckets[type].lossValue,
    incidents: lossBuckets[type].incidents,
  }));

  const dayFmt = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  });
  const dailySeries = Array.from(byDay.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateKey, counts]) => {
      const [y, m, d] = dateKey.split("-").map(Number);
      const label =
        y && m && d ? dayFmt.format(new Date(y, m - 1, d)) : dateKey;
      return {
        dateKey,
        label,
        stockIn: Number(counts.stockIn.toFixed(3)),
        returns: Number(counts.returns.toFixed(3)),
        outAndLoss: Number(counts.outAndLoss.toFixed(3)),
      };
    });

  return {
    newStockQty: Number(newStockQty.toFixed(3)),
    newStockCount,
    newStockCost: Number(newStockCost.toFixed(2)),
    stockInQty: Number(stockInQty.toFixed(3)),
    stockInValue: Number(stockInValue.toFixed(2)),
    stockInCount,
    stockOutQty: Number(stockOutQty.toFixed(3)),
    stockOutValue: Number(stockOutValue.toFixed(2)),
    stockOutCount,
    returnQty: Number(returnQty.toFixed(3)),
    returnCount,
    damagedQty: Number(damagedQty.toFixed(3)),
    damageCount,
    damageLoss: Number(damageLoss.toFixed(2)),
    lossBreakdown,
    transferInQty: Number(transferInQty.toFixed(3)),
    transferOutQty: Number(transferOutQty.toFixed(3)),
    salesQty: Number(salesQty.toFixed(3)),
    adjustmentNetQty: Number(adjustmentNetQty.toFixed(3)),
    adjustmentValue: Number(adjustmentValue.toFixed(2)),
    adjustmentCount,
    fastMovingVariantIds,
    highAdjustmentVariantIds,
    activeVariantIds: Array.from(activeVariantSet),
    damagedProducts,
    dailySeries,
  };
}

function toLocalYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function shiftYmd(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = y && m && d ? new Date(y, m - 1, d) : new Date();
  dt.setDate(dt.getDate() + deltaDays);
  return toLocalYmd(dt);
}

export function getLocalMovementYmd(createdAt: string | null): string | null {
  if (!createdAt) return null;
  const parsed = new Date(createdAt);
  if (Number.isNaN(parsed.getTime())) return null;
  return toLocalYmd(parsed);
}

export type KpiSparklines = {
  closingStockValueAtEnd: number;
  inventoryValue: number[];
  stockIn: number[];
  stockOut: number[];
  adjustment: number[];
  loss: number[];
};

/**
 * Builds genuine daily sparkline arrays for each KPI card over the selected window
 * (expanding to at least 7 days ending at `endYmd` so single-day presets still draw a trend).
 */
export function buildKpiSparklines({
  movementsSinceStart,
  from,
  to,
  currentTotalCostValue,
  variantMap,
}: {
  movementsSinceStart: readonly InventoryMovementRow[];
  from?: string;
  to?: string;
  currentTotalCostValue: number;
  variantMap: ReadonlyMap<number, TrackedVariantMeta>;
}): KpiSparklines {
  const todayYmd = toLocalYmd(new Date());
  const endYmd = to || todayYmd;

  // Ensure at least a 7-day trend window, capped at 30 days for clean sparklines.
  const minWindowStart = shiftYmd(endYmd, -6);
  const maxWindowStart = shiftYmd(endYmd, -29);
  let startYmd = from && from < minWindowStart ? from : minWindowStart;
  if (startYmd < maxWindowStart) startYmd = maxWindowStart;

  const dayKeys: string[] = [];
  let cursor = startYmd;
  while (cursor <= endYmd && dayKeys.length < 35) {
    dayKeys.push(cursor);
    cursor = shiftYmd(cursor, 1);
  }
  if (dayKeys.length === 0) dayKeys.push(endYmd);

  const buckets = new Map<
    string,
    {
      stockIn: number;
      stockOut: number;
      adjustment: number;
      loss: number;
      costDelta: number;
    }
  >();
  for (const key of dayKeys) {
    buckets.set(key, {
      stockIn: 0,
      stockOut: 0,
      adjustment: 0,
      loss: 0,
      costDelta: 0,
    });
  }

  let futureCostDelta = 0;

  for (const m of movementsSinceStart) {
    const dayKey = getLocalMovementYmd(m.createdAt);
    if (!dayKey) continue;

    const v = variantMap.get(m.variantId);
    const unitCost = m.unitCost ?? v?.costPrice ?? 0;
    const costDelta = m.quantityChange * unitCost;

    if (dayKey > endYmd) {
      futureCostDelta += costDelta;
      continue;
    }

    const bucket = buckets.get(dayKey);
    if (!bucket) continue;

    bucket.costDelta += costDelta;
    const absQty = Math.abs(m.quantityChange);
    const absCost = absQty * unitCost;
    if (
      m.type === "stock_in" ||
      m.type === "opening" ||
      m.type === "return" ||
      m.type === "transfer_in"
    ) {
      bucket.stockIn += Math.max(0, m.quantityChange) * unitCost;
    } else if (m.type === "sale" || m.type === "transfer_out") {
      bucket.stockOut += absCost;
    } else if (m.type === "adjustment") {
      bucket.adjustment += absCost;
    } else if (
      m.type === "damage" ||
      m.type === "lost" ||
      m.type === "expired"
    ) {
      bucket.loss += absCost;
    }
  }

  // Walk backwards from today's cost value so the curve ends accurately at `endYmd`.
  const closingStockValueAtEnd = Number(
    Math.max(0, currentTotalCostValue - futureCostDelta).toFixed(2),
  );
  const inventoryValue = new Array<number>(dayKeys.length);
  let runningCost = closingStockValueAtEnd;
  for (let i = dayKeys.length - 1; i >= 0; i--) {
    inventoryValue[i] = Number(runningCost.toFixed(2));
    const bucket = buckets.get(dayKeys[i]!)!;
    runningCost = Math.max(0, runningCost - bucket.costDelta);
  }

  return {
    closingStockValueAtEnd,
    inventoryValue,
    stockIn: dayKeys.map((k) => Number(buckets.get(k)!.stockIn.toFixed(2))),
    stockOut: dayKeys.map((k) => Number(buckets.get(k)!.stockOut.toFixed(2))),
    adjustment: dayKeys.map((k) =>
      Number(buckets.get(k)!.adjustment.toFixed(2)),
    ),
    loss: dayKeys.map((k) => Number(buckets.get(k)!.loss.toFixed(2))),
  };
}

export async function fetchTransfersBundle(orgId: number): Promise<{
  transfers: StockTransferRow[];
  items: StockTransferItemRow[];
}> {
  if (!orgId) return { transfers: [], items: [] };

  const [transfersRaw, itemsRaw] = await Promise.all([
    StockTransferModel.find({
      where: { organization: orgId },
      order: { id: "desc" },
    }),
    StockTransferItemModel.find({
      where: { organization: orgId },
      order: { id: "asc" },
    }),
  ]);

  return {
    transfers: transfersRaw.map(mapTransferRow),
    items: itemsRaw.map(mapTransferItemRow),
  };
}

export async function createStockTransfer({
  orgId,
  fromBranchId,
  toBranchId,
  note,
  userId,
  items,
  dispatchNow,
}: {
  orgId: number;
  fromBranchId: number;
  toBranchId: number;
  note: string;
  userId: number;
  items: { productId: number; variantId: number; quantity: number }[];
  dispatchNow: boolean;
}): Promise<StockTransferRow> {
  if (fromBranchId === toBranchId) {
    throw new Error("Source and destination branches must be different.");
  }
  if (items.length === 0) {
    throw new Error("Add at least one item to transfer.");
  }

  // Validate stock availability before mutating when dispatching immediately
  if (dispatchNow) {
    for (const item of items) {
      const existing = await InventoryStockModel.findOne({
        where: {
          organization: orgId,
          branch: fromBranchId,
          variant: item.variantId,
        },
      });
      const avail = existing ? Number(existing.quantity ?? 0) : 0;
      if (avail < item.quantity) {
        throw new Error(
          `Insufficient stock in source branch (available: ${avail}, requested: ${item.quantity}).`,
        );
      }
    }
  }

  const transferNumber = generateTransferNumber();
  const created = await StockTransferModel.create({
    data: {
      organization: orgId,
      fromBranch: fromBranchId,
      toBranch: toBranchId,
      transferNumber,
      status: dispatchNow ? "in_transit" : "draft",
      note: note.trim() || null,
      dispatchedAt: dispatchNow ? new Date() : null,
      createdBy: userId || null,
    },
  });
  const transferId = Number(unwrapMutationRow(created)?.id ?? 0);

  for (const item of items) {
    await StockTransferItemModel.create({
      data: {
        organization: orgId,
        transfer: transferId,
        product: item.productId,
        variant: item.variantId,
        quantity: item.quantity,
      },
    });

    if (dispatchNow) {
      await adjustVariantStock({
        orgId,
        branchId: fromBranchId,
        productId: item.productId,
        variantId: item.variantId,
        userId,
        mode: "subtract",
        type: "transfer_out",
        quantityInput: item.quantity,
        reason: `Transfer ${transferNumber}`,
        referenceType: "transfer",
        referenceId: transferId,
      });
    }
  }

  const fresh = await StockTransferModel.findById(transferId);
  return mapTransferRow(
    fresh ?? {
      id: transferId,
      fromBranch: fromBranchId,
      toBranch: toBranchId,
      transferNumber,
      status: dispatchNow ? "in_transit" : "draft",
      note: note.trim() || null,
    },
  );
}

export async function dispatchStockTransfer({
  orgId,
  transfer,
  items,
  userId,
}: {
  orgId: number;
  transfer: StockTransferRow;
  items: readonly StockTransferItemRow[];
  userId: number;
}) {
  if (transfer.status !== "draft") {
    throw new Error("Only draft transfers can be dispatched.");
  }

  for (const item of items) {
    const existing = await InventoryStockModel.findOne({
      where: {
        organization: orgId,
        branch: transfer.fromBranchId,
        variant: item.variantId,
      },
    });
    const avail = existing ? Number(existing.quantity ?? 0) : 0;
    if (avail < item.quantity) {
      throw new Error(
        `Insufficient stock in source branch (available: ${avail}, requested: ${item.quantity}).`,
      );
    }
  }

  for (const item of items) {
    await adjustVariantStock({
      orgId,
      branchId: transfer.fromBranchId,
      productId: item.productId,
      variantId: item.variantId,
      userId,
      mode: "subtract",
      type: "transfer_out",
      quantityInput: item.quantity,
      reason: `Transfer ${transfer.transferNumber}`,
      referenceType: "transfer",
      referenceId: transfer.id,
    });
  }

  await StockTransferModel.update({
    where: { id: transfer.id },
    data: {
      status: "in_transit",
      dispatchedAt: new Date(),
    },
  });
}

export async function receiveStockTransfer({
  orgId,
  transfer,
  items,
  userId,
}: {
  orgId: number;
  transfer: StockTransferRow;
  items: readonly StockTransferItemRow[];
  userId: number;
}) {
  if (transfer.status !== "in_transit") {
    throw new Error("Only in-transit transfers can be received.");
  }

  for (const item of items) {
    const qty = item.receivedQuantity ?? item.quantity;
    await adjustVariantStock({
      orgId,
      branchId: transfer.toBranchId,
      productId: item.productId,
      variantId: item.variantId,
      userId,
      mode: "add",
      type: "transfer_in",
      quantityInput: qty,
      reason: `Received ${transfer.transferNumber}`,
      referenceType: "transfer",
      referenceId: transfer.id,
    });
    await StockTransferItemModel.update({
      where: { id: item.id },
      data: { receivedQuantity: qty },
    });
  }

  await StockTransferModel.update({
    where: { id: transfer.id },
    data: {
      status: "received",
      receivedAt: new Date(),
    },
  });
}

export async function cancelStockTransfer({
  orgId,
  transfer,
  items,
  userId,
}: {
  orgId: number;
  transfer: StockTransferRow;
  items: readonly StockTransferItemRow[];
  userId: number;
}) {
  if (transfer.status === "received" || transfer.status === "cancelled") {
    throw new Error("This transfer can no longer be cancelled.");
  }

  if (transfer.status === "in_transit") {
    for (const item of items) {
      await adjustVariantStock({
        orgId,
        branchId: transfer.fromBranchId,
        productId: item.productId,
        variantId: item.variantId,
        userId,
        mode: "add",
        type: "return",
        quantityInput: item.quantity,
        reason: `Cancelled ${transfer.transferNumber}`,
        referenceType: "transfer",
        referenceId: transfer.id,
      });
    }
  }

  await StockTransferModel.update({
    where: { id: transfer.id },
    data: { status: "cancelled" },
  });
}

export async function bulkReceiveStock({
  orgId,
  branchId,
  userId,
  type,
  reason,
  items,
}: {
  orgId: number;
  branchId: number;
  userId: number;
  type: "stock_in" | "opening" | "return";
  reason?: string;
  items: ReadonlyArray<{
    productId: number;
    variantId: number;
    quantity: number;
    unitCost?: number | null;
  }>;
}) {
  if (items.length === 0) {
    throw new Error("Add at least one item to receive.");
  }

  for (const item of items) {
    await adjustVariantStock({
      orgId,
      branchId,
      productId: item.productId,
      variantId: item.variantId,
      userId,
      mode: "add",
      type,
      quantityInput: item.quantity,
      unitCost: item.unitCost ?? null,
      reason,
      referenceType: type === "stock_in" ? "purchase" : "manual",
    });
  }
}

export async function fetchAuditsBundle(orgId: number): Promise<{
  audits: StockAuditRow[];
  items: StockAuditItemRow[];
}> {
  if (!orgId) return { audits: [], items: [] };

  const [auditsRaw, itemsRaw] = await Promise.all([
    StockAuditModel.find({
      where: { organization: orgId },
      order: { id: "desc" },
    }),
    StockAuditItemModel.find({
      where: { organization: orgId },
      order: { id: "asc" },
    }),
  ]);

  return {
    audits: auditsRaw.map(mapAuditRow),
    items: itemsRaw.map(mapAuditItemRow),
  };
}

export async function createStockAudit({
  orgId,
  branchId,
  scopeLabel,
  note,
  userId,
  items,
}: {
  orgId: number;
  branchId: number;
  scopeLabel: string;
  note?: string;
  userId: number;
  items: ReadonlyArray<{
    productId: number;
    variantId: number;
    expectedQty: number;
    countedQty: number | null;
    unitCost: number;
  }>;
}): Promise<StockAuditRow> {
  const auditNumber = generateAuditNumber();
  const created = await StockAuditModel.create({
    data: {
      organization: orgId,
      branch: branchId,
      auditNumber,
      scopeLabel: scopeLabel.trim() || "All Items",
      status: "in_progress",
      note: note?.trim() || null,
      createdBy: userId || null,
    },
  });

  const row = unwrapMutationRow(created);
  const auditId = Number(row?.id ?? 0);
  if (!auditId) {
    throw new Error("Failed to create stock audit.");
  }

  for (const item of items) {
    await StockAuditItemModel.create({
      data: {
        organization: orgId,
        audit: auditId,
        product: item.productId,
        variant: item.variantId,
        expectedQty: item.expectedQty,
        countedQty: item.countedQty,
        unitCost: item.unitCost,
      },
    });
  }

  const fresh = await StockAuditModel.findById(auditId);
  return mapAuditRow(
    fresh ?? {
      id: auditId,
      branch: branchId,
      auditNumber,
      scopeLabel,
      status: "in_progress",
      note: note ?? null,
      createdBy: userId,
    },
  );
}

export async function saveStockAuditCounts({
  orgId,
  auditId,
  note,
  updates,
  newItems,
}: {
  orgId: number;
  auditId: number;
  note?: string;
  updates: ReadonlyArray<{ itemId: number; countedQty: number | null }>;
  newItems?: ReadonlyArray<{
    productId: number;
    variantId: number;
    expectedQty: number;
    countedQty: number | null;
    unitCost: number;
  }>;
}) {
  await StockAuditModel.update({
    where: { id: auditId },
    data: { note: note?.trim() || null },
  });

  for (const upd of updates) {
    await StockAuditItemModel.update({
      where: { id: upd.itemId },
      data: { countedQty: upd.countedQty },
    });
  }

  if (newItems && newItems.length > 0) {
    for (const item of newItems) {
      await StockAuditItemModel.create({
        data: {
          organization: orgId,
          audit: auditId,
          product: item.productId,
          variant: item.variantId,
          expectedQty: item.expectedQty,
          countedQty: item.countedQty,
          unitCost: item.unitCost,
        },
      });
    }
  }
}

export async function completeStockAudit({
  orgId,
  audit,
  userId,
  note,
  itemsToReconcile,
}: {
  orgId: number;
  audit: StockAuditRow;
  userId: number;
  note?: string;
  itemsToReconcile: ReadonlyArray<{
    itemId?: number;
    productId: number;
    variantId: number;
    expectedQty: number;
    countedQty: number;
    unitCost: number;
  }>;
}): Promise<number> {
  if (audit.status !== "in_progress") {
    throw new Error("Only in-progress audits can be completed.");
  }

  let adjustedCount = 0;
  for (const item of itemsToReconcile) {
    if (item.itemId) {
      await StockAuditItemModel.update({
        where: { id: item.itemId },
        data: { countedQty: item.countedQty },
      });
    } else {
      await StockAuditItemModel.create({
        data: {
          organization: orgId,
          audit: audit.id,
          product: item.productId,
          variant: item.variantId,
          expectedQty: item.expectedQty,
          countedQty: item.countedQty,
          unitCost: item.unitCost,
        },
      });
    }

    const diff = Number((item.countedQty - item.expectedQty).toFixed(3));
    if (diff !== 0) {
      await adjustVariantStock({
        orgId,
        branchId: audit.branchId,
        productId: item.productId,
        variantId: item.variantId,
        userId,
        mode: "set",
        type: "adjustment",
        quantityInput: item.countedQty,
        unitCost: item.unitCost,
        reason: `Stock Audit ${audit.auditNumber}${note?.trim() ? ` · ${note.trim()}` : ""}`,
        referenceType: "manual",
        referenceId: audit.id,
      });
      adjustedCount += 1;
    }
  }

  await StockAuditModel.update({
    where: { id: audit.id },
    data: {
      status: "completed",
      note: note?.trim() || null,
      completedAt: new Date(),
    },
  });

  return adjustedCount;
}

export async function cancelStockAudit(auditId: number) {
  await StockAuditModel.update({
    where: { id: auditId },
    data: { status: "cancelled" },
  });
}
