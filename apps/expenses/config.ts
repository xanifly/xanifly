import { Receipt } from "lucide-react";
import type { AppConfig } from "@/types/app";

const config: AppConfig = {
  id: "expenses",
  name: "Expenses",
  description: "Track branch operating expenses and categories.",
  icon: Receipt,
  color: "#f43f5e",
  audience: "organization",
  businessTypes: [
    "retail_store",
    "restaurant",
    "agency",
    "clinic",
    "education",
    "logistics",
    "other",
  ],
  order: 80,
  showInDock: true,
  onUninstall: {
    message:
      "Uninstalling Expenses will permanently delete all recorded branch expenses, categories, and receipt attachments.",
    tables: ["expenses", "expense_categories"],
  },
  permissions: [
    {
      key: "expenses:view",
      label: "View expenses",
      description: "Browse recorded branch expenses and receipts.",
    },
    {
      key: "expenses:create",
      label: "Record expenses",
      description: "Log new operating expenses and attach receipts.",
    },
  ],
};

export default config;
