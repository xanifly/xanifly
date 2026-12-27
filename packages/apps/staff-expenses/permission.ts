import { Permission } from "xanos/permissions";

export const staffExpensesPermission = new Permission({
  app: "staff-expenses",
  audience: "organization",
  permissions: [
    { key: "view", label: "View Claims", description: "View staff expense claims and status." },
    { key: "manage", label: "Manage Claims", description: "Submit, approve, reject, or reimburse expense claims." },
    { key: "delete", label: "Delete Records", description: "Delete expense claim records." },
  ] as const,
});
