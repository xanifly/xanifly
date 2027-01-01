import type { AppIconComponent } from "xanos";

export interface ReviewsTargetItem {
  id: number;
  name: string;
  subtitle?: string | null;
  image?: string | null;
  userId?: number | null;
}

export interface ReviewsLoaderContext {
  orgId: number;
  branchId?: number;
  search?: string;
}

export interface ReviewsSidebarItemConfig {
  label?: string;
  icon?: AppIconComponent;
  description?: string;
}

export interface ReviewsIntegrationConfig {
  entityType?: string;
  label?: string;
  defaultCriteria?: readonly string[];
  /** Declare a sidebar entry inside the Reviews app for this source app. */
  sidebar?: ReviewsSidebarItemConfig;
  /** Whether this app's reviews appear in `All Reviews` (default: true). */
  showInAll?: boolean;
  /** Optional async server-side loader returning selectable target entities. */
  loadTargets?: (ctx: ReviewsLoaderContext) => Promise<ReviewsTargetItem[]>;
  /** Optional async server-side loader returning selectable raters/reviewers. */
  loadRaters?: (ctx: ReviewsLoaderContext) => Promise<ReviewsTargetItem[]>;
}
