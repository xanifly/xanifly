import type { ReactNode } from "react";
import {
  AlertTriangle,
  CalendarClock,
  Kanban,
  ListTodo,
  UserCheck,
} from "lucide-react";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionSidebarLayout, type SectionSidebarGroup } from "xanos/ui";
import { tasksPermission } from "../permission";

export default function TasksLayout({ children }: { children: ReactNode }) {
  const workspace = useUserBranchWorkspace();
  if (!workspace) return null;

  const baseHref = `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/tasks`;
  const canViewAll =
    tasksPermission.has("view_all") || tasksPermission.has("manage");

  const navGroups: SectionSidebarGroup[] = [
    {
      label: "Tasks",
      items: [
        ...(canViewAll
          ? [
              {
                label: "All Tasks",
                title: "Tasks",
                description: "All tasks across every app",
                href: baseHref,
                icon: ListTodo,
                exact: true,
              },
            ]
          : []),
        {
          label: "My Tasks",
          title: "My Tasks",
          description: "Assigned directly to you",
          href: `${baseHref}/my`,
          icon: UserCheck,
          exact: true,
        },
        {
          label: "Today",
          title: "Today's Focus",
          description: "Due today & overdue items",
          href: `${baseHref}/today`,
          icon: CalendarClock,
          exact: true,
        },
        {
          label: "Board",
          title: "Task Board",
          description: "Drag & drop workflow view",
          href: `${baseHref}/board`,
          icon: Kanban,
          exact: true,
        },
        {
          label: "Overdue",
          title: "Overdue Tasks",
          description: "Items past their due date",
          href: `${baseHref}/overdue`,
          icon: AlertTriangle,
          exact: true,
        },
      ],
    },
  ];

  return (
    <SectionSidebarLayout
      navGroups={navGroups}
      drawerTitle="Tasks"
      drawerDescription="Follow-ups & checklists"
      defaultTitle="Tasks"
    >
      {children}
    </SectionSidebarLayout>
  );
}
