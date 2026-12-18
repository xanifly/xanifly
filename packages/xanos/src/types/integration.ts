import type { ComponentType } from "react";

export type IntegrationCategory = "channel" | "payment-gateway" | "courier";

export type IntegrationLogoComponent = ComponentType<{ className?: string }>;

export interface IntegrationGetStartedContext {
  integration: IntegrationConfig;
  org: {
    id: number;
    oid: string;
    name: string;
  };
  branch: {
    id: number;
    bid: string;
    name: string;
  };
  scrollToConfig: () => void;
  navigate: (path: string) => void;
}

export interface IntegrationConfig {
  type: "integration";
  id: string;
  name: string;
  description: string;
  category: IntegrationCategory;
  icon?: string | IntegrationLogoComponent;
  color: string;
  badge?: "Popular" | "Beta";
  order?: number;
  /** Handler invoked when clicking "Get started". */
  onGetStarted: (ctx: IntegrationGetStartedContext) => void | Promise<void>;
  requirements?: readonly string[];
}
