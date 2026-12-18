import { Permission } from "xanos/permissions";

export const expensesPermission = new Permission({
  app: "expenses",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "View expenses",
      description: "Browse recorded branch expenses and receipts.",
    },
    {
      key: "create",
      label: "Record expenses",
      description: "Log new operating expenses and attach receipts.",
    },
  ] as const,
});
