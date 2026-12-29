import { Permission } from "xanos/permissions";

export const ratingsPermission = new Permission({
  app: "ratings",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "View Ratings",
      description: "View ratings submitted by you and basic summary metrics.",
    },
    {
      key: "view_all",
      label: "View All Ratings",
      description:
        "View all customer, employee, order, and product ratings across the organization.",
    },
    {
      key: "rate",
      label: "Submit Ratings",
      description: "Create and submit star ratings, criteria scores, and feedback.",
    },
    {
      key: "manage",
      label: "Manage & Respond",
      description:
        "Edit ratings, reply to feedback, and flag or resolve low ratings.",
    },
    {
      key: "delete",
      label: "Delete Ratings",
      description: "Permanently delete rating records.",
    },
  ] as const,
});
