import { Permission } from "xanos/permissions";

export const inventoryPermission = new Permission({
  app: "inventory",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "View inventory",
      description: "Check stock counts, warehouse levels, and movement logs.",
    },
    {
      key: "adjust",
      label: "Adjust stock",
      description: "Update stock quantities and log manual stock adjustments.",
    },
    {
      key: "transfer",
      label: "Transfer stock",
      description:
        "Create, dispatch, and receive stock transfers between branches.",
    },
  ] as const,
});
