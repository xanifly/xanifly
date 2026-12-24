import { PackagePlus } from "lucide-react";
import type { AppConfig } from "xanos";
import { PurchasesDocs } from "./docs";
import { purchaseDrawers } from "./drawers";
import { purchasesPermission } from "./permission";
import { purchaseWidgets } from "./widgets";
import { PurchaseItemModel, PurchaseModel } from "./db";

const config: AppConfig = {
  type: "app",
  id: "purchases",
  name: "Purchases",
  description:
    "Manage supplier purchase orders, stock receiving, and payable balances.",
  icon: PackagePlus,
  color: "#6366f1",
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
  order: 35,
  appdocs: PurchasesDocs,
  onUninstall: {
    message:
      "Uninstalling Purchases will permanently delete all purchase orders and line items.",
    callback() {},
  },
  permissions: purchasesPermission,
  widgets: purchaseWidgets,
  drawers: purchaseDrawers,
  ai: {
    models: {
      PurchaseModel,
      PurchaseItemModel,
    },
    navigate: [
      { name: "purchases_overview", url: "/purchases", description: "Purchases overview" },
      { name: "purchases_list", url: "/purchases/list", description: "All supplier purchase orders" },
      { name: "purchases_reports", url: "/purchases/reports", description: "Purchase analytics and reports" },
    ],
    actions: [
      { name: "create_purchase", description: "Open the New Purchase Order creation drawer.", drawer: "purchases:create" },
      { name: "view_purchase", description: "Open the Purchase Order details drawer.", drawer: "purchases:view" },
    ],
  },
};

export default config;
