import { Permission } from "xanos/permissions";

export const productsPermission = new Permission({
  app: "products",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "View products",
      description: "Browse product catalog, variants, prices, and barcodes.",
    },
    {
      key: "create",
      label: "Create products",
      description: "Add new products, SKUs, and pricing tiers to the catalog.",
    },
    {
      key: "edit",
      label: "Edit products",
      description: "Update product details, prices, and availability.",
    },
    {
      key: "delete",
      label: "Delete products",
      description: "Archive or permanently delete products from the catalog.",
    },
    {
      key: "view_cost",
      label: "View cost & profit",
      description:
        "View product cost prices, profit margins, and cost valuation.",
    },
    {
      key: "import",
      label: "Bulk import products",
      description: "Upload CSV files to bulk-create products in the catalog.",
    },
    {
      key: "export",
      label: "Export products",
      description: "Export product catalog data to CSV, Excel, JSON, or XML.",
    },
    {
      key: "manage_settings",
      label: "Manage product settings",
      description:
        "Configure product defaults, SKU prefix, unique SKU validation, and default tax rate.",
    },
  ] as const,
});
