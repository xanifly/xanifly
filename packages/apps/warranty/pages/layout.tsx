import type { ReactNode } from "react";
import {
  AlertTriangle,
  LayoutDashboard,
  ListTodo,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionSidebarLayout, type SectionSidebarGroup } from "xanos/ui";

export default function WarrantyLayout({ children }: { children: ReactNode }) {
  const workspace = useUserBranchWorkspace();
  if (!workspace) return null;

  const baseHref = `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/warranty`;
  const hasTasksApp = workspace.org.installedApps.includes("tasks");

  const navGroups: SectionSidebarGroup[] = [
    {
      label: "Warranty",
      items: [
        {
          label: "Overview",
          title: "Warranty Overview",
          description: "Claims statistics, trends & overdue alerts",
          href: `${baseHref}/overview`,
          icon: LayoutDashboard,
          exact: true,
        },
        {
          label: "All Claims",
          title: "Warranty Claims",
          description: "Track customer & supplier warranties",
          href: baseHref,
          icon: ShieldCheck,
          exact: true,
        },
        {
          label: "With Suppliers",
          title: "With Suppliers",
          description: "Items sent to suppliers / service centers",
          href: `${baseHref}/suppliers`,
          icon: Truck,
          exact: true,
        },
        {
          label: "Overdue",
          title: "Overdue Returns",
          description: "Items past expected return date",
          href: `${baseHref}/overdue`,
          icon: AlertTriangle,
          exact: true,
        },
        ...(hasTasksApp
          ? [
              {
                label: "Tasks",
                title: "Warranty Tasks",
                description: "Follow-up tasks linked to warranty claims",
                href: `${baseHref}/tasks`,
                icon: ListTodo,
                exact: true,
              },
            ]
          : []),
      ],
    },
  ];

  return (
    <SectionSidebarLayout
      navGroups={navGroups}
      drawerTitle="Warranty"
      drawerDescription="Claims & return tracking"
      defaultTitle="Warranty"
    >
      {children}
    </SectionSidebarLayout>
  );
}
