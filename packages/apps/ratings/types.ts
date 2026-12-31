import type { AppIconComponent } from "xanos";

export interface RatingsTargetItem {
  id: number;
  name: string;
  subtitle?: string | null;
  userId?: number | null;
}

export interface RatingsLoaderContext {
  orgId: number;
  branchId?: number;
  search?: string;
}

export interface RatingsSidebarItemConfig {
  label?: string;
  icon?: AppIconComponent;
  description?: string;
}

export interface RatingsIntegrationConfig {
  entityType?: string;
  label?: string;
  defaultCriteria?: readonly string[];
  /** Declare a sidebar entry inside the Ratings app for this source app. */
  sidebar?: RatingsSidebarItemConfig;
  /** Whether this app's ratings appear in `All Ratings` (default: true). */
  showInAll?: boolean;
  /** Optional async server-side loader returning selectable target entities. */
  loadTargets?: (ctx: RatingsLoaderContext) => Promise<RatingsTargetItem[]>;
  /** Optional async server-side loader returning selectable raters/reviewers. */
  loadRaters?: (ctx: RatingsLoaderContext) => Promise<RatingsTargetItem[]>;
}
