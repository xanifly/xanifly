import { BarChart3, Plus, ShoppingBag } from "lucide-react";
import type { AppConfig } from "xanos";
import { OrdersDocs } from "./docs";
import { orderDrawers } from "./drawers";
import { ordersPermission } from "./permission";
import { orderWidgets } from "./widgets";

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
  permissions: ordersPermission,
  widgets: orderWidgets,
  drawers: orderDrawers,
  contextMenu: [
    {
      label: "New Order",
      icon: Plus,
      drawer: "orders:create",
      permission: "create",
    },
    {
      label: "Order Reports",
      icon: BarChart3,
      href: "/reports",
      permission: "view",
    },
  ],
};

export default config;
