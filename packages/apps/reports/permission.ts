import { Permission } from "xanos/permissions";

export const reportsPermission = new Permission({
  app: "reports",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "View reports",
      description: "Access sales, expense, and inventory analytics.",
    },
    {
      key: "export",
      label: "Export reports",
      description: "Download CSV or PDF summaries across branches.",
    },
  ] as const,
});
