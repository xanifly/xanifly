import { defineAppConfig } from "@/lib/permissions";

export default defineAppConfig({
  id: "products",
  name: "Products",
  description: "Manage your product catalog, SKUs, pricing, and variants.",
  icon: "Package",
  audience: "organization",
  requiredPermission: "products:view",
  order: 10,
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
});
