import { Permission } from "xanos/permissions";

export const hrmPermission = new Permission({
  app: "hrm",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "View HRM",
      description: "View employee directory, attendance, leaves, and analytics.",
    },
    {
      key: "manage",
      label: "Manage Staff & HR",
      description: "Add/edit employees, departments, shifts, leaves, documents & recruitment.",
    },
    {
      key: "payroll",
      label: "Manage Payroll",
      description: "Manage salary structures, payroll slips, and expense claims.",
    },
    {
      key: "delete",
      label: "Delete Records",
      description: "Delete HRM records across all modules.",
    },
  ] as const,
});
