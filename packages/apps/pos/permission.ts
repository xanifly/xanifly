import { Permission } from "xanos/permissions";

export const posPermission = new Permission({
  app: "pos",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "Access POS",
      description: "Open counter register and view current shift sales.",
    },
    {
      key: "create",
      label: "Process sales",
      description: "Create counter checkout bills and issue customer receipts.",
    },
    {
      key: "discount",
      label: "Apply discounts",
      description: "Apply manual flat or percentage discounts at checkout.",
    },
    {
      key: "shifts",
      label: "Manage register shifts",
      description: "Open and close cash register shifts and reconcile cash.",
    },
    {
      key: "refund",
      label: "Refund sales",
      description: "Void or refund completed POS receipts and restore stock.",
    },
  ] as const,
});
