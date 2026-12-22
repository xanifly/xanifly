import xanosConfigs from "virtual:xanos-configs";
import { OrganizationIntegrationModel } from "xanos/db";
import {
  collectCategoryTabs,
  extractRelationId,
  formatCategoryLabel,
  orgBranchHref,
} from "@/lib/utils";
import type {
  IntegrationCategory,
  IntegrationConfig,
} from "@/types/integration";

export const INTEGRATION_CATEGORY_LABELS: Record<string, string> = {
  messaging: "Messaging",
  voice: "Voice",
  payment: "Payments",
  shipping: "Shipping",
  ai: "AI",
  analytics: "Analytics",
  storage: "Storage",
  webhook: "Webhooks",
  other: "Others",
};

const INTEGRATION_CATEGORY_ORDER = [
  "messaging",
  "voice",
  "payment",
  "shipping",
  "ai",
  "analytics",
  "storage",
  "webhook",
  "other",
] as const;

export function getIntegrationCategoryLabel(
  category?: IntegrationCategory | null,
): string {
  return formatCategoryLabel(category, INTEGRATION_CATEGORY_LABELS);
}

export function getIntegrationCategoryTabs(
  items: readonly { category?: IntegrationCategory | null }[],
): Array<{ key: string; label: string }> {
  return collectCategoryTabs(
    items,
    INTEGRATION_CATEGORY_LABELS,
    INTEGRATION_CATEGORY_ORDER,
  );
}

function collectIntegrationConfigs(): IntegrationConfig[] {
  const seen = new Map<string, IntegrationConfig>();

  for (const entry of xanosConfigs ?? []) {
    if (!entry || entry.kind !== "integration") continue;
    const cfg = entry.config as Partial<IntegrationConfig> | undefined;
    if (!cfg || typeof cfg !== "object") continue;
    if (cfg.type !== "integration") continue;
    if (!cfg.id || !cfg.name) continue;
    if (seen.has(cfg.id)) continue;
    seen.set(cfg.id, {
      ...(cfg as IntegrationConfig),
      category: cfg.category ?? "other",
    });
  }

  return Array.from(seen.values()).sort(
    (a, b) => (a.order ?? 100) - (b.order ?? 100),
  );
}

export function getRegisteredIntegrations(): IntegrationConfig[] {
  return collectIntegrationConfigs();
}

export function findIntegration(id: string): IntegrationConfig | null {
  const normalized = id.replace(/_/g, "-");
  return (
    collectIntegrationConfigs().find(
      (item) => item.id === id || item.id.replace(/_/g, "-") === normalized,
    ) ?? null
  );
}

export function integrationsCatalogHref(
  orgOid: string,
  branchBid: string,
): string {
  return `${orgBranchHref(orgOid, branchBid)}/settings/integrations`;
}

export function integrationHref(
  orgOid: string,
  branchBid: string,
  integration: Pick<IntegrationConfig, "id">,
): string {
  return `${integrationsCatalogHref(orgOid, branchBid)}/${encodeURIComponent(integration.id.replace(/_/g, "-"))}`;
}

export type ConnectedIntegrationConfig = {
  id?: number;
  integrationId: string;
  label: string;
  logo?: string | null;
  logoFile?: File | null;
  identifier: string;
  branchId: string;
  sandbox?: boolean;
  config: Record<string, string>;
};

export function resolveBranchNumericId(branchId?: string | null): number | null {
  if (!branchId || branchId === "all") return null;
  const num = Number(branchId);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function toStringRecord(raw: unknown): Record<string, string> {
  let parsed: unknown = raw;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return {};
    }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(parsed)) {
    if (typeof v === "string") out[k] = v;
    else if (v !== null && v !== undefined) out[k] = String(v);
  }
  return out;
}

export async function fetchOrgIntegrations(
  orgId: number,
  options?: { integration?: string },
): Promise<ConnectedIntegrationConfig[]> {
  if (!orgId) return [];

  const where: Record<string, unknown> = { organization: orgId };
  if (options?.integration) where.integration = options.integration;

  const rows = await OrganizationIntegrationModel.find({
    where,
    orderBy: { id: "asc" },
  });

  return rows.map((row) => {
    const cfg = toStringRecord(row.config);
    const logo = typeof row.logo === "string" ? row.logo : null;
    const identifier = row.identifier ?? cfg.identifier ?? cfg.apiKey ?? "";
    const rawBranchId = extractRelationId(row.branch);

    return {
      id: row.id,
      integrationId: row.integration,
      label: row.label ?? row.integration,
      logo,
      identifier,
      branchId: rawBranchId ? String(rawBranchId) : "all",
      sandbox: Boolean(row.sandbox),
      config: cfg,
    };
  });
}

export async function saveOrgIntegration(
  orgId: number,
  entry: ConnectedIntegrationConfig,
  connectedBy?: number | null,
): Promise<ConnectedIntegrationConfig> {
  const cleanIdentifier = entry.identifier?.trim() || null;

  if (cleanIdentifier) {
    const duplicates = await OrganizationIntegrationModel.find({
      where: {
        organization: orgId,
        integration: entry.integrationId,
        identifier: cleanIdentifier,
      },
    });
    const conflict = duplicates.find((row) => row.id !== entry.id);
    if (conflict) {
      throw new Error(
        `"${cleanIdentifier}" is already connected to this integration.`,
      );
    }
  }

  const branch = resolveBranchNumericId(entry.branchId);
  const label = entry.label?.trim() || null;
  const serializedConfig = JSON.stringify(entry.config);
  const sandbox = Boolean(entry.sandbox);

  let savedId: number;
  if (entry.id) {
    await OrganizationIntegrationModel.update({
      where: { id: entry.id },
      data: {
        branch,
        label,
        identifier: cleanIdentifier,
        ...(entry.logoFile !== undefined ? { logo: entry.logoFile } : {}),
        config: serializedConfig,
        sandbox,
        status: "active",
      },
    });
    savedId = entry.id;
  } else {
    const created = await OrganizationIntegrationModel.create({
      data: {
        organization: orgId,
        integration: entry.integrationId,
        branch,
        label,
        identifier: cleanIdentifier,
        ...(entry.logoFile !== undefined ? { logo: entry.logoFile } : {}),
        config: serializedConfig,
        sandbox,
        status: "active",
        connectedBy: connectedBy ?? null,
      },
    });

    const createdRow = created[0];
    if (!createdRow) {
      throw new Error("Could not create integration connection.");
    }
    savedId = createdRow.id;
  }

  const fresh = await OrganizationIntegrationModel.findById(savedId);
  const logo = typeof fresh?.logo === "string" ? fresh.logo : null;

  return {
    ...entry,
    id: savedId,
    branchId: entry.branchId || "all",
    logo: entry.logoFile === undefined ? entry.logo : logo,
    logoFile: undefined,
  };
}

export async function disconnectOrgIntegration(connectionId: number) {
  await OrganizationIntegrationModel.delete({ where: { id: connectionId } });
}
