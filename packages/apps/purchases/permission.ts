import { Permission } from "xanos/permissions";

export const purchasesPermission = new Permission({
  app: "purchases",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "View Purchases",
      description: "View purchase orders and purchase reports.",
    },
    {
      key: "create",
      label: "Create Purchase Orders",
      description: "Create new supplier purchase orders.",
    },
    {
      key: "receive",
      label: "Receive Stock",
      description: "Mark purchase orders as received and update branch inventory.",
    },
    {
      key: "delete",
      label: "Delete Purchases",
      description: "Delete draft or cancelled purchase orders.",
    },
  ] as const,
});
