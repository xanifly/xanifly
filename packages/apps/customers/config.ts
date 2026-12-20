import { Users } from "lucide-react";
import type { AppConfig } from "xanos";
import { CustomersDocs } from "./docs";
import { customerDrawers } from "./drawers";
import { customersPermission } from "./permission";
import { customerWidgets } from "./widgets";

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
};

export default config;
