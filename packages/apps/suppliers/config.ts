import { Building2 } from "lucide-react";
import type { AppConfig } from "xanos";
import { SuppliersDocs } from "./docs";
import { supplierDrawers } from "./drawers";
import { suppliersPermission } from "./permission";
import { SupplierLedgerModel, SupplierModel } from "./db";
import { supplierWidgets } from "./widgets";

const config: AppConfig = {
  type: "app",
  id: "suppliers",
  name: "Suppliers",
  description: "Vendor directory, purchase terms, and payable balances.",
  icon: Building2,
  color: "#14b8a6",
  category: "inventory",
  audience: "organization",
  businessTypes: [
    "retail_ecommerce",
    "fashion_lifestyle",
    "electronics_tech",
    "home_living",
    "wholesale_distribution",
    "food_beverage",
    "health_beauty",
    "manufacturing_production",
    "construction_real_estate",
    "agriculture_farming",
  ],
  order: 70,
  appdocs: SuppliersDocs,
  onUninstall: {
    message:
      "Uninstalling Suppliers will permanently delete vendor profiles, contacts, and payable records.",
    callback() {},
  },
  permissions: suppliersPermission,
  widgets: supplierWidgets,
  drawers: supplierDrawers,
  ai: {
    models: {
      SupplierModel,
      SupplierLedgerModel,
    },
    navigate: [
      { name: "suppliers_overview", url: "/suppliers", description: "Suppliers overview" },
      { name: "suppliers_list", url: "/suppliers/list", description: "All suppliers directory" },
      { name: "suppliers_ledger", url: "/suppliers/ledger", description: "Supplier payables and ledger" },
      { name: "suppliers_reports", url: "/suppliers/reports", description: "Supplier analytics and reports" },
    ],
    actions: [
      {
        name: "create_supplier",
        description: "Open the Add Supplier creation drawer.",
        drawer: "suppliers:create",
        parameters: {
          type: "object",
          properties: {
            name: { type: "string", description: "Supplier name" },
            phone: { type: "string", description: "Phone number" },
          },
        },
      },
      { name: "view_supplier", description: "Open supplier details drawer.", drawer: "suppliers:view" },
      { name: "edit_supplier", description: "Open edit supplier drawer.", drawer: "suppliers:edit" },
      { name: "adjust_supplier_payable", description: "Open supplier payable / payment drawer.", drawer: "suppliers:payable" },
    ],
  },
};

export default config;
