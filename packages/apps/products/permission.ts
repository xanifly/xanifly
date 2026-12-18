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
  ] as const,
});
