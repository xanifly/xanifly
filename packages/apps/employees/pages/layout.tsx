import type { ReactNode } from "react";
import {
  Briefcase,
  Building2,
  ClipboardCheck,
  FileText,
  Network,
  Users,
} from "lucide-react";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionSidebarLayout, type SectionSidebarGroup } from "xanos/ui";

export default function EmployeesLayout({ children }: { children: ReactNode }) {
  const workspace = useUserBranchWorkspace();
  if (!workspace) return null;

  const baseHref = `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/employees`;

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
          label: "Org Chart",
          title: "Org Chart",
          description: "Company hierarchy",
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
  ];

  return (
    <SectionSidebarLayout
      navGroups={navGroups}
      drawerTitle="Employees"
      drawerDescription="Staff directory & structure"
      defaultTitle="Employees"
    >
      {children}
    </SectionSidebarLayout>
  );
}
