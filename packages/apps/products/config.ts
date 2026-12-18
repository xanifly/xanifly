import { Package } from "lucide-react";
import type { AppConfig } from "xanos";
import { ProductsDocs } from "./docs";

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
  permissions: [
    {
      key: "products:view",
      label: "View products",
      description: "Browse product catalog, variants, prices, and barcodes.",
    },
    {
      key: "products:create",
      label: "Create products",
      description: "Add new products, SKUs, and pricing tiers to the catalog.",
    },
    {
      key: "products:edit",
      label: "Edit products",
      description: "Update product details, prices, and availability.",
    },
    {
      key: "products:delete",
      label: "Delete products",
      description: "Archive or permanently delete products from the catalog.",
    },
  ],
};

export default config;
