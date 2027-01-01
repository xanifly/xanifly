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
      description: "Create new online, phone, or manual sales orders.",
    },
    {
      key: "manage",
      label: "Manage fulfillment",
      description:
        "Confirm, pack, ship orders, and update courier tracking info.",
    },
    {
      key: "cancel",
      label: "Cancel & return orders",
      description: "Cancel pending orders or mark shipped orders as returned.",
    },
    {
      key: "delete",
      label: "Delete orders",
      description: "Permanently delete order records.",
    },
    {
      key: "view_reports",
      label: "View order reports",
      description: "Access sales, channel, profit, and branch reports.",
    },
    {
      key: "manage_settings",
      label: "Manage order settings",
      description:
        "Configure duplicate detection, rate limiting, and auto-cancel rules.",
    },
  ] as const,
});
