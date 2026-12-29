import type { ReactNode } from "react";
import { BarChart3, CalendarCheck, CalendarOff, Clock, LayoutDashboard } from "lucide-react";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionSidebarLayout, type SectionSidebarGroup } from "xanos/ui";
import { attendancePermission } from "../permission";

export default function AttendanceLayout({ children }: { children: ReactNode }) {
  const workspace = useUserBranchWorkspace();
  if (!workspace) return null;

  const baseHref = `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/attendance`;
  const canManage = attendancePermission.has("manage");
  const canReports = attendancePermission.has("reports");
  const canOverview = canManage || canReports;
  const hasEmployeesApp = workspace.org.installedApps.includes("employees");

  const navGroups: SectionSidebarGroup[] = [
    {
      label: "Attendance",
      items: [
        ...(canOverview
          ? [
              {
                label: "Overview",
                title: "Attendance Overview",
                description: "Daily stats, monthly breakdown & live activity",
                href: `${baseHref}/overview`,
                icon: LayoutDashboard,
                exact: true,
              },
            ]
          : []),
        {
          label: canManage ? "Daily Log" : "My Attendance",
          title: canManage ? "Attendance" : "My Attendance",
          description: "One-click check-in & check-out",
          href: baseHref,
          icon: CalendarCheck,
          exact: true,
        },
        ...(!hasEmployeesApp && canManage
          ? [
              {
                label: "Leaves",
                title: "Leaves",
                description: "Leave requests & approvals",
                href: `${baseHref}/leaves`,
                icon: CalendarOff,
                exact: true,
              },
            ]
          : []),
        ...(canManage
          ? [
              {
                label: "Shifts",
                title: "Work Shifts",
                description: "Configure work hours & grace periods",
                href: `${baseHref}/shifts`,
                icon: Clock,
                exact: true,
              },
            ]
          : []),
        ...(canReports
          ? [
              {
                label: "Monthly Report",
                title: "Monthly Report",
                description: "Attendance summary & CSV export",
                href: `${baseHref}/reports`,
                icon: BarChart3,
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
      drawerTitle="Attendance"
      drawerDescription="Daily tracking, shifts & reports"
      defaultTitle="Attendance"
    >
      {children}
    </SectionSidebarLayout>
  );
}
