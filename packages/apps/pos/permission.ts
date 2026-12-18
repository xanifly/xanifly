import { Permission } from "xanos/permissions";

export const posPermission = new Permission({
  app: "pos",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "Access POS",
      description: "Open counter register and view current shift sales.",
    },
    {
      key: "create",
      label: "Process sales",
      description: "Create counter checkout bills and issue customer receipts.",
    },
  ] as const,
});
