import { Permission } from "xanos/permissions";

export const warrantyPermission = new Permission({
  app: "warranty",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "View Warranties",
      description: "View warranty claims, supplier returns, and overdue items.",
    },
    {
      key: "manage",
      label: "Manage Warranties",
      description: "Create, update status, and resolve warranty claims.",
    },
    {
      key: "delete",
      label: "Delete Warranties",
      description: "Delete warranty claim records.",
    },
  ] as const,
});
