import type { ComponentType } from "react";
import type { AppAiConfig, AiToolDefinition } from "@/workspace-ai/types";
import type { Permission } from "@/lib/permissions";
export type AppAudience = "organization" | "admin" | "both";

export type AppCategory =
  | "sales"
  | "inventory"
  | "finance"
  | "crm"
  | "hr"
  | "operations"
  | "analytics"
  | "other"
  | (string & {});

export type AppIconComponent = ComponentType<{ className?: string }>;
export type AppDocsComponent = ComponentType;

export interface AppPermission {
  key: string;
  label: string;
  description: string;
}

export interface AppUninstallConfig {
  message: string;
  callback: () => void | Promise<void>;
}

export type AppWidgetSize = "1/4" | "1/3" | "1/2" | "2/3" | "full";

export type AppWidgetCategory =
  | "kpi"
  | "chart"
  | "list"
  | "alert"
  | (string & {});

export interface AppWidgetContext {
  orgId: number;
  branchId: number | null;
  allowedBranchIds?: readonly number[];
  currency: string;
  dateRange: {
    preset: string;
    from: string;
    to: string;
  };
}

export interface AppWidgetConfig {
  id: string;
  title: string;
  description?: string;
  category: AppWidgetCategory;
  size?: AppWidgetSize;
  defaultEnabled?: boolean;
  order?: number;
  permission?: string;
  component: ComponentType<{ context: AppWidgetContext }>;
}

export type AppDrawerSize = "sm" | "md" | "lg" | "xl" | "full";

export interface AppDrawerComponentProps<TProps = Record<string, any>, TResult = any> {
  open: boolean;
  props: TProps;
  close: () => void;
  success: (result?: TResult) => void;
}

export interface AppDrawerConfig<TProps = any, TResult = any> {
  title?: string;
  description?: string;
  size?: AppDrawerSize;
  className?: string;
  showCloseButton?: boolean;
  permission?: string;
  hideHeader?: boolean;
  component: ComponentType<AppDrawerComponentProps<TProps, TResult>>;
}

export interface AppContextMenuItem {
  label: string;
  icon?: AppIconComponent;
  /** Optional relative route inside the app (e.g. `"/reports"` or `"/attendance"`). */
  href?: string;
  /** Optional global drawer ID to open (e.g. `"orders:create"`). */
  drawer?: string;
  /** Optional app permission key required to show this item. */
  permission?: string;
  /** Renders a divider above this item. */
  separatorBefore?: boolean;
}

export interface AppRatingTargetItem {
  id: number;
  name: string;
  subtitle?: string | null;
  /** Optional linked `users.id` when the item represents a login user. */
  userId?: number | null;
}

export interface AppRatingLoaderContext {
  orgId: number;
  branchId?: number;
  search?: string;
}

export interface AppRatingsIntegrationConfig {
  entityType?: string;
  label?: string;
  defaultCriteria?: readonly string[];
  /** Optional async server-side loader returning selectable target entities. */
  loadTargets?: (ctx: AppRatingLoaderContext) => Promise<AppRatingTargetItem[]>;
  /** Optional async server-side loader returning selectable raters/reviewers. */
  loadRaters?: (ctx: AppRatingLoaderContext) => Promise<AppRatingTargetItem[]>;
  [key: string]: any;
}

export interface AppTasksGroupConfig {
  key: string;
  label: string;
  color?: string;
}

export interface AppTasksIntegrationConfig {
  entityType?: string;
  label?: string;
  defaultType?: string;
  groups?: readonly AppTasksGroupConfig[];
  /** Optional async server-side loader returning selectable target entities. */
  loadTargets?: (ctx: AppRatingLoaderContext) => Promise<AppRatingTargetItem[]>;
  [key: string]: any;
}

export interface AppIntegrationsConfig {
  ratings?: AppRatingsIntegrationConfig;
  tasks?: AppTasksIntegrationConfig;
  [appId: string]: any;
}

export interface AppConfig {
  type?: "app";
  id: string;
  name: string;
  description: string;
  icon: AppIconComponent;
  color?: string;
  category?: AppCategory;
  audience: AppAudience;
  businessTypes?: readonly string[];
  order?: number;
  required?: boolean;
  badge?: string;
  onUninstall?: AppUninstallConfig;
  appdocs?: AppDocsComponent;
  permissions: readonly AppPermission[] | Permission;
  widgets?: readonly AppWidgetConfig[];
  drawers?: Record<string, AppDrawerConfig<any, any>>;
  contextMenu?: readonly AppContextMenuItem[];
  /** Declarative integrations with shared apps (e.g. `apps: { ratings: { ... } }`). */
  apps?: AppIntegrationsConfig;
  /** Declarative AI integration for this app (models, navigate, actions, tools). */
  ai?: AppAiConfig;
  /** @deprecated Prefer `ai.tools`. Kept for backward compatibility. */
  aiTools?: readonly AiToolDefinition[];
}
