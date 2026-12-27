import type { ReactNode } from "react";
import { CalendarCheck, Clock } from "lucide-react";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionSidebarLayout, type SectionSidebarGroup } from "xanos/ui";

export default function AttendanceLayout({ children }: { children: ReactNode }) {
  const workspace = useUserBranchWorkspace();
  if (!workspace) return null;

  const baseHref = `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/attendance`;

  const navGroups: SectionSidebarGroup[] = [
    {
      label: "Attendance",
      items: [
        {
          label: "Daily Log",
          title: "Attendance",
          description: "Mark & review daily staff attendance",
          href: baseHref,
          icon: CalendarCheck,
          exact: true,
        },
        {
          label: "Shifts",
          title: "Work Shifts",
          description: "Configure work hours & grace periods",
          href: `${baseHref}/shifts`,
          icon: Clock,
          exact: true,
        },
      ],
    },
  ];

  return (
    <SectionSidebarLayout
      navGroups={navGroups}
      drawerTitle="Attendance"
      drawerDescription="Daily tracking & shifts"
      defaultTitle="Attendance"
    >
      {children}
    </SectionSidebarLayout>
  );
}
