import { FileText } from "lucide-react";
import type { AppConfig } from "xanos";
import { InvoicesDocs } from "./docs";
import { invoiceDrawers } from "./drawers";
import { invoicesPermission } from "./permission";
import { invoiceWidgets } from "./widgets";
import { InvoiceModel } from "./db";

const config: AppConfig = {
  type: "app",
  id: "invoices",
  name: "Invoices",
  description: "B2B invoices, quotations, payment tracking, and printable billing.",
  icon: FileText,
  color: "#0ea5e9",
  category: "finance",
  audience: "organization",
  businessTypes: [
    "retail_ecommerce",
    "wholesale_distribution",
    "professional_services",
    "education_training",
    "construction_real_estate",
    "manufacturing_production",
    "health_beauty",
    "electronics_tech",
    "other",
  ],
  order: 60,
  appdocs: InvoicesDocs,
  onUninstall: {
    message:
      "Uninstalling Invoices will permanently delete all invoices and quotations.",
    callback() {},
  },
  permissions: invoicesPermission,
  widgets: invoiceWidgets,
  drawers: invoiceDrawers,
  ai: {
    models: {
      InvoiceModel,
    },
    navigate: [
      { name: "invoices_overview", url: "/invoices", description: "Invoices overview" },
      { name: "invoices_list", url: "/invoices/list", description: "All invoices and quotations list" },
    ],
    actions: [
      { name: "create_invoice", description: "Open the New Invoice / Quotation creation drawer.", drawer: "invoices:create" },
      { name: "view_invoice", description: "Open the Invoice details drawer.", drawer: "invoices:view" },
    ],
  },
};

export default config;
