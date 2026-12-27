import type { ReactNode } from "react";
import { Banknote, Layers } from "lucide-react";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionSidebarLayout, type SectionSidebarGroup } from "xanos/ui";

export default function PayrollLayout({ children }: { children: ReactNode }) {
  const workspace = useUserBranchWorkspace();
  if (!workspace) return null;

  const baseHref = `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/payroll`;

  const navGroups: SectionSidebarGroup[] = [
    {
      label: "Payroll",
      items: [
        {
          label: "Payroll Runs",
          title: "Payroll",
          description: "Generate & pay monthly salaries",
          href: baseHref,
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
      ],
    },
  ];

  return (
    <SectionSidebarLayout
      navGroups={navGroups}
      drawerTitle="Payroll"
      drawerDescription="Salaries & payslips"
      defaultTitle="Payroll"
    >
      {children}
    </SectionSidebarLayout>
  );
}
