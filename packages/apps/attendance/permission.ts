import { Permission } from "xanos/permissions";

export const attendancePermission = new Permission({
  app: "attendance",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "View Attendance",
      description: "View daily staff attendance logs and shifts.",
    },
    {
      key: "manage",
      label: "Manage Attendance",
      description: "Mark attendance and configure work shifts.",
    },
    {
      key: "delete",
      label: "Delete Records",
      description: "Delete attendance or shift records.",
    },
  ] as const,
});
