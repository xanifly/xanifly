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
  channelId: string;
  label: string;
  identifier: string;
  branchId: string;
  aiEnabled: boolean;
  config: Record<string, string>;
  connectedAt: string;
};

export type ConnectedProviderConfig = {
  id: string;
  apiKey: string;
  apiSecret: string;
  extraValue?: string;
  sandbox: boolean;
  connectedAt: string;
};

function toStringRecord(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === "string") out[k] = v;
    else if (v !== null && v !== undefined) out[k] = String(v);
  }
  return out;
}

function toIsoString(val: unknown): string {
  if (val instanceof Date) return val.toISOString();
  if (typeof val === "string" && val) return val;
  return new Date().toISOString();
}

export async function fetchOrgIntegrations(
  orgId: number,
  category?: IntegrationCategory,
): Promise<{
  channels: Record<string, ConnectedChannelConfig>;
  providers: Record<string, ConnectedProviderConfig>;
}> {
  if (!orgId) return { channels: {}, providers: {} };

  const rows = await OrganizationIntegrationModel.find({
    where: category ? { organization: orgId, category } : { organization: orgId },
  });

  const channels: Record<string, ConnectedChannelConfig> = {};
  const providers: Record<string, ConnectedProviderConfig> = {};

  for (const row of rows) {
    const cfg = toStringRecord(row.config);
    const connectedAt = toIsoString(row.connectedAt ?? row.createdAt);

    if (row.category === "channel") {
      const branchId = extractRelationId(row.branch);
      channels[row.integration] = {
        channelId: row.integration,
        label: row.label ?? row.integration,
        identifier: row.identifier ?? "",
        branchId: branchId ? String(branchId) : "",
        aiEnabled: Boolean(row.aiEnabled),
        config: cfg,
        connectedAt,
      };
    } else {
      providers[row.integration] = {
        id: row.integration,
        apiKey: cfg.apiKey ?? row.identifier ?? "",
        apiSecret: cfg.apiSecret ?? "",
        extraValue: cfg.extraValue || undefined,
        sandbox: Boolean(row.sandbox),
        connectedAt,
      };
    }
  }

  return { channels, providers };
}

async function upsertOrgIntegration(
  orgId: number,
  integration: string,
  data: {
    category: IntegrationCategory;
    branch: number | null;
    label: string | null;
    identifier: string | null;
    config: Record<string, unknown>;
    sandbox: boolean;
    aiEnabled: boolean;
    connectedBy?: number | null;
  },
) {
  const existing = await OrganizationIntegrationModel.find({
    where: { organization: orgId, integration },
  });

  const existingRow = existing[0];
  if (existingRow) {
    await OrganizationIntegrationModel.update({
      where: { id: existingRow.id },
      data: {
        branch: data.branch,
        category: data.category,
        label: data.label,
        identifier: data.identifier,
        config: data.config,
        sandbox: data.sandbox,
        aiEnabled: data.aiEnabled,
        status: "active",
      },
    });
    return;
  }

  await OrganizationIntegrationModel.create({
    data: {
      organization: orgId,
      integration,
      category: data.category,
      branch: data.branch,
      label: data.label,
      identifier: data.identifier,
      config: data.config,
      sandbox: data.sandbox,
      aiEnabled: data.aiEnabled,
      status: "active",
      connectedBy: data.connectedBy ?? null,
    },
  });
}

export async function saveChannelIntegration(
  orgId: number,
  entry: ConnectedChannelConfig,
  connectedBy?: number | null,
) {
  const branchNum = Number(entry.branchId);
  await upsertOrgIntegration(orgId, entry.channelId, {
    category: "channel",
    branch: Number.isFinite(branchNum) && branchNum > 0 ? branchNum : null,
    label: entry.label,
    identifier: entry.identifier,
    config: entry.config,
    sandbox: false,
    aiEnabled: entry.aiEnabled,
    connectedBy,
  });
}

export async function saveProviderIntegration(
  orgId: number,
  category: "payment-gateway" | "courier",
  entry: ConnectedProviderConfig,
  connectedBy?: number | null,
) {
  await upsertOrgIntegration(orgId, entry.id, {
    category,
    branch: null,
    label: null,
    identifier: entry.apiKey,
    config: {
      apiKey: entry.apiKey,
      apiSecret: entry.apiSecret,
      ...(entry.extraValue ? { extraValue: entry.extraValue } : {}),
    },
    sandbox: entry.sandbox,
    aiEnabled: false,
    connectedBy,
  });
}

export async function disconnectOrgIntegration(
  orgId: number,
  integrationId: string,
) {
  const rows = await OrganizationIntegrationModel.find({
    where: { organization: orgId, integration: integrationId },
  });
  for (const row of rows) {
    await OrganizationIntegrationModel.delete({ where: { id: row.id } });
  }
}
