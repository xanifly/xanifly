import xanosConfigs from "virtual:xanos-configs";
import { Layers } from "lucide-react";
import { getSolutionDefinition } from "@/config/solutions";
import { Permission } from "@/lib/permissions";
import { collectCategoryTabs, formatCategoryLabel } from "@/lib/utils";
import type {
  AppAudience,
  AppCategory,
  AppConfig,
  AppIconComponent,
  AppPermission,
} from "@/types/app";

export const APP_CATEGORY_LABELS: Record<string, string> = {
  sales: "Sales",
  inventory: "Inventory",
  finance: "Finance",
  crm: "CRM",
  hr: "HR",
  operations: "Operations",
  analytics: "Analytics",
  other: "Others",
};

const APP_CATEGORY_ORDER = [
  "sales",
  "inventory",
  "crm",
  "finance",
  "operations",
  "hr",
  "analytics",
  "other",
] as const;

export function getAppCategoryLabel(category?: AppCategory | null): string {
  return formatCategoryLabel(category, APP_CATEGORY_LABELS);
}

export function getAppCategoryTabs(
  items: readonly { category?: AppCategory | null }[],
): Array<{ key: string; label: string }> {
  return collectCategoryTabs(items, APP_CATEGORY_LABELS, APP_CATEGORY_ORDER);
}

export type RegisteredAppEntry = Omit<AppConfig, "permissions"> & {
  permissions: readonly AppPermission[];
  order: number;
  href: string;
};

function isValidIconComponent(value: unknown): value is AppIconComponent {
  return (
    typeof value === "function" ||
    (typeof value === "object" && value !== null)
  );
}

export function resolveAppIcon(icon?: AppIconComponent): AppIconComponent {
  return isValidIconComponent(icon) ? icon : Layers;
}

export function getRegisteredApps(
  audience?: AppAudience,
): RegisteredAppEntry[] {
  const seen = new Map<string, RegisteredAppEntry>();

  for (const entry of xanosConfigs ?? []) {
    if (!entry || entry.kind !== "app") continue;
    const cfg = entry.config as Partial<AppConfig> | undefined;
    if (!cfg || typeof cfg !== "object") continue;
    if ((cfg.type ?? "app") !== "app") continue;
    if (!cfg.id || !cfg.name || !cfg.audience) continue;
    if (
      audience &&
      cfg.audience !== audience &&
      cfg.audience !== "both"
    ) {
      continue;
    }
    if (seen.has(cfg.id)) continue;

    seen.set(cfg.id, {
      id: cfg.id,
      name: cfg.name,
      description: cfg.description ?? "",
      icon: resolveAppIcon(cfg.icon),
      color: cfg.color,
      category: cfg.category ?? "other",
      audience: cfg.audience,
      businessTypes: cfg.businessTypes,
      order: cfg.order ?? 100,
      required: cfg.required,
      badge: cfg.badge,
      onUninstall: cfg.onUninstall,
      appdocs: cfg.appdocs,
      widgets: cfg.widgets,
      drawers: cfg.drawers,
      contextMenu: cfg.contextMenu,
      apps: cfg.apps,
      permissions:
        cfg.permissions instanceof Permission
          ? cfg.permissions.definitions()
          : (cfg.permissions ?? []),
      href: `/${entry.slug || cfg.id}`,
    });
  }

  return Array.from(seen.values()).sort((a, b) => a.order - b.order);
}

/** Places fixed business-type core apps first, then user-installed apps by order. */
export function sortOrgApps(
  apps: readonly RegisteredAppEntry[],
  businessType?: string,
): RegisteredAppEntry[] {
  const coreOrder = new Map<string, number>(
    (getSolutionDefinition(businessType ?? "")?.apps ?? []).map((id, idx) => [
      id,
      idx,
    ]),
  );

  return [...apps].sort((a, b) => {
    const aCore = coreOrder.get(a.id);
    const bCore = coreOrder.get(b.id);
    if (aCore !== undefined && bCore !== undefined) return aCore - bCore;
    if (aCore !== undefined) return -1;
    if (bCore !== undefined) return 1;
    return a.order - b.order;
  });
}
