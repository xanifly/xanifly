import { Permission } from "xanos/permissions";

export const attendancePermission = new Permission({
  app: "attendance",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "View Attendance",
      description: "View daily staff attendance logs and work shifts.",
    },
    {
      key: "manage",
      label: "Manage Attendance",
      description:
        "Mark attendance, record check-in/out times, and configure work shifts.",
    },
    {
      key: "reports",
      label: "Attendance Reports",
      description: "View and export monthly staff attendance summaries.",
    },
    {
      key: "delete",
      label: "Delete Records",
      description: "Delete attendance or shift records.",
    },
  ] as const,
});
