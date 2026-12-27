import { Permission } from "xanos/permissions";

export const staffTrainingPermission = new Permission({
  app: "staff-training",
  audience: "organization",
  permissions: [
    { key: "view", label: "View Training", description: "View staff training programs and status." },
    { key: "manage", label: "Manage Training", description: "Create and edit training programs." },
    { key: "delete", label: "Delete Records", description: "Delete training records." },
  ] as const,
});
