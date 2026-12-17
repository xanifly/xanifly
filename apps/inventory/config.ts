import { Boxes } from "lucide-react";
import type { AppConfig } from "@/types/app";

const config: AppConfig = {
  type: "app",
  id: "inventory",
  name: "Inventory",
  description: "Track stock levels, warehouses, transfers, and low-stock alerts.",
  icon: Boxes,
  color: "#10b981",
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
    "transportation_logistics",
    "agriculture_farming",
  ],
  order: 20,
  showInDock: true,
  onUninstall: {
    message:
      "Uninstalling Inventory will permanently delete stock levels, warehouse balances, and adjustment logs.",
    tables: ["inventory_items", "stock_movements", "stock_adjustments"],
  },
  permissions: [
    {
      key: "inventory:view",
      label: "View inventory",
      description: "Check stock counts, warehouse levels, and movement logs.",
    },
    {
      key: "inventory:adjust",
      label: "Adjust stock",
      description: "Update stock quantities and log manual stock adjustments.",
    },
  ],
};

export default config;
