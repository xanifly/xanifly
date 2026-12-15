import { FileText } from "lucide-react";
import type { AppConfig } from "@/types/app";

const config: AppConfig = {
  id: "invoices",
  name: "Invoices",
  description: "Generate GST/VAT invoices, quotes, and payment links.",
  icon: FileText,
  color: "#0ea5e9",
  audience: "organization",
  businessTypes: [
    "retail_store",
    "wholesale",
    "ecommerce",
    "agency",
    "pharmacy",
    "clinic",
    "education",
    "manufacturing",
    "logistics",
    "other",
  ],
  order: 60,
  showInDock: true,
  onUninstall: {
    message:
      "Uninstalling Invoices will permanently delete all issued invoices, quotes, and payment links.",
    tables: ["invoices", "invoice_items", "payment_links"],
  },
  permissions: [
    {
      key: "invoices:view",
      label: "View invoices",
      description: "Browse issued invoices, due balances, and payment status.",
    },
    {
      key: "invoices:create",
      label: "Create invoices",
      description: "Issue new customer invoices and send payment reminders.",
    },
  ],
};

export default config;
