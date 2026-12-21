import { Permission } from "xanos/permissions";

export const promotionsPermission = new Permission({
  app: "promotions",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "View Promotions",
      description: "View coupons, offers, and usage counts.",
    },
    {
      key: "manage",
      label: "Manage Promotions",
      description: "Create, edit, enable, and disable promo codes.",
    },
    {
      key: "delete",
      label: "Delete Promotions",
      description: "Delete coupons and offers.",
    },
  ] as const,
});
