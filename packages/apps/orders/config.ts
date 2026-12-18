import { ShoppingBag } from "lucide-react";
import type { AppConfig } from "xanos";
import { OrdersDocs } from "./docs";

const config: AppConfig = {
  type: "app",
  id: "orders",
  name: "Orders",
  description: "Manage customer sales orders, fulfillment, and returns.",
  icon: ShoppingBag,
  color: "#f97316",
  category: "sales",
  audience: "organization",
  businessTypes: [
    "retail_ecommerce",
    "fashion_lifestyle",
    "electronics_tech",
    "home_living",
    "wholesale_distribution",
    "food_beverage",
    "manufacturing_production",
    "transportation_logistics",
  ],
  order: 40,
  appdocs: OrdersDocs,
  onUninstall: {
    message:
      "Uninstalling Orders will permanently delete all sales orders, fulfillment records, and return logs.",
    callback() {},
  },
  permissions: [
    {
      key: "orders:view",
      label: "View orders",
      description: "Browse customer sales orders and fulfillment status.",
    },
    {
      key: "orders:create",
      label: "Create orders",
      description: "Create new sales orders and update order status.",
    },
  ],
};

export default config;
