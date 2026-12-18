import type { ComponentType } from "react";
import type { BusinessTypeKey } from "@/config/businessApps";

export type AppAudience = "organization" | "admin" | "both";

export type AppIconComponent = ComponentType<{ className?: string }>;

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
  audience: AppAudience;
  businessTypes?: readonly BusinessTypeKey[];
  order?: number;
  required?: boolean;
  badge?: string;
  onUninstall?: AppUninstallConfig;
  permissions: readonly AppPermission[];
}
