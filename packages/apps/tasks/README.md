# `@xanos/tasks` — Universal Task Management App

Shared organization-wide task management engine for general to-dos, follow-ups, inquiries, checklists, comments, and cross-app workflows (e.g., Employees Onboarding & Offboarding).

## Exports
- `@xanos/tasks` / `./config` — `AppConfig`, context menu, AI models/navigation/actions
- `@xanos/tasks/db` — `TaskModel`, `TaskSubtaskModel`, `TaskCommentModel`, `TaskAssigneeModel` and status/priority/type/recurrence types
- `@xanos/tasks/permission` — `tasksPermission`
- `@xanos/tasks/drawers` — `tasksDrawers` (`tasks:task`)
- `@xanos/tasks/lib` — `Tasks` service (`create`, `setStatus`, `toggleDone`, `bulkComplete`, `bulkDelete`, `delete`, checklists, comments, assignees, notifications)
- `@xanos/tasks/utils` — Formatting, label helpers (`buildTaskAppLabel`, `mergeTaskAppLabel`), color presets, recurrence & status/priority metadata
- `@xanos/tasks/ui` — `EntityTasksPanel` for embedding entity-scoped tasks inside other apps

## Permissions (`tasksPermission`, audience: `organization`)
- `tasks:view` — View tasks assigned to you and access the Tasks workspace
- `tasks:view_all` — View all organization tasks, board, today focus, and overdue items across all team members (when absent, views automatically scope to tasks assigned to the signed-in user's team record)
- `tasks:manage` — Create, edit, reorder, and complete tasks and checklists
- `tasks:assign` — Assign or reassign tasks to organization team members
- `tasks:comment` — Post comments and follow-up updates on tasks
- `tasks:delete` — Delete tasks, subtasks, and comments

## Database Schemas (`packages/apps/tasks/schemas`)
- `TaskSchema` (`tasks`) — Core task record (`organization`, `branch`, `title`, `description`, `type`, `status`, `priority`, `recurrence`, `dueDate`, `labels`, `coverColor`, `sourceApp`, `entityType`, `entityId`, `groupKey`, `sortOrder`, `createdBy`, `completedAt`)
- `TaskAssigneeSchema` (`task_assignees`) — Relational many-to-many assignment linking `task` to `teamMember` (`OrganizationTeamSchema`) and `assignBy` (`UserSchema`) — supports both login-enabled users and non-login organization staff
- `TaskSubtaskSchema` (`task_subtasks`) — Ordered checklist items per task
- `TaskCommentSchema` (`task_comments`) — Discussion & follow-up comments per task

## Global Drawer (`Drawer.open`)
- `tasks:task` — Unified right-side task drawer supporting both **Create** (transitions directly into Edit mode after saving without closing) and **Edit** modes, colored cover header, 3 tabs (**Details**, **Checklist**, **Comments**), labels, due dates, recurrence, and multi-member assignment across all active `organization_teams` members.

## Routes
- `/:org/:branch/tasks` — Server-side paginated `DataTable` of all tasks (scoped to `My Tasks` if `tasks:view_all` is not granted)
- `/:org/:branch/tasks/my` — Tasks assigned to the current user
- `/:org/:branch/tasks/today` — Tasks due today and overdue open items
- `/:org/:branch/tasks/board` — 4-column drag-and-drop Kanban board (`todo`, `in_progress`, `waiting`, `completed`) powered by `xandrip`
- `/:org/:branch/tasks/overdue` — Open tasks past their due date

## Widgets
- `tasks:my_tasks` — Dashboard widget listing open tasks assigned to the current user with one-click completion

## Integrating Another App (`AppConfig.apps.tasks`)
Any app can expose itself under **Related To** in the Tasks drawer (with optional workflow groups and target search) from its own `config.ts`:
```ts
apps: {
  tasks: {
    entityType: "employee",
    label: "Employee",
    defaultType: "checklist",
    groups: [
      { key: "onboarding", label: "Onboarding", color: "emerald" },
      { key: "offboarding", label: "Offboarding", color: "rose" },
    ],
    // Optional server-side search (omit when task Members already represent the target)
    async loadTargets({ orgId, branchId, search }) {
      return [{ id: 1, name: "Item Name", subtitle: "Optional" }];
    },
  },
}
```
