import { Permission } from "xanos/permissions";

export const staffPerformancePermission = new Permission({
  app: "staff-performance",
  audience: "organization",
  permissions: [
    { key: "view", label: "View Reviews", description: "View staff KPI ratings and performance reviews." },
    { key: "manage", label: "Manage Reviews", description: "Create and edit staff performance reviews." },
    { key: "delete", label: "Delete Records", description: "Delete performance review records." },
  ] as const,
});
