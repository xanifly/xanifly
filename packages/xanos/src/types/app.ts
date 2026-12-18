import type { ComponentType } from "react";
import type { BusinessTypeKey } from "@/config/businessApps";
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

export interface AppConfig {
  type?: "app";
  id: string;
  name: string;
  description: string;
  icon: AppIconComponent;
  color?: string;
  category?: AppCategory;
  audience: AppAudience;
  businessTypes?: readonly BusinessTypeKey[];
  order?: number;
  required?: boolean;
  badge?: string;
  onUninstall?: AppUninstallConfig;
  appdocs?: AppDocsComponent;
  permissions: readonly AppPermission[] | Permission;
}
