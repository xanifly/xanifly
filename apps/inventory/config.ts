import { Boxes } from "lucide-react";
import type { AppConfig } from "@/types/app";

const config: AppConfig = {
  id: "inventory",
  name: "Inventory",
  description: "Track stock levels, warehouses, transfers, and low-stock alerts.",
  icon: Boxes,
  color: "#10b981",
  audience: "organization",
  businessTypes: [
    "retail_store",
    "wholesale",
    "ecommerce",
    "restaurant",
    "pharmacy",
    "manufacturing",
    "logistics",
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
