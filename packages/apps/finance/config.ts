import { Landmark } from "lucide-react";
import type { AppConfig } from "xanos";
import { FinanceDocs } from "./docs";
import { financeDrawers } from "./drawers";
import { financePermission } from "./permission";
import { financeWidgets } from "./widgets";

const config: AppConfig = {
  type: "app",
  id: "finance",
  name: "Finance",
  description:
    "Track expenses, other income, cash/bank/MFS accounts, transfers, and Profit & Loss reports.",
  icon: Landmark,
  color: "#10b981",
  category: "finance",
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
    "manufacturing_production",
    "construction_real_estate",
    "transportation_logistics",
    "agriculture_farming",
    "other",
  ],
  order: 80,
  appdocs: FinanceDocs,
  onUninstall: {
    message:
      "Uninstalling Finance will permanently delete all accounts, categories, and financial transactions.",
    callback() {},
  },
  permissions: financePermission,
  widgets: financeWidgets,
  drawers: financeDrawers,
};

export default config;
