import { Permission } from "xanos/permissions";

export const tasksPermission = new Permission({
  app: "tasks",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "View Tasks",
      description: "View tasks, today focus, board, and overdue items.",
    },
    {
      key: "manage",
      label: "Manage Tasks",
      description: "Create, edit, and complete tasks and checklists.",
    },
    {
      key: "assign",
      label: "Assign Tasks",
      description: "Assign or reassign tasks to team members.",
    },
    {
      key: "delete",
      label: "Delete Tasks",
      description: "Delete tasks and subtasks.",
    },
  ] as const,
});
