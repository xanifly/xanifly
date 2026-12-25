import xanosConfigs from "virtual:xanos-configs";
import type { AppConfig } from "@/types/app";
import type { IntegrationConfig } from "@/types/integration";
import { coreAiTools } from "./coreTools";
import { domainAiTools } from "./domainTools";
import type {
  AiRole,
  AiToolDefinition,
  AppAiActionItem,
  AppAiNavigateItem,
  AppAiSystemPrompt,
} from "./types";

export interface RegisteredAppAiCatalog {
  /** Lookup map supporting both canonical table names (`orders`) and export keys (`OrderModel`). */
  models: Map<string, { appId: string; canonicalName: string; model: any }>;
  /** Deduplicated map keyed strictly by canonical name (`model.table || exportKey`). */
  canonicalModels: Map<string, { appId: string; model: any }>;
  navigate: Map<string, { appId: string; item: AppAiNavigateItem }>;
  actions: Map<string, { appId: string; item: AppAiActionItem }>;
  systemPrompts: Array<{ appId: string; appName: string; item: AppAiSystemPrompt }>;
  customTools: Array<{ appId: string; tool: AiToolDefinition }>;
}

export function canAccessApp(
  appId: string,
  permissions?: readonly string[] | null,
): boolean {
  if (!permissions || permissions.length === 0) return true;
  if (permissions.includes("*") || permissions.includes("admin")) return true;
  const prefix = `${appId}:`;
  return permissions.some(
    (p) => p === appId || p === `${appId}.*` || p.startsWith(prefix),
  );
}

export function collectAppAiCatalog(
  permissions?: readonly string[] | null,
): RegisteredAppAiCatalog {
  const models = new Map<
    string,
    { appId: string; canonicalName: string; model: any }
  >();
  const canonicalModels = new Map<string, { appId: string; model: any }>();
  const navigate = new Map<string, { appId: string; item: AppAiNavigateItem }>();
  const actions = new Map<string, { appId: string; item: AppAiActionItem }>();
  const systemPrompts: Array<{
    appId: string;
    appName: string;
    item: AppAiSystemPrompt;
  }> = [];
  const customTools: Array<{ appId: string; tool: AiToolDefinition }> = [];
  const seenTools = new Set<string>();

  for (const entry of xanosConfigs ?? []) {
    if (!entry || entry.kind !== "app") continue;
    const cfg = entry.config as Partial<AppConfig> | undefined;
    if (!cfg?.id) continue;
    const appId = cfg.id;

    if (!canAccessApp(appId, permissions)) continue;

    // Unified `config.ai` object
    if (cfg.ai) {
      if (cfg.ai.models) {
        for (const [exportKey, model] of Object.entries(cfg.ai.models)) {
          if (!exportKey || !model) continue;
          const tableName =
            typeof (model as any)?.table === "string" && (model as any).table
              ? String((model as any).table)
              : exportKey;
          if (!canonicalModels.has(tableName)) {
            canonicalModels.set(tableName, { appId, model });
          }
          if (!models.has(tableName)) {
            models.set(tableName, { appId, canonicalName: tableName, model });
          }
          if (!models.has(exportKey)) {
            models.set(exportKey, { appId, canonicalName: tableName, model });
          }
        }
      }
      if (Array.isArray(cfg.ai.navigate)) {
        for (const item of cfg.ai.navigate) {
          if (item?.name && item?.url && !navigate.has(item.name)) {
            navigate.set(item.name, { appId, item });
          }
        }
      }
      if (Array.isArray(cfg.ai.actions)) {
        for (const item of cfg.ai.actions) {
          if (item?.name && !actions.has(item.name)) {
            actions.set(item.name, { appId, item });
          }
        }
      }
      if (Array.isArray(cfg.ai.system)) {
        const appName = String(cfg.name || appId);
        for (const item of cfg.ai.system) {
          if (item?.prompt?.trim()) {
            systemPrompts.push({ appId, appName, item });
          }
        }
      }
      if (Array.isArray(cfg.ai.tools)) {
        for (const tool of cfg.ai.tools) {
          if (tool?.name && !seenTools.has(tool.name)) {
            seenTools.add(tool.name);
            customTools.push({ appId, tool });
          }
        }
      }
    }

    // Legacy `aiTools` support
    if (Array.isArray(cfg.aiTools)) {
      for (const tool of cfg.aiTools) {
        if (tool?.name && !seenTools.has(tool.name)) {
          seenTools.add(tool.name);
          customTools.push({ appId, tool });
        }
      }
    }
  }

  return { models, canonicalModels, navigate, actions, systemPrompts, customTools };
}

const CHANNEL_TO_INTEGRATION_ID: Record<string, string> = {
  messenger: "facebook",
  fb: "facebook",
  ig: "instagram",
  wa: "whatsapp",
  tg: "telegram",
  web: "live_chat",
  live_chat: "live_chat",
  "live-chat": "live_chat",
};

/**
 * Returns scoped AI tools & system prompts declared inside the active
 * integration's `config.ai` (e.g. Facebook Messenger cards/buttons).
 * Returns empty lists when the channel has no matching integration AI config.
 */
export function getIntegrationAiForChannel(
  channelOrId: string | null | undefined,
  role: AiRole,
): {
  tools: AiToolDefinition[];
  systemPrompts: Array<{ integrationId: string; title: string; prompt: string }>;
} {
  const raw = String(channelOrId ?? "").trim().toLowerCase();
  if (!raw) return { tools: [], systemPrompts: [] };
  const targetId = CHANNEL_TO_INTEGRATION_ID[raw] ?? raw;

  const tools: AiToolDefinition[] = [];
  const systemPrompts: Array<{
    integrationId: string;
    title: string;
    prompt: string;
  }> = [];

  for (const entry of xanosConfigs ?? []) {
    if (!entry || entry.kind !== "integration") continue;
    const cfg = entry.config as Partial<IntegrationConfig> | undefined;
    if (!cfg?.id || !cfg.ai) continue;
    const idNorm = cfg.id.toLowerCase();
    if (idNorm !== targetId && idNorm !== raw) continue;

    if (Array.isArray(cfg.ai.tools)) {
      for (const tool of cfg.ai.tools) {
        if (!tool?.name) continue;
        const scope = tool.scope ?? "customer";
        const allowed =
          role === "workspace"
            ? scope === "workspace" || scope === "both"
            : scope === "customer" || scope === "both";
        if (allowed) tools.push(tool);
      }
    }
    if (Array.isArray(cfg.ai.system)) {
      const label = String(cfg.name || cfg.id);
      for (const item of cfg.ai.system) {
        if (!item?.prompt?.trim()) continue;
        const scope = item.scope ?? "customer";
        const allowed =
          role === "workspace"
            ? scope === "workspace" || scope === "both"
            : scope === "customer" || scope === "both";
        if (allowed) {
          systemPrompts.push({
            integrationId: cfg.id,
            title: String(item.title ?? "").trim() || label,
            prompt: item.prompt.trim(),
          });
        }
      }
    }
  }

  return { tools, systemPrompts };
}

/**
 * Returns scoped system prompt blocks declared inside apps' `config.ai.system`
 * for the requested AI role ("workspace" or "customer").
 */
export function getAiSystemPromptsForRole(
  role: AiRole,
  permissions?: readonly string[] | null,
): Array<{ appId: string; appName: string; title: string; prompt: string }> {
  const { systemPrompts } = collectAppAiCatalog(permissions);
  return systemPrompts
    .filter(({ item }) => {
      const scope = item.scope ?? "workspace";
      if (role === "workspace") {
        return scope === "workspace" || scope === "both";
      }
      return scope === "customer" || scope === "both";
    })
    .map(({ appId, appName, item }) => ({
      appId,
      appName,
      title: String(item.title ?? "").trim() || appName,
      prompt: item.prompt.trim(),
    }));
}

const DOMAIN_TOOL_APP_ID: Record<string, string> = {
  create_order: "orders",
  confirm_order: "orders",
  cancel_order: "orders",
  create_product: "products",
  update_product_status: "products",
  get_product_stock: "products",
  set_stock: "inventory",
  create_shipment: "shipments",
  cancel_shipment: "shipments",
};

/**
 * Returns the compact universal toolset:
 *   get_schema, query, navigate, action, show_card, get_workspace_info
 *   + typed domain tools (filtered by installed/permitted apps)
 *   + any custom tools declared inside apps' `config.ai.tools`.
 */
export function getAiToolsForRole(
  role: AiRole,
  permissions?: readonly string[] | null,
): AiToolDefinition[] {
  const { customTools } = collectAppAiCatalog(permissions);
  const allowedDomainTools = domainAiTools.filter((t) => {
    const requiredApp = DOMAIN_TOOL_APP_ID[t.name];
    return !requiredApp || canAccessApp(requiredApp, permissions);
  });
  const all = [
    ...allowedDomainTools,
    ...coreAiTools,
    ...customTools.map((c) => c.tool),
  ];
  return all.filter((tool) => {
    const scope = tool.scope ?? "workspace";
    if (role === "workspace") {
      return scope === "workspace" || scope === "both";
    }
    return scope === "customer" || scope === "both";
  });
}

export function findAiTool(
  name: string,
  role: AiRole,
  permissions?: readonly string[] | null,
): AiToolDefinition | null {
  return getAiToolsForRole(role, permissions).find((t) => t.name === name) ?? null;
}

export function serializeAiToolSpecs(
  role: AiRole,
  permissions?: readonly string[] | null,
) {
  return getAiToolsForRole(role, permissions).map((t) => ({
    name: t.name,
    description: t.description,
    requiresConfirmation: Boolean(t.requiresConfirmation),
    confirmationTitle: t.confirmationTitle ?? null,
    parameters: t.parameters ?? { type: "object" as const, properties: {} },
  }));
}
