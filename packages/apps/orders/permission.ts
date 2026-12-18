import { Permission } from "xanos/permissions";

export const ordersPermission = new Permission({
  app: "orders",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "View orders",
      description: "Browse customer sales orders and fulfillment status.",
    },
    {
      key: "create",
      label: "Create orders",
      description: "Create new sales orders and update order status.",
    },
  ] as const,
});
