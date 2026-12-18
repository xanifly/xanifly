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
      label: "Create suppliers",
      description: "Add new vendor profiles to the supplier directory.",
    },
    {
      key: "edit",
      label: "Edit suppliers",
      description: "Update supplier contacts, payment terms, and lead times.",
    },
    {
      key: "adjust_balance",
      label: "Manage payables & bills",
      description:
        "Record vendor purchase bills, supplier payments, and balance adjustments.",
    },
    {
      key: "delete",
      label: "Delete suppliers",
      description: "Remove vendor profiles from the organization directory.",
    },
  ] as const,
});
