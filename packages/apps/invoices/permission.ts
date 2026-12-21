import { Permission } from "xanos/permissions";

export const invoicesPermission = new Permission({
  app: "invoices",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "View Invoices",
      description: "View invoices, quotations, and reports.",
    },
    {
      key: "create",
      label: "Create Invoices",
      description: "Create new invoices and quotations.",
    },
    {
      key: "manage",
      label: "Manage Invoices",
      description: "Record payments, convert quotations, and update statuses.",
    },
    {
      key: "delete",
      label: "Delete Invoices",
      description: "Delete draft or cancelled invoices.",
    },
  ] as const,
});
