import { Receipt } from "lucide-react";
import type { AppConfig } from "xanos";
import { ExpensesDocs } from "./docs";
import { expensesPermission } from "./permission";

const config: AppConfig = {
  type: "app",
  id: "expenses",
  name: "Expenses",
  description: "Track branch operating expenses and categories.",
  icon: Receipt,
  color: "#f43f5e",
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
  appdocs: ExpensesDocs,
  onUninstall: {
    message:
      "Uninstalling Expenses will permanently delete all recorded branch expenses, categories, and receipt attachments.",
    callback() {},
  },
  permissions: expensesPermission,
};

export default config;
