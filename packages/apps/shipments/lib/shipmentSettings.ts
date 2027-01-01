import { getNamespaceSettings, setNamespaceSettings } from "xanos";

export type ShipmentZone = {
  name: string;
  courier?: string;
  fee: number;
};

export type ShipmentSettingsData = {
  defaultCourier: string;
  shippingZones: ShipmentZone[];
  autoCreateOnOrderConfirm: boolean;
  delayedAlertEnabled: boolean;
  delayedAlertDays: number;
  defaultDispatchNote: string;
};

const SHIPMENTS_NAMESPACE = "shipments";

export const DEFAULT_SHIPPING_ZONES: ShipmentZone[] = [
  { name: "Inside City", fee: 60 },
  { name: "Outside City", fee: 120 },
];

export const DEFAULT_SHIPMENT_SETTINGS: ShipmentSettingsData = {
  defaultCourier: "",
  shippingZones: DEFAULT_SHIPPING_ZONES,
  autoCreateOnOrderConfirm: false,
  delayedAlertEnabled: true,
  delayedAlertDays: 7,
  defaultDispatchNote: "Call before delivery",
};

function normalizeFee(value: unknown, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Number(n.toFixed(2));
}

function normalizeZones(rawZones: unknown): ShipmentZone[] {
  if (!Array.isArray(rawZones)) {
    return DEFAULT_SHIPPING_ZONES.map((z) => ({ ...z }));
  }
  return rawZones
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const rec = item as Record<string, unknown>;
      const name = String(rec.name ?? "").trim();
      if (!name) return null;
      const courier = String(rec.courier ?? "").trim();
      return {
        name,
        ...(courier ? { courier } : {}),
        fee: normalizeFee(rec.fee, 0),
      };
    })
    .filter((z): z is ShipmentZone => z !== null);
}

function normalizeSettings(
  raw: Partial<ShipmentSettingsData> & {
    insideCityFee?: unknown;
    outsideCityFee?: unknown;
  },
): ShipmentSettingsData {
  const delayedAlertDays = Math.min(
    60,
    Math.max(
      1,
      Math.round(
        Number(
          raw.delayedAlertDays ?? DEFAULT_SHIPMENT_SETTINGS.delayedAlertDays,
        ) || DEFAULT_SHIPMENT_SETTINGS.delayedAlertDays,
      ),
    ),
  );
  const shippingZones = Array.isArray(raw.shippingZones)
    ? normalizeZones(raw.shippingZones)
    : raw.insideCityFee !== undefined || raw.outsideCityFee !== undefined
      ? [
          {
            name: "Inside City",
            fee: normalizeFee(
              raw.insideCityFee,
              DEFAULT_SHIPPING_ZONES[0]?.fee ?? 60,
            ),
          },
          {
            name: "Outside City",
            fee: normalizeFee(
              raw.outsideCityFee,
              DEFAULT_SHIPPING_ZONES[1]?.fee ?? 120,
            ),
          },
        ]
      : DEFAULT_SHIPPING_ZONES.map((z) => ({ ...z }));

  return {
    defaultCourier: String(raw.defaultCourier ?? "").trim(),
    shippingZones,
    autoCreateOnOrderConfirm:
      raw.autoCreateOnOrderConfirm !== undefined
        ? Boolean(raw.autoCreateOnOrderConfirm)
        : DEFAULT_SHIPMENT_SETTINGS.autoCreateOnOrderConfirm,
    delayedAlertEnabled:
      raw.delayedAlertEnabled !== undefined
        ? Boolean(raw.delayedAlertEnabled)
        : DEFAULT_SHIPMENT_SETTINGS.delayedAlertEnabled,
    delayedAlertDays,
    defaultDispatchNote: String(
      raw.defaultDispatchNote ?? DEFAULT_SHIPMENT_SETTINGS.defaultDispatchNote,
    ).trim(),
  };
}

export async function getShipmentSettings(
  orgId: number,
): Promise<ShipmentSettingsData> {
  if (!orgId) return { ...DEFAULT_SHIPMENT_SETTINGS };
  const raw = await getNamespaceSettings<ShipmentSettingsData>(
    orgId,
    SHIPMENTS_NAMESPACE,
    DEFAULT_SHIPMENT_SETTINGS,
  );
  return normalizeSettings(raw);
}

export async function saveShipmentSettings(
  orgId: number,
  patch: Partial<ShipmentSettingsData>,
): Promise<ShipmentSettingsData> {
  const next = normalizeSettings({ ...DEFAULT_SHIPMENT_SETTINGS, ...patch });
  if (!orgId) return next;
  await setNamespaceSettings<ShipmentSettingsData>(
    orgId,
    SHIPMENTS_NAMESPACE,
    next,
  );
  return next;
}

/**
 * Return zones applicable to a selected courier.
 * Exact courier matches override generic ("Any Courier") zones with the same name.
 */
export function getZonesForCourier(
  zones: readonly ShipmentZone[],
  courier?: string | null,
): ShipmentZone[] {
  const target = String(courier ?? "").trim().toLowerCase();
  const byName = new Map<string, ShipmentZone>();

  // First pass: generic fallback zones (no courier set)
  for (const z of zones) {
    if (z.courier && z.courier.trim()) continue;
    byName.set(z.name.trim().toLowerCase(), z);
  }

  // Second pass: courier-specific overrides
  if (target) {
    for (const z of zones) {
      if (!z.courier || z.courier.trim().toLowerCase() !== target) continue;
      byName.set(z.name.trim().toLowerCase(), z);
    }
  }

  return Array.from(byName.values());
}

/**
 * Resolve the configured shipping fee for a zone + optional courier.
 */
export async function resolveShippingFee(
  orgId: number,
  params: { zone?: string | null; courier?: string | null },
): Promise<number | null> {
  const zoneName = String(params.zone ?? "").trim().toLowerCase();
  if (!orgId || !zoneName) return null;
  const settings = await getShipmentSettings(orgId);
  const candidates = getZonesForCourier(settings.shippingZones, params.courier);
  const match = candidates.find(
    (z) => z.name.trim().toLowerCase() === zoneName,
  );
  return match ? match.fee : null;
}
