import { Permission } from "xanos/permissions";

export const tasksPermission = new Permission({
  app: "tasks",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "View Tasks",
      description: "View tasks assigned to you and access the Tasks workspace.",
    },
    {
      key: "view_all",
      label: "View All Team Tasks",
      description:
        "View all organization tasks, board, today focus, and overdue items across all team members.",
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
      key: "comment",
      label: "Comment on Tasks",
      description: "Post comments and follow-up updates on tasks.",
    },
    {
      key: "delete",
      label: "Delete Tasks",
      description: "Delete tasks, subtasks, and comments.",
    },
  ] as const,
});
