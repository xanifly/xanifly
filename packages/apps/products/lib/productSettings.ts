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

export async function getProductSettings(
  orgId: number,
): Promise<ProductSettingsData> {
  if (!orgId) return { ...DEFAULT_PRODUCT_SETTINGS };
  const raw = await getNamespaceSettings<ProductSettingsData>(
    orgId,
    PRODUCTS_NAMESPACE,
    DEFAULT_PRODUCT_SETTINGS,
  );
  return normalizeSettings(raw);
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
  return next;
}
