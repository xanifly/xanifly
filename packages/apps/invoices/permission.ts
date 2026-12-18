import { Permission } from "xanos/permissions";

export const invoicesPermission = new Permission({
  app: "invoices",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "View invoices",
      description: "Browse issued invoices, due balances, and payment status.",
    },
    {
      key: "create",
      label: "Create invoices",
      description: "Issue new customer invoices and send payment reminders.",
    },
  ] as const,
});
