import { Package } from "lucide-react";
import type { AppConfig } from "@/types/app";

const config: AppConfig = {
  id: "products",
  name: "Products",
  description: "Manage your product catalog, SKUs, pricing, and variants.",
  icon: Package,
  color: "#2563eb",
  audience: "organization",
  businessTypes: [
    "retail_store",
    "wholesale",
    "ecommerce",
    "restaurant",
    "salon_spa",
    "pharmacy",
    "manufacturing",
  ],
  order: 10,
  showInDock: true,
  onUninstall: {
    message:
      "Uninstalling Products will permanently remove your product catalog, variants, SKUs, and pricing tiers.",
    tables: ["products", "product_variants", "product_prices"],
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
