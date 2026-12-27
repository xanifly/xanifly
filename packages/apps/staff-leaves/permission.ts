import { Permission } from "xanos/permissions";

export const staffLeavesPermission = new Permission({
  app: "staff-leaves",
  audience: "organization",
  permissions: [
    { key: "view", label: "View Leaves", description: "View staff leave requests and history." },
    { key: "manage", label: "Manage Leaves", description: "Submit, approve, or reject leave requests." },
    { key: "delete", label: "Delete Records", description: "Delete leave request records." },
  ] as const,
});
