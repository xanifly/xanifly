import { OrganizationIntegrationModel } from "xanos/db";
import { saveOrgIntegration } from "@/lib/integrationRegistry";
import { DEFAULT_AI_MODELS } from "./engine";
import type { AiProvider, OrgAiSettings } from "./types";

const AI_INTEGRATION_ID = "xanifly_ai";
const AI_IDENTIFIER = "default";

/**
 * Platform-level AI provider & API key strictly from environment variables.
 * Never supplied or stored per organization/user.
 */
export function resolveEnvAiConfig(): {
  provider: AiProvider;
  apiKey: string;
  model: string;
} {
  const explicit = String(process.env.AI_PROVIDER ?? "")
    .trim()
    .toLowerCase();
  const geminiKey = String(
    process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY ?? "",
  ).trim();
  const openaiKey = String(process.env.OPENAI_API_KEY ?? "").trim();
  const openrouterKey = String(process.env.OPENROUTER_API_KEY ?? "").trim();

  let provider: AiProvider = "gemini";
  let apiKey = geminiKey;

  if (explicit === "openai" && openaiKey) {
    provider = "openai";
    apiKey = openaiKey;
  } else if (explicit === "openrouter" && openrouterKey) {
    provider = "openrouter";
    apiKey = openrouterKey;
  } else if (explicit === "gemini" && geminiKey) {
    provider = "gemini";
    apiKey = geminiKey;
  } else if (geminiKey) {
    provider = "gemini";
    apiKey = geminiKey;
  } else if (openaiKey) {
    provider = "openai";
    apiKey = openaiKey;
  } else if (openrouterKey) {
    provider = "openrouter";
    apiKey = openrouterKey;
  }

  const model =
    String(process.env.AI_MODEL ?? "").trim() || DEFAULT_AI_MODELS[provider];

  return { provider, apiKey, model };
}

export function defaultOrgAiSettings(orgName = "Xanifly"): OrgAiSettings {
  const envAi = resolveEnvAiConfig();
  return {
    enabled: true,
    provider: envAi.provider,
    apiKey: "",
    model: envAi.model,
    name: `${orgName} Assistant`,
    language: "auto",
    tone: "professional",
    greeting: `Hello! Welcome to ${orgName}. How can I help you today?`,
    instructions:
      "Help customers find products, check stock availability, answer branch questions, and collect order details politely.",
    trustedOwnerPhones: [],
    voiceEnabled: true,
    useProductCatalog: true,
    useOrderLookup: true,
    useBranchInfo: true,
    knowledgeNotes: "",
    replyMode: "auto",
    activeChannels: ["whatsapp", "facebook", "live_chat"],
    handoffRule:
      "Transfer to a human staff member if the customer requests a refund, reports an issue, or asks for a supervisor.",
  };
}

function parseConfig(raw: unknown): Record<string, any> {
  if (typeof raw === "string" && raw.trim()) {
    try {
      return JSON.parse(raw) as Record<string, any>;
    } catch {
      return {};
    }
  }
  if (raw && typeof raw === "object") {
    return raw as Record<string, any>;
  }
  return {};
}

export async function getOrgAiSettings(
  orgId: number,
  orgName = "Xanifly",
): Promise<OrgAiSettings> {
  const base = defaultOrgAiSettings(orgName);
  const envAi = resolveEnvAiConfig();
  const conn: any = await OrganizationIntegrationModel.findOne({
    where: {
      organization: orgId,
      integration: AI_INTEGRATION_ID,
      identifier: AI_IDENTIFIER,
    },
  });
  if (!conn) return base;
  const parsed = parseConfig(conn.config);
  const phonesRaw = parsed.trustedOwnerPhones;
  const trustedOwnerPhones = Array.isArray(phonesRaw)
    ? phonesRaw.map((p) => String(p).trim()).filter(Boolean)
    : typeof phonesRaw === "string"
      ? phonesRaw
          .split(/[\n,]+/)
          .map((p) => p.trim())
          .filter(Boolean)
      : [];

  return {
    ...base,
    ...parsed,
    // Always override provider, apiKey, and model from platform .env
    provider: envAi.provider,
    apiKey: "",
    model: envAi.model,
    enabled:
      typeof parsed.enabled === "boolean"
        ? parsed.enabled
        : parsed.enabled === "false"
          ? false
          : base.enabled,
    trustedOwnerPhones,
    voiceEnabled:
      typeof parsed.voiceEnabled === "boolean"
        ? parsed.voiceEnabled
        : parsed.voiceEnabled === "false"
          ? false
          : true,
    useProductCatalog:
      typeof parsed.useProductCatalog === "boolean"
        ? parsed.useProductCatalog
        : parsed.useProductCatalog === "false"
          ? false
          : true,
    useOrderLookup:
      typeof parsed.useOrderLookup === "boolean"
        ? parsed.useOrderLookup
        : parsed.useOrderLookup === "false"
          ? false
          : true,
    useBranchInfo:
      typeof parsed.useBranchInfo === "boolean"
        ? parsed.useBranchInfo
        : parsed.useBranchInfo === "false"
          ? false
          : true,
    activeChannels: Array.isArray(parsed.activeChannels)
      ? parsed.activeChannels.map(String)
      : typeof parsed.activeChannels === "string" && parsed.activeChannels
        ? parsed.activeChannels.split(",").map((s) => s.trim()).filter(Boolean)
        : base.activeChannels,
  };
}

export async function saveOrgAiSettings(
  orgId: number,
  input: Partial<OrgAiSettings>,
  userId?: number | null,
): Promise<OrgAiSettings> {
  const current = await getOrgAiSettings(orgId);
  const existing: any = await OrganizationIntegrationModel.findOne({
    where: {
      organization: orgId,
      integration: AI_INTEGRATION_ID,
      identifier: AI_IDENTIFIER,
    },
  });

  const next: OrgAiSettings = {
    ...current,
    ...input,
    // Never persist provider/apiKey/model per organization
    apiKey: "",
    trustedOwnerPhones: Array.isArray(input.trustedOwnerPhones)
      ? input.trustedOwnerPhones.map((p) => String(p).trim()).filter(Boolean)
      : current.trustedOwnerPhones,
  };

  await saveOrgIntegration(
    orgId,
    {
      id: existing ? Number(existing.id) : undefined,
      integrationId: AI_INTEGRATION_ID,
      label: "Xanifly AI",
      identifier: AI_IDENTIFIER,
      branchId: "all",
      config: {
        enabled: String(next.enabled),
        name: next.name,
        language: next.language,
        tone: next.tone,
        greeting: next.greeting,
        instructions: next.instructions,
        voiceEnabled: String(next.voiceEnabled),
        useProductCatalog: String(next.useProductCatalog),
        useOrderLookup: String(next.useOrderLookup),
        useBranchInfo: String(next.useBranchInfo),
        knowledgeNotes: next.knowledgeNotes,
        replyMode: next.replyMode,
        handoffRule: next.handoffRule,
        trustedOwnerPhones: next.trustedOwnerPhones.join(","),
        activeChannels: next.activeChannels.join(","),
      } as Record<string, string>,
    },
    userId ?? undefined,
  );

  return next;
}
