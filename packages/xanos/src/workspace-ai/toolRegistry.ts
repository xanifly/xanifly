import xanosConfigs from "virtual:xanos-configs";
import type { AppConfig } from "@/types/app";
import { coreAiTools } from "./coreTools";
import { domainAiTools } from "./domainTools";
import type {
  AiRole,
  AiToolDefinition,
  AppAiActionItem,
  AppAiNavigateItem,
} from "./types";

export interface RegisteredAppAiCatalog {
  /** Lookup map supporting both canonical table names (`orders`) and export keys (`OrderModel`). */
  models: Map<string, { appId: string; canonicalName: string; model: any }>;
  /** Deduplicated map keyed strictly by canonical name (`model.table || exportKey`). */
  canonicalModels: Map<string, { appId: string; model: any }>;
  navigate: Map<string, { appId: string; item: AppAiNavigateItem }>;
  actions: Map<string, { appId: string; item: AppAiActionItem }>;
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

  return { models, canonicalModels, navigate, actions, customTools };
}

/**
 * Returns the compact universal toolset:
 *   get_schema, query, navigate, action, show_card, get_workspace_info
 *   + any custom tools declared inside apps' `config.ai.tools`.
 */
export function getAiToolsForRole(
  role: AiRole,
  permissions?: readonly string[] | null,
): AiToolDefinition[] {
  const { customTools } = collectAppAiCatalog(permissions);
  const all = [...domainAiTools, ...coreAiTools, ...customTools.map((c) => c.tool)];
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
