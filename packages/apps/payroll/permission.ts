import { Permission } from "xanos/permissions";

export const payrollPermission = new Permission({
  app: "payroll",
  audience: "organization",
  permissions: [
    { key: "view", label: "View Payroll", description: "View payroll runs and salary structures." },
    { key: "manage", label: "Manage Payroll", description: "Generate, edit, and pay staff salaries." },
    { key: "delete", label: "Delete Records", description: "Delete payroll or salary structure records." },
  ] as const,
});
