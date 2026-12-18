import { Truck } from "lucide-react";
import type { AppConfig } from "xanos";
import { SuppliersDocs } from "./docs";

const config: AppConfig = {
  type: "app",
  id: "suppliers",
  name: "Suppliers",
  description: "Vendor directory, purchase terms, and payable balances.",
  icon: Truck,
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
  permissions: [
    {
      key: "suppliers:view",
      label: "View suppliers",
      description: "Browse vendor profiles, contacts, and supply terms.",
    },
    {
      key: "suppliers:create",
      label: "Manage suppliers",
      description: "Add or update supplier records and payable details.",
    },
  ],
};

export default config;
