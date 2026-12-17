import type { ComponentType } from "react";
import type { BusinessTypeKey } from "@/config/businessApps";

export type AppAudience = "organization" | "admin" | "both";

export type AppIconComponent = ComponentType<{ className?: string }>;

export interface AppPermission {
  key: string;
  label: string;
  description: string;
}

export type AppUninstallConfig =
  | string
  | {
      message: string;
      tables?: readonly string[];
    };

export interface AppConfig {
  type?: "app";
  id: string;
  name: string;
  description: string;
  icon: AppIconComponent;
  color?: string;
  audience: AppAudience;
  businessTypes?: readonly BusinessTypeKey[];
  order?: number;
  showInDock?: boolean;
  required?: boolean;
  badge?: string;
  onUninstall?: AppUninstallConfig;
  permissions: readonly AppPermission[];
}
