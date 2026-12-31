import type { ReactNode } from "react";
import {
  Award,
  Banknote,
  CalendarOff,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Layers,
  ListTodo,
  Network,
  ReceiptText,
  Star,
  UserPlus,
  Users,
} from "lucide-react";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionSidebarLayout, type SectionSidebarGroup } from "xanos/ui";
import { employeesPermission } from "../permission";

export default function EmployeesLayout({ children }: { children: ReactNode }) {
  const workspace = useUserBranchWorkspace();
  if (!workspace) return null;

  const baseHref = `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/employees`;
  const hasTasksApp = workspace.org.installedApps.includes("tasks");
  const hasRatingsApp = workspace.org.installedApps.includes("ratings");
  const canDocuments = employeesPermission.has("documents");
  const canLeaves = employeesPermission.has("leaves");
  const canPayroll = employeesPermission.has("payroll");
  const canExpenses = employeesPermission.has("expenses");
  const canReviews = employeesPermission.has("reviews");
  const canTraining = employeesPermission.has("training");
  const canHiring = employeesPermission.has("hiring");

  const timeItems = [
    ...(canLeaves
      ? [
          {
            label: "Leaves",
            title: "Staff Leaves",
            description: "Leave requests & approvals",
            href: `${baseHref}/leaves`,
            icon: CalendarOff,
            exact: true,
          },
        ]
      : []),
  ];

  const financeItems = [
    ...(canPayroll
      ? [
          {
            label: "Payroll",
            title: "Payroll",
            description: "Generate & pay monthly salaries",
            href: `${baseHref}/payroll`,
            icon: Banknote,
            exact: true,
          },
          {
            label: "Salary Structures",
            title: "Salary Structures",
            description: "Reusable salary templates",
            href: `${baseHref}/salary-structures`,
            icon: Layers,
            exact: true,
          },
        ]
      : []),
    ...(canExpenses
      ? [
          {
            label: "Expenses",
            title: "Staff Expenses",
            description: "Claims & reimbursements",
            href: `${baseHref}/expenses`,
            icon: ReceiptText,
            exact: true,
          },
        ]
      : []),
  ];

  const growthItems = [
    ...(canReviews
      ? [
          {
            label: "Performance",
            title: "Staff Performance",
            description: "KPI ratings & reviews",
            href: `${baseHref}/performance`,
            icon: Award,
            exact: true,
          },
        ]
      : []),
    ...(canTraining
      ? [
          {
            label: "Training",
            title: "Staff Training",
            description: "Courses & skill development",
            href: `${baseHref}/training`,
            icon: GraduationCap,
            exact: true,
          },
        ]
      : []),
    ...(canHiring
      ? [
          {
            label: "Hiring",
            title: "Jobs & Hiring",
            description: "Job openings & applicants",
            href: `${baseHref}/hiring`,
            icon: UserPlus,
            exact: true,
          },
        ]
      : []),
  ];

  const navGroups: SectionSidebarGroup[] = [
    {
      label: "Employees",
      items: [
        {
          label: "Directory",
          title: "Employees",
          description: "Team directory & HR profiles",
          href: baseHref,
          icon: Users,
          exact: true,
        },
        {
          label: "Employee Chart",
          title: "Employee Chart",
          description: "Team reporting hierarchy",
          href: `${baseHref}/org-chart`,
          icon: Network,
          exact: true,
        },
        ...(canDocuments
          ? [
              {
                label: "Documents",
                title: "Documents",
                description: "Contracts, ID cards & certificates",
                href: `${baseHref}/documents`,
                icon: FileText,
                exact: true,
              },
            ]
          : []),
        {
          label: "Onboarding & Exit",
          title: "Onboarding & Offboarding",
          description: "Checklists for joining & exit",
          href: `${baseHref}/lifecycle`,
          icon: ClipboardCheck,
          exact: true,
        },
        ...(hasTasksApp
          ? [
              {
                label: "Tasks",
                title: "Employee Tasks",
                description: "Tasks linked to employees",
                href: `${baseHref}/tasks`,
                icon: ListTodo,
                exact: true,
              },
            ]
          : []),
        ...(hasRatingsApp
          ? [
              {
                label: "Ratings",
                title: "Employee Ratings",
                description: "Performance ratings & reviews",
                href: `${baseHref}/ratings`,
                icon: Star,
                exact: true,
              },
            ]
          : []),
      ],
    },
    ...(timeItems.length > 0 ? [{ label: "Leaves", items: timeItems }] : []),
    ...(financeItems.length > 0
      ? [{ label: "Payroll & Claims", items: financeItems }]
      : []),
    ...(growthItems.length > 0 ? [{ label: "Growth", items: growthItems }] : []),
  ];

  return (
    <SectionSidebarLayout
      navGroups={navGroups}
      drawerTitle="Employees"
      drawerDescription="HR profiles, leaves & payroll"
      defaultTitle="Employees"
    >
      {children}
    </SectionSidebarLayout>
  );
}
