import { getNamespaceSettings, setNamespaceSettings } from "xanos";

export type InventoryLabelSize = "sm" | "md" | "lg";

export type InventorySettingsData = {
  defaultReorderPoint: number;
  lowStockNotifications: boolean;
  allowNegativeStock: boolean;
  autoReserveOnOrder: boolean;
  requireAdjustmentReason: boolean;
  defaultLabelSize: InventoryLabelSize;
  labelShowStore: boolean;
  labelShowPrice: boolean;
  labelShowSku: boolean;
};

const INVENTORY_NAMESPACE = "inventory";

export const DEFAULT_INVENTORY_SETTINGS: InventorySettingsData = {
  defaultReorderPoint: 5,
  lowStockNotifications: true,
  allowNegativeStock: false,
  autoReserveOnOrder: true,
  requireAdjustmentReason: false,
  defaultLabelSize: "md",
  labelShowStore: true,
  labelShowPrice: true,
  labelShowSku: true,
};

function normalizeSettings(
  raw: Partial<InventorySettingsData>,
): InventorySettingsData {
  const rp = Number(
    raw.defaultReorderPoint ?? DEFAULT_INVENTORY_SETTINGS.defaultReorderPoint,
  );
  const labelSize: InventoryLabelSize =
    raw.defaultLabelSize === "sm" || raw.defaultLabelSize === "lg"
      ? raw.defaultLabelSize
      : "md";
  return {
    defaultReorderPoint: Number.isFinite(rp)
      ? Math.max(0, Math.round(rp))
      : DEFAULT_INVENTORY_SETTINGS.defaultReorderPoint,
    lowStockNotifications:
      raw.lowStockNotifications !== undefined
        ? Boolean(raw.lowStockNotifications)
        : DEFAULT_INVENTORY_SETTINGS.lowStockNotifications,
    allowNegativeStock:
      raw.allowNegativeStock !== undefined
        ? Boolean(raw.allowNegativeStock)
        : DEFAULT_INVENTORY_SETTINGS.allowNegativeStock,
    autoReserveOnOrder:
      raw.autoReserveOnOrder !== undefined
        ? Boolean(raw.autoReserveOnOrder)
        : DEFAULT_INVENTORY_SETTINGS.autoReserveOnOrder,
    requireAdjustmentReason:
      raw.requireAdjustmentReason !== undefined
        ? Boolean(raw.requireAdjustmentReason)
        : DEFAULT_INVENTORY_SETTINGS.requireAdjustmentReason,
    defaultLabelSize: labelSize,
    labelShowStore:
      raw.labelShowStore !== undefined
        ? Boolean(raw.labelShowStore)
        : DEFAULT_INVENTORY_SETTINGS.labelShowStore,
    labelShowPrice:
      raw.labelShowPrice !== undefined
        ? Boolean(raw.labelShowPrice)
        : DEFAULT_INVENTORY_SETTINGS.labelShowPrice,
    labelShowSku:
      raw.labelShowSku !== undefined
        ? Boolean(raw.labelShowSku)
        : DEFAULT_INVENTORY_SETTINGS.labelShowSku,
  };
}

const INVENTORY_SETTINGS_TTL_MS = 60_000;
const inventorySettingsCache = new Map<
  number,
  { expiresAt: number; data: InventorySettingsData }
>();

export function invalidateInventorySettingsCache(orgId?: number): void {
  if (orgId) inventorySettingsCache.delete(orgId);
  else inventorySettingsCache.clear();
}

export async function getInventorySettings(
  orgId: number,
): Promise<InventorySettingsData> {
  if (!orgId) return { ...DEFAULT_INVENTORY_SETTINGS };
  const cached = inventorySettingsCache.get(orgId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }
  const raw = await getNamespaceSettings<InventorySettingsData>(
    orgId,
    INVENTORY_NAMESPACE,
    DEFAULT_INVENTORY_SETTINGS,
  );
  const normalized = normalizeSettings(raw);
  inventorySettingsCache.set(orgId, {
    expiresAt: Date.now() + INVENTORY_SETTINGS_TTL_MS,
    data: normalized,
  });
  return normalized;
}

export async function saveInventorySettings(
  orgId: number,
  patch: Partial<InventorySettingsData>,
): Promise<InventorySettingsData> {
  const next = normalizeSettings({ ...DEFAULT_INVENTORY_SETTINGS, ...patch });
  if (!orgId) return next;
  await setNamespaceSettings<InventorySettingsData>(
    orgId,
    INVENTORY_NAMESPACE,
    next,
  );
  inventorySettingsCache.set(orgId, {
    expiresAt: Date.now() + INVENTORY_SETTINGS_TTL_MS,
    data: next,
  });
  return next;
}
