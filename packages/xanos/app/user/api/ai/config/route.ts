import { context } from "xanix";
import { Auth } from "@/auth/session";
import { OrganizationIntegrationModel } from "xanos/db";
import { canUserAccessOrg, isUserOrgOwner } from "@/workspace-ai/authGuard";

const INTEGRATION_KEY = "xanifly_ai";
const IDENTIFIER_KEY = "default";

export type SavedAiConfig = {
  enabled: boolean;
  dockMode: "call" | "chat";
  voice: string;
  name: string;
  language: "auto" | "en" | "bn";
  tone: "professional" | "friendly" | "concise";
};

const DEFAULT_CONFIG: SavedAiConfig = {
  enabled: true,
  dockMode: "chat",
  voice: "Aoede",
  name: "",
  language: "auto",
  tone: "professional",
};

function parseConfigJson(raw: unknown): Partial<SavedAiConfig> {
  if (typeof raw === "string" && raw.trim()) {
    try {
      return JSON.parse(raw) as Partial<SavedAiConfig>;
    } catch {
      return {};
    }
  }
  if (raw && typeof raw === "object") {
    return raw as Partial<SavedAiConfig>;
  }
  return {};
}

function normalizeConfig(input: Partial<SavedAiConfig>): SavedAiConfig {
  return {
    enabled: input.enabled !== false,
    dockMode: input.dockMode === "call" ? "call" : "chat",
    voice:
      typeof input.voice === "string" && input.voice.trim()
        ? input.voice.trim()
        : "Aoede",
    name: typeof input.name === "string" ? input.name.trim() : "",
    language:
      input.language === "bn" || input.language === "en"
        ? input.language
        : "auto",
    tone:
      input.tone === "friendly" || input.tone === "concise"
        ? input.tone
        : "professional",
  };
}

/**
 * GET /api/ai/config?orgId=...
 * Loads organization AI preferences from the database.
 */
export async function GET() {
  const user = Auth.data();
  if (!user) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const orgId = Number(context().query.get("orgId") ?? 0);
    if (!orgId) {
      return Response.json(
        { ok: false, error: "orgId is required." },
        { status: 400 },
      );
    }
    if (!(await canUserAccessOrg(user.id, orgId))) {
      return Response.json({ ok: false, error: "Forbidden" }, { status: 403 });
    }

    const row: any = await OrganizationIntegrationModel.findOne({
      where: {
        organization: orgId,
        integration: INTEGRATION_KEY,
        identifier: IDENTIFIER_KEY,
      },
    });

    const config = row
      ? normalizeConfig(parseConfigJson(row.config))
      : DEFAULT_CONFIG;

    return Response.json({ ok: true, config });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to load AI config.",
      },
      { status: 500 },
    );
  }
}

/**
 * POST /api/ai/config
 * Saves organization AI preferences to the database.
 */
export async function POST() {
  const user = Auth.data();
  if (!user) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await context().body<{
      orgId?: number;
      config?: Partial<SavedAiConfig>;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    if (!orgId || !body?.config) {
      return Response.json(
        { ok: false, error: "orgId and config are required." },
        { status: 400 },
      );
    }
    if (!(await isUserOrgOwner(user.id, orgId))) {
      return Response.json(
        { ok: false, error: "Forbidden: only the organization owner can update AI settings." },
        { status: 403 },
      );
    }

    const normalized = normalizeConfig(body.config);
    const existing: any = await OrganizationIntegrationModel.findOne({
      where: {
        organization: orgId,
        integration: INTEGRATION_KEY,
        identifier: IDENTIFIER_KEY,
      },
    });

    if (existing?.id) {
      await OrganizationIntegrationModel.update({
        where: { id: existing.id },
        data: {
          config: JSON.stringify(normalized),
          status: normalized.enabled ? "active" : "inactive",
        },
      });
    } else {
      await OrganizationIntegrationModel.create({
        data: {
          organization: orgId,
          branch: null,
          integration: INTEGRATION_KEY,
          label: "Workspace AI",
          identifier: IDENTIFIER_KEY,
          config: JSON.stringify(normalized),
          sandbox: false,
          status: normalized.enabled ? "active" : "inactive",
          connectedBy: user.id,
        },
      });
    }

    return Response.json({ ok: true, config: normalized });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to save AI config.",
      },
      { status: 500 },
    );
  }
}
