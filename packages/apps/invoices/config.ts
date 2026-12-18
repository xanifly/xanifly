import { FileText } from "lucide-react";
import type { AppConfig } from "xanos";
import { InvoicesDocs } from "./docs";

const config: AppConfig = {
  type: "app",
  id: "invoices",
  name: "Invoices",
  description: "Generate GST/VAT invoices, quotes, and payment links.",
  icon: FileText,
  color: "#0ea5e9",
  category: "sales",
  audience: "organization",
  businessTypes: [
    "retail_ecommerce",
    "fashion_lifestyle",
    "electronics_tech",
    "home_living",
    "wholesale_distribution",
    "health_beauty",
    "travel_hospitality",
    "professional_services",
    "education_training",
    "manufacturing_production",
    "construction_real_estate",
    "transportation_logistics",
    "agriculture_farming",
    "other",
  ],
  order: 60,
  appdocs: InvoicesDocs,
  onUninstall: {
    message:
      "Uninstalling Invoices will permanently delete all issued invoices, quotes, and payment links.",
    callback() {},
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
