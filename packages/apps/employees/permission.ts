import { Permission } from "xanos/permissions";

export const employeesPermission = new Permission({
  app: "employees",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "View Employees",
      description: "View employee directory, departments, designations, and org chart.",
    },
    {
      key: "manage",
      label: "Manage Employees",
      description: "Add/edit employees, departments, designations, documents, and onboarding.",
    },
    {
      key: "delete",
      label: "Delete Records",
      description: "Delete employee and organization structure records.",
    },
  ] as const,
});
