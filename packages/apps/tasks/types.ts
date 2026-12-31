import type { AppIconComponent } from "xanos";

export interface TasksTargetItem {
  id: number;
  name: string;
  subtitle?: string | null;
  userId?: number | null;
}

export interface TasksLoaderContext {
  orgId: number;
  branchId?: number;
  search?: string;
}

export interface TasksGroupConfig {
  key: string;
  label: string;
  color?: string;
}

export interface TasksSidebarItemConfig {
  label?: string;
  icon?: AppIconComponent;
  description?: string;
}

export interface TasksIntegrationConfig {
  entityType?: string;
  label?: string;
  defaultType?: string;
  groups?: readonly TasksGroupConfig[];
  /** Declare a sidebar entry inside the Tasks app for this source app. */
  sidebar?: TasksSidebarItemConfig;
  /** Whether this app's tasks appear in `All Tasks` (default: true). Always shown in `My Tasks`. */
  showInAll?: boolean;
  /** Optional async server-side loader returning selectable target entities. */
  loadTargets?: (ctx: TasksLoaderContext) => Promise<TasksTargetItem[]>;
}
