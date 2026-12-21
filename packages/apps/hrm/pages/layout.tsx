import type { ReactNode } from "react";
import {
  Award,
  BadgeCheck,
  Banknote,
  BarChart3,
  Briefcase,
  Building2,
  CalendarCheck,
  CalendarOff,
  CheckSquare,
  Clock,
  FileText,
  GraduationCap,
  Layers,
  LayoutDashboard,
  Network,
  Receipt,
  UserCircle2,
  Users,
} from "lucide-react";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionSidebarLayout, type SectionSidebarGroup } from "xanos/ui";

export default function HrmLayout({ children }: { children: ReactNode }) {
  const workspace = useUserBranchWorkspace();
  if (!workspace) return null;

  const { org, branch } = workspace;
  const baseHref = `${orgBranchHref(org.oid, branch.bid)}/hrm`;

  const navGroups: SectionSidebarGroup[] = [
    {
      label: "Core HRM",
      items: [
        {
          label: "Overview",
          title: "HRM Overview",
          description: "Workforce health, attendance, leaves & payroll snapshot",
          href: baseHref,
          icon: LayoutDashboard,
          exact: true,
        },
        {
          label: "Employees",
          title: "Employees",
          description: "Staff directory, roles & monthly salaries",
          href: `${baseHref}/employees`,
          icon: Users,
          exact: false,
        },
        {
          label: "Departments",
          title: "Departments & Designations",
          description: "Organize company departments and job titles",
          href: `${baseHref}/departments`,
          icon: Building2,
          exact: false,
        },
        {
          label: "Roles",
          title: "Roles & Designations",
          description: "Manage job titles and roles linked to departments",
          href: `${baseHref}/designations`,
          icon: BadgeCheck,
          exact: false,
        },
        {
          label: "Attendance",
          title: "Attendance",
          description: "Mark daily present, absent, late or leave",
          href: `${baseHref}/attendance`,
          icon: CalendarCheck,
          exact: false,
        },
        {
          label: "Leave",
          title: "Leave Management",
          description: "Track and approve employee leave requests",
          href: `${baseHref}/leaves`,
          icon: CalendarOff,
          exact: false,
        },
        {
          label: "Shifts",
          title: "Shifts",
          description: "Define work schedules, hours & grace periods",
          href: `${baseHref}/shifts`,
          icon: Clock,
          exact: false,
        },
        {
          label: "Self-Service",
          title: "Employee Self-Service",
          description: "Your profile, attendance, leaves & payslips",
          href: `${baseHref}/self-service`,
          icon: UserCircle2,
          exact: false,
        },
      ],
    },
    {
      label: "Payroll & Admin",
      items: [
        {
          label: "Payroll",
          title: "Payroll",
          description: "Generate & pay monthly salary slips",
          href: `${baseHref}/payroll`,
          icon: Banknote,
          exact: false,
        },
        {
          label: "Salary Structures",
          title: "Salary Structures",
          description: "Configure base pay, allowances & deductions",
          href: `${baseHref}/salary-structures`,
          icon: Layers,
          exact: false,
        },
        {
          label: "Expenses",
          title: "Employee Expenses",
          description: "Approve and reimburse staff expense claims",
          href: `${baseHref}/expenses`,
          icon: Receipt,
          exact: false,
        },
        {
          label: "Documents",
          title: "Employee Documents",
          description: "Contracts, ID cards, certificates & expiry dates",
          href: `${baseHref}/documents`,
          icon: FileText,
          exact: false,
        },
        {
          label: "Onboarding",
          title: "Onboarding & Offboarding",
          description: "Manage joining and exit checklists",
          href: `${baseHref}/lifecycle`,
          icon: CheckSquare,
          exact: false,
        },
      ],
    },
    {
      label: "Advanced HRM",
      items: [
        {
          label: "Recruitment",
          title: "Recruitment",
          description: "Job openings & applicant pipeline",
          href: `${baseHref}/recruitment`,
          icon: Briefcase,
          exact: false,
        },
        {
          label: "Performance",
          title: "Performance",
          description: "Employee goals, ratings & feedback reviews",
          href: `${baseHref}/performance`,
          icon: Award,
          exact: false,
        },
        {
          label: "Training",
          title: "Training",
          description: "Schedule courses & track staff development",
          href: `${baseHref}/training`,
          icon: GraduationCap,
          exact: false,
        },
        {
          label: "Org Chart",
          title: "Organization Chart",
          description: "Visual reporting hierarchy across teams",
          href: `${baseHref}/org-chart`,
          icon: Network,
          exact: false,
        },
        {
          label: "Analytics",
          title: "Workforce Analytics",
          description: "Headcount, attendance, leave & payroll insights",
          href: `${baseHref}/analytics`,
          icon: BarChart3,
          exact: false,
        },
      ],
    },
  ];

  return (
    <SectionSidebarLayout
      navGroups={navGroups}
      drawerTitle="HRM"
      drawerDescription="Core HR, payroll & analytics"
      defaultTitle="HRM Overview"
    >
      {children}
    </SectionSidebarLayout>
  );
}
