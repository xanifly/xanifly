import { Permission } from "xanos/permissions";

export const customersPermission = new Permission({
  app: "customers",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "View customers",
      description: "Browse customer profiles, balances, and purchase history.",
    },
    {
      key: "create",
      label: "Create customers",
      description: "Add new customers to the organization directory.",
    },
    {
      key: "edit",
      label: "Edit customers",
      description: "Update customer contact details, credit limits, and status.",
    },
    {
      key: "adjust_balance",
      label: "Manage due & loyalty",
      description:
        "Record customer due payments, store credits, and loyalty point adjustments.",
    },
    {
      key: "delete",
      label: "Delete customers",
      description: "Permanently remove customer profiles from the directory.",
    },
  ] as const,
});
