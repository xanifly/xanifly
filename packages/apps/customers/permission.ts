import { Permission } from "xanos/permissions";

export const customersPermission = new Permission({
  app: "customers",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "View customers",
      description: "Browse customer directory and order history.",
    },
    {
      key: "create",
      label: "Manage customers",
      description: "Add or edit customer records and contact details.",
    },
  ] as const,
});
