import { Permission } from "xanos/permissions";

export const reviewsPermission = new Permission({
  app: "reviews",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "View Reviews",
      description: "View reviews submitted by you and basic summary metrics.",
    },
    {
      key: "view_all",
      label: "View All Reviews",
      description:
        "View all customer, employee, order, and product reviews across the organization.",
    },
    {
      key: "rate",
      label: "Submit Reviews",
      description: "Create and submit star reviews, criteria scores, and feedback.",
    },
    {
      key: "manage",
      label: "Manage & Respond",
      description:
        "Edit reviews, reply to feedback, and flag or resolve low reviews.",
    },
    {
      key: "delete",
      label: "Delete Reviews",
      description: "Permanently delete review records.",
    },
  ] as const,
});
