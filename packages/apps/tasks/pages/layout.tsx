import type { ReactNode } from "react";
import {
  AlertTriangle,
  CalendarClock,
  LayoutDashboard,
  ListTodo,
  UserCheck,
} from "lucide-react";
import { orgBranchHref } from "xanos";
import { getRegisteredApps } from "xanos/apps";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionSidebarLayout, type SectionSidebarGroup } from "xanos/ui";
import { tasksPermission } from "../permission";
import type { TasksIntegrationConfig } from "../types";

export default function TasksLayout({ children }: { children: ReactNode }) {
  const workspace = useUserBranchWorkspace();
  if (!workspace) return null;

  const baseHref = `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/tasks`;
  const canViewAll =
    tasksPermission.has("view_all") || tasksPermission.has("manage");

  const appSidebarItems = getRegisteredApps()
    .filter((app) => {
      if (app.id === "tasks") return false;
      if (!workspace.org.installedApps.includes(app.id)) return false;
      const cfg = app.apps?.tasks as TasksIntegrationConfig | undefined;
      return Boolean(cfg?.sidebar);
    })
    .map((app) => {
      const cfg = app.apps!.tasks as TasksIntegrationConfig;
      return {
        label: cfg.sidebar?.label ?? cfg.label ?? app.name,
        title: cfg.sidebar?.label ?? `${app.name} Tasks`,
        description:
          cfg.sidebar?.description ?? `Tasks linked to ${app.name}`,
        href: `${baseHref}/app/${encodeURIComponent(app.id)}`,
        icon: cfg.sidebar?.icon ?? app.icon,
        exact: true,
      };
    });

  const navGroups: SectionSidebarGroup[] = [
    {
      label: "Tasks",
      items: [
        {
          label: "Overview",
          title: "Tasks Overview",
          description: "Priorities, overdue items & status breakdown",
          href: `${baseHref}/overview`,
          icon: LayoutDashboard,
          exact: true,
        },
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
          label: "Overdue",
          title: "Overdue Tasks",
          description: "Items past their due date",
          href: `${baseHref}/overdue`,
          icon: AlertTriangle,
          exact: true,
        },
      ],
    },
    ...(canViewAll && appSidebarItems.length > 0
      ? [{ label: "By App", items: appSidebarItems }]
      : []),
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
