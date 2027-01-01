import { getNamespaceSettings, setNamespaceSettings } from "xanos";

export type BarcodeLabelSize = "small" | "medium" | "large";

export type ProductSettingsData = {
  defaultTaxRate: number;
  autoGenerateSku: boolean;
  skuPrefix: string;
  lowStockAlertThreshold: number;
  defaultBarcodeSize: BarcodeLabelSize;
};

const PRODUCTS_NAMESPACE = "products";

export const DEFAULT_PRODUCT_SETTINGS: ProductSettingsData = {
  defaultTaxRate: 0,
  autoGenerateSku: true,
  skuPrefix: "PRD",
  lowStockAlertThreshold: 5,
  defaultBarcodeSize: "medium",
};

function normalizeSettings(
  raw: Partial<ProductSettingsData>,
): ProductSettingsData {
  const tax = Number(raw.defaultTaxRate ?? DEFAULT_PRODUCT_SETTINGS.defaultTaxRate);
  const threshold = Number(
    raw.lowStockAlertThreshold ?? DEFAULT_PRODUCT_SETTINGS.lowStockAlertThreshold,
  );
  const size =
    raw.defaultBarcodeSize === "small" || raw.defaultBarcodeSize === "large"
      ? raw.defaultBarcodeSize
      : "medium";
  return {
    defaultTaxRate: Number.isFinite(tax) ? Math.min(100, Math.max(0, Number(tax.toFixed(2)))) : 0,
    autoGenerateSku:
      raw.autoGenerateSku !== undefined
        ? Boolean(raw.autoGenerateSku)
        : DEFAULT_PRODUCT_SETTINGS.autoGenerateSku,
    skuPrefix:
      String(raw.skuPrefix ?? DEFAULT_PRODUCT_SETTINGS.skuPrefix)
        .trim()
        .toUpperCase()
        .slice(0, 12) || "PRD",
    lowStockAlertThreshold: Number.isFinite(threshold)
      ? Math.max(0, Math.round(threshold))
      : DEFAULT_PRODUCT_SETTINGS.lowStockAlertThreshold,
    defaultBarcodeSize: size,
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
