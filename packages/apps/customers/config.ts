import { Users } from "lucide-react";
import type { AppConfig } from "xanos";
import { CustomersDocs } from "./docs";
import { customerDrawers } from "./drawers";
import { customersPermission } from "./permission";
import { customerWidgets } from "./widgets";
import { CustomerLedgerModel, CustomerModel } from "./db";

const config: AppConfig = {
  type: "app",
  id: "customers",
  name: "Customers",
  description: "Customer profiles, loyalty balances, and purchase history.",
  icon: Users,
  color: "#06b6d4",
  category: "crm",
  audience: "organization",
  businessTypes: [
    "retail_ecommerce",
    "fashion_lifestyle",
    "electronics_tech",
    "home_living",
    "wholesale_distribution",
    "food_beverage",
    "health_beauty",
    "travel_hospitality",
    "professional_services",
    "education_training",
    "construction_real_estate",
    "transportation_logistics",
    "agriculture_farming",
    "other",
  ],
  order: 50,
  appdocs: CustomersDocs,
  onUninstall: {
    message:
      "Uninstalling Customers will permanently delete customer profiles, contact notes, and loyalty balances.",
    callback() {},
  },
  permissions: customersPermission,
  widgets: customerWidgets,
  drawers: customerDrawers,
  ai: {
    models: {
      CustomerModel,
      CustomerLedgerModel,
    },
    navigate: [
      { name: "customers_overview", url: "/customers", description: "Customers overview dashboard" },
      { name: "customers_list", url: "/customers/list", description: "All customers directory" },
      { name: "customers_ledger", url: "/customers/ledger", description: "Customer dues and ledger balances" },
      { name: "customers_reports", url: "/customers/reports", description: "Customer analytics and reports" },
    ],
    actions: [
      {
        name: "create_customer",
        description: "Open the Add Customer drawer to create a new customer profile.",
        drawer: "customers:create",
        parameters: {
          type: "object",
          properties: {
            name: { type: "string", description: "Customer full name" },
            phone: { type: "string", description: "Phone number" },
            email: { type: "string", description: "Optional email address" },
          },
        },
      },
      {
        name: "view_customer",
        description: "Open customer details drawer.",
        drawer: "customers:view",
      },
      {
        name: "edit_customer",
        description: "Open edit customer drawer.",
        drawer: "customers:edit",
      },
      {
        name: "adjust_customer_balance",
        description: "Open customer balance / payment ledger drawer.",
        drawer: "customers:balance",
      },
      {
        name: "customer_overview",
        description: "Open customer quick overview drawer.",
        drawer: "customers:overview",
      },
    ],
  },
};

export default config;
