import type { ComponentType } from "react";
import type { AppAiConfig } from "../workspace-ai/types";

export type IntegrationCategory =
  | "messaging"
  | "voice"
  | "payment"
  | "shipping"
  | "ai"
  | "analytics"
  | "storage"
  | "webhook"
  | "other"
  | (string & {});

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
  category?: IntegrationCategory;
  icon?: string | IntegrationLogoComponent;
  color: string;
  badge?: "Popular" | "Beta";
  order?: number;
  /** Handler invoked when clicking "Get started". */
  onGetStarted: (ctx: IntegrationGetStartedContext) => void | Promise<void>;
  requirements?: readonly string[];
  /** Optional channel-scoped AI system prompts and tools (only loaded on this channel). */
  ai?: AppAiConfig;
}
