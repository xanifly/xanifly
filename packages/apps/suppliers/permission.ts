import { Permission } from "xanos/permissions";

export const suppliersPermission = new Permission({
  app: "suppliers",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "View suppliers",
      description: "Browse vendor profiles, contacts, and supply terms.",
    },
    {
      key: "create",
      label: "Manage suppliers",
      description: "Add or update supplier records and payable details.",
    },
  ] as const,
});
