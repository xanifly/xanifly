import type { ReactNode } from "react";
import {
  Award,
  Banknote,
  Briefcase,
  Building2,
  CalendarCheck,
  CalendarOff,
  ClipboardCheck,
  Clock,
  FileText,
  GraduationCap,
  Layers,
  Network,
  ReceiptText,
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
          description: "Manage staff profiles & salaries",
          href: baseHref,
          icon: Users,
          exact: true,
        },
        {
          label: "Departments",
          title: "Departments",
          description: "Organize teams & departments",
          href: `${baseHref}/departments`,
          icon: Building2,
          exact: true,
        },
        {
          label: "Designations",
          title: "Designations",
          description: "Job titles & roles",
          href: `${baseHref}/designations`,
          icon: Briefcase,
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
        {
          label: "Documents",
          title: "Documents",
          description: "Contracts, ID cards & certificates",
          href: `${baseHref}/documents`,
          icon: FileText,
          exact: true,
        },
        {
          label: "Onboarding",
          title: "Onboarding & Lifecycle",
          description: "Checklists for joining & exit",
          href: `${baseHref}/lifecycle`,
          icon: ClipboardCheck,
          exact: true,
        },
      ],
    },
    ...(timeItems.length > 0 ? [{ label: "Leaves", items: timeItems }] : []),
    ...(financeItems.length > 0 ? [{ label: "Payroll & Claims", items: financeItems }] : []),
    ...(growthItems.length > 0 ? [{ label: "Growth", items: growthItems }] : []),
  ];

  return (
    <SectionSidebarLayout
      navGroups={navGroups}
      drawerTitle="Employees"
      drawerDescription="Staff, attendance, leaves & payroll"
      defaultTitle="Employees"
    >
      {children}
    </SectionSidebarLayout>
  );
}
