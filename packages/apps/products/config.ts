import { Package, Plus, Printer } from "lucide-react";
import type { AppConfig } from "xanos";
import { ProductsDocs } from "./docs";
import { productDrawers } from "./drawers";
import { productsPermission } from "./permission";

const config: AppConfig = {
  type: "app",
  id: "products",
  name: "Products",
  description: "Manage your product catalog, SKUs, pricing, and variants.",
  icon: Package,
  color: "#2563eb",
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
    "agriculture_farming",
  ],
  order: 10,
  appdocs: ProductsDocs,
  onUninstall: {
    message:
      "Uninstalling Products will permanently remove your product catalog, variants, SKUs, and pricing tiers.",
    callback() {},
  },
  permissions: productsPermission,
  drawers: productDrawers,
  contextMenu: [
    {
      label: "New Product",
      icon: Plus,
      drawer: "products:create",
      permission: "create",
    },
    {
      label: "Barcode Labels",
      icon: Printer,
      href: "/labels",
      permission: "view",
    },
  ],
};

export default config;
