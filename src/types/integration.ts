import type { ComponentType } from "react";

export type IntegrationCategory = "channel" | "payment-gateway" | "courier";

export type ChannelSubCategory = "voice" | "messaging" | "web";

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
  slug: string;
  name: string;
  description: string;
  category: IntegrationCategory;
  subCategory?: ChannelSubCategory;
  regionLabel?: string;
  icon?: string | IntegrationLogoComponent;
  logoColor?: string;
  logoLabel?: string;
  glowColor: string;
  badge?: "Popular" | "Beta";
  order?: number;
  /** Handler invoked when clicking "Get started". */
  onGetStarted: (ctx: IntegrationGetStartedContext) => void | Promise<void>;
  // Channel setup metadata
  videoTitle?: string;
  videoDuration?: string;
  requirements?: readonly string[];
  highlights?: readonly string[];
  // Payment gateway & courier credential metadata
  keyLabel?: string;
  keyPlaceholder?: string;
  secretLabel?: string;
  extraLabel?: string;
  extraPlaceholder?: string;
  supportsSandbox?: boolean;
}
