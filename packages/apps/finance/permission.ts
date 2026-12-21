import { Permission } from "xanos/permissions";

export const financePermission = new Permission({
  app: "finance",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "View Finance",
      description: "View accounts, transactions, and finance overview.",
    },
    {
      key: "create",
      label: "Record Transactions",
      description: "Add new expenses, income entries, and account transfers.",
    },
    {
      key: "edit",
      label: "Manage Categories",
      description: "Create and edit income and expense categories.",
    },
    {
      key: "accounts",
      label: "Manage Accounts",
      description: "Create, edit, and delete cash, bank, and MFS accounts.",
    },
    {
      key: "reports",
      label: "View Reports",
      description: "View Profit & Loss (P&L) and cashflow reports.",
    },
    {
      key: "delete",
      label: "Delete Entries",
      description: "Delete transactions, categories, or accounts.",
    },
  ] as const,
});
