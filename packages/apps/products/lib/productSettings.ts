import { getNamespaceSettings, setNamespaceSettings } from "xanos";

export type DefaultProductType = "physical" | "digital" | "service";
export type DefaultProductStatus = "active" | "draft";

export type ProductSettingsData = {
  autoGenerateSku: boolean;
  uniqueSkuValidation: boolean;
  skuPrefix: string;
  defaultTaxRate: number;
  defaultProductType: DefaultProductType;
  defaultStatus: DefaultProductStatus;
  defaultUnitId: number | null;
  defaultTrackInventory: boolean;
};

const PRODUCTS_NAMESPACE = "products";

export const DEFAULT_PRODUCT_SETTINGS: ProductSettingsData = {
  autoGenerateSku: true,
  uniqueSkuValidation: true,
  skuPrefix: "PRD",
  defaultTaxRate: 0,
  defaultProductType: "physical",
  defaultStatus: "active",
  defaultUnitId: null,
  defaultTrackInventory: true,
};

function normalizeSettings(
  raw: Partial<ProductSettingsData>,
): ProductSettingsData {
  const tax = Number(
    raw.defaultTaxRate ?? DEFAULT_PRODUCT_SETTINGS.defaultTaxRate,
  );
  const productType: DefaultProductType =
    raw.defaultProductType === "digital" || raw.defaultProductType === "service"
      ? raw.defaultProductType
      : "physical";
  const status: DefaultProductStatus =
    raw.defaultStatus === "draft" ? "draft" : "active";
  const unitIdNum = Number(raw.defaultUnitId ?? 0);
  return {
    autoGenerateSku:
      raw.autoGenerateSku !== undefined
        ? Boolean(raw.autoGenerateSku)
        : DEFAULT_PRODUCT_SETTINGS.autoGenerateSku,
    uniqueSkuValidation:
      raw.uniqueSkuValidation !== undefined
        ? Boolean(raw.uniqueSkuValidation)
        : DEFAULT_PRODUCT_SETTINGS.uniqueSkuValidation,
    skuPrefix:
      String(raw.skuPrefix ?? DEFAULT_PRODUCT_SETTINGS.skuPrefix)
        .trim()
        .toUpperCase()
        .slice(0, 12) || "PRD",
    defaultTaxRate: Number.isFinite(tax)
      ? Math.min(100, Math.max(0, Number(tax.toFixed(2))))
      : 0,
    defaultProductType: productType,
    defaultStatus: status,
    defaultUnitId:
      Number.isFinite(unitIdNum) && unitIdNum > 0 ? unitIdNum : null,
    defaultTrackInventory:
      raw.defaultTrackInventory !== undefined
        ? Boolean(raw.defaultTrackInventory)
        : DEFAULT_PRODUCT_SETTINGS.defaultTrackInventory,
  };
}

const PRODUCTS_SETTINGS_TTL_MS = 60_000;
const productSettingsCache = new Map<
  number,
  { expiresAt: number; data: ProductSettingsData }
>();

export function invalidateProductSettingsCache(orgId?: number): void {
  if (orgId) productSettingsCache.delete(orgId);
  else productSettingsCache.clear();
}

export async function getProductSettings(
  orgId: number,
): Promise<ProductSettingsData> {
  if (!orgId) return { ...DEFAULT_PRODUCT_SETTINGS };
  const cached = productSettingsCache.get(orgId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }
  const raw = await getNamespaceSettings<ProductSettingsData>(
    orgId,
    PRODUCTS_NAMESPACE,
    DEFAULT_PRODUCT_SETTINGS,
  );
  const normalized = normalizeSettings(raw);
  productSettingsCache.set(orgId, {
    expiresAt: Date.now() + PRODUCTS_SETTINGS_TTL_MS,
    data: normalized,
  });
  return normalized;
}

export async function saveProductSettings(
  orgId: number,
  patch: Partial<ProductSettingsData>,
): Promise<ProductSettingsData> {
  const next = normalizeSettings({ ...DEFAULT_PRODUCT_SETTINGS, ...patch });
  if (!orgId) return next;
  await setNamespaceSettings<ProductSettingsData>(
    orgId,
    PRODUCTS_NAMESPACE,
    next,
  );
  productSettingsCache.set(orgId, {
    expiresAt: Date.now() + PRODUCTS_SETTINGS_TTL_MS,
    data: next,
  });
  return next;
}
