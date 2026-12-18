import { appconfigs } from "xanix";
import { extractRelationId, orgBranchHref } from "@/lib/utils";
import type {
  ChannelSubCategory,
  IntegrationCategory,
  IntegrationConfig,
} from "@/types/integration";
import { OrganizationIntegrationModel } from "../../xansql/main";

export const INTEGRATION_CATEGORY_LABELS: Record<IntegrationCategory, string> =
  {
    channel: "Channels",
    "payment-gateway": "Payment Gateways",
    courier: "Couriers",
  };

export const INTEGRATION_CATEGORY_SINGULAR_LABELS: Record<
  IntegrationCategory,
  string
> = {
  channel: "Channel",
  "payment-gateway": "Payment Gateway",
  courier: "Courier",
};

export const CHANNEL_CATEGORY_LABELS: Record<ChannelSubCategory, string> = {
  voice: "Voice & Telephony",
  messaging: "Messaging",
  web: "Web & Embed",
};

const TYPE_ALIAS_MAP: Record<string, IntegrationCategory> = {
  channel: "channel",
  channels: "channel",
  "payment-gateway": "payment-gateway",
  "payment-gateways": "payment-gateway",
  "payment-getway": "payment-gateway",
  "payment-getways": "payment-gateway",
  courier: "courier",
  couriers: "courier",
};

export function normalizeIntegrationType(
  raw?: string | null,
): IntegrationCategory | null {
  if (!raw) return null;
  return TYPE_ALIAS_MAP[raw.trim().toLowerCase()] ?? null;
}

function collectIntegrationConfigs(): IntegrationConfig[] {
  const seen = new Map<string, IntegrationConfig>();

  for (const cfg of Object.values(
    (appconfigs ?? {}) as Record<string, Partial<IntegrationConfig>>,
  )) {
    if (!cfg || typeof cfg !== "object") continue;
    if (cfg.type !== "integration") continue;
    if (!cfg.id || !cfg.slug || !cfg.name || !cfg.category) continue;
    if (seen.has(cfg.id)) continue;
    seen.set(cfg.id, cfg as IntegrationConfig);
  }

  return Array.from(seen.values()).sort(
    (a, b) => (a.order ?? 100) - (b.order ?? 100),
  );
}

export function getRegisteredIntegrations(): IntegrationConfig[] {
  return collectIntegrationConfigs();
}

export function getIntegrationsByCategory(
  category: IntegrationCategory,
): IntegrationConfig[] {
  return collectIntegrationConfigs().filter(
    (item) => item.category === category,
  );
}

export function findIntegration(idOrSlug: string): IntegrationConfig | null {
  return (
    collectIntegrationConfigs().find(
      (item) => item.id === idOrSlug || item.slug === idOrSlug,
    ) ?? null
  );
}

export function integrationsCatalogHref(
  orgOid: string,
  branchBid: string,
  category?: IntegrationCategory | null,
): string {
  const base = `${orgBranchHref(orgOid, branchBid)}/settings/integrations`;
  return category ? `${base}?type=${encodeURIComponent(category)}` : base;
}

export function integrationHref(
  orgOid: string,
  branchBid: string,
  integration: Pick<IntegrationConfig, "slug">,
): string {
  return `${orgBranchHref(orgOid, branchBid)}/settings/integrations/${encodeURIComponent(integration.slug)}`;
}

export type ConnectedChannelConfig = {
  id?: number;
  channelId: string;
  label: string;
  logo?: string | null;
  logoFile?: File | null;
  identifier: string;
  branchId: string;
  config: Record<string, string>;
};

export type ConnectedProviderConfig = {
  id?: number;
  integrationId: string;
  label?: string;
  logo?: string | null;
  logoFile?: File | null;
  branchId: string;
  apiKey: string;
  apiSecret: string;
  extraValue?: string;
  sandbox: boolean;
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
  options?: {
    category?: IntegrationCategory;
    integration?: string;
  },
): Promise<{
  channels: ConnectedChannelConfig[];
  providers: ConnectedProviderConfig[];
}> {
  if (!orgId) return { channels: [], providers: [] };

  const where: Record<string, unknown> = { organization: orgId };
  if (options?.category) where.category = options.category;
  if (options?.integration) where.integration = options.integration;

  const rows = await OrganizationIntegrationModel.find({
    where,
    orderBy: { id: "asc" },
  });

  const channels: ConnectedChannelConfig[] = [];
  const providers: ConnectedProviderConfig[] = [];

  for (const row of rows) {
    const cfg = toStringRecord(row.config);
    const logo = typeof row.logo === "string" ? row.logo : null;
    const identifier = row.identifier ?? cfg.identifier ?? "";
    const rawBranchId = extractRelationId(row.branch);
    const branchId = rawBranchId ? String(rawBranchId) : "all";

    if (row.category === "channel") {
      channels.push({
        id: row.id,
        channelId: row.integration,
        label: row.label ?? row.integration,
        logo,
        identifier,
        branchId,
        config: cfg,
      });
    } else {
      providers.push({
        id: row.id,
        integrationId: row.integration,
        label: row.label ?? undefined,
        logo,
        branchId,
        apiKey: cfg.apiKey ?? identifier,
        apiSecret: cfg.apiSecret ?? "",
        extraValue: cfg.extraValue || undefined,
        sandbox: Boolean(row.sandbox),
      });
    }
  }

  return { channels, providers };
}

async function upsertOrgIntegration(
  orgId: number,
  integration: string,
  data: {
    id?: number;
    category: IntegrationCategory;
    branch: number | null;
    label: string | null;
    identifier: string | null;
    logoFile?: File | null;
    config: Record<string, unknown>;
    sandbox: boolean;
    connectedBy?: number | null;
  },
): Promise<{ id: number; logo: string | null }> {
  const cleanIdentifier = data.identifier?.trim() || null;

  if (cleanIdentifier) {
    const duplicates = await OrganizationIntegrationModel.find({
      where: {
        organization: orgId,
        integration,
        identifier: cleanIdentifier,
      },
    });
    const conflict = duplicates.find((row) => row.id !== data.id);
    if (conflict) {
      throw new Error(
        `"${cleanIdentifier}" is already connected to this integration.`,
      );
    }
  }

  const serializedConfig = JSON.stringify(data.config);
  let savedId: number;
  if (data.id) {
    await OrganizationIntegrationModel.update({
      where: { id: data.id },
      data: {
        branch: data.branch,
        category: data.category,
        label: data.label,
        identifier: cleanIdentifier,
        ...(data.logoFile !== undefined ? { logo: data.logoFile } : {}),
        config: serializedConfig,
        sandbox: data.sandbox,
        status: "active",
      },
    });
    savedId = data.id;
  } else {
    const created = await OrganizationIntegrationModel.create({
      data: {
        organization: orgId,
        integration,
        category: data.category,
        branch: data.branch,
        label: data.label,
        identifier: cleanIdentifier,
        ...(data.logoFile !== undefined ? { logo: data.logoFile } : {}),
        config: serializedConfig,
        sandbox: data.sandbox,
        status: "active",
        connectedBy: data.connectedBy ?? null,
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
  return { id: savedId, logo };
}

export async function saveChannelIntegration(
  orgId: number,
  entry: ConnectedChannelConfig,
  connectedBy?: number | null,
): Promise<ConnectedChannelConfig> {
  const saved = await upsertOrgIntegration(orgId, entry.channelId, {
    id: entry.id,
    category: "channel",
    branch: resolveBranchNumericId(entry.branchId),
    label: entry.label,
    identifier: entry.identifier,
    logoFile: entry.logoFile,
    config: entry.config,
    sandbox: false,
    connectedBy,
  });

  return {
    ...entry,
    id: saved.id,
    branchId: entry.branchId || "all",
    logo: entry.logoFile === undefined ? entry.logo : saved.logo,
    logoFile: undefined,
  };
}

export async function saveProviderIntegration(
  orgId: number,
  category: "payment-gateway" | "courier",
  entry: ConnectedProviderConfig,
  connectedBy?: number | null,
): Promise<ConnectedProviderConfig> {
  const saved = await upsertOrgIntegration(orgId, entry.integrationId, {
    id: entry.id,
    category,
    branch: resolveBranchNumericId(entry.branchId),
    label: entry.label?.trim() || null,
    identifier: entry.apiKey,
    logoFile: entry.logoFile,
    config: {
      apiKey: entry.apiKey,
      apiSecret: entry.apiSecret,
      ...(entry.extraValue ? { extraValue: entry.extraValue } : {}),
    },
    sandbox: entry.sandbox,
    connectedBy,
  });

  return {
    ...entry,
    id: saved.id,
    branchId: entry.branchId || "all",
    logo: entry.logoFile === undefined ? entry.logo : saved.logo,
    logoFile: undefined,
  };
}

export async function disconnectOrgIntegration(connectionId: number) {
  await OrganizationIntegrationModel.delete({ where: { id: connectionId } });
}
