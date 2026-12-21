import type { ReactNode } from "react";
import { FileText, LayoutDashboard } from "lucide-react";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionSidebarLayout, type SectionSidebarGroup } from "xanos/ui";

export default function InvoicesLayout({ children }: { children: ReactNode }) {
  const workspace = useUserBranchWorkspace();
  if (!workspace) return null;

  const { org, branch } = workspace;
  const baseHref = `${orgBranchHref(org.oid, branch.bid)}/invoices`;

  const navGroups: SectionSidebarGroup[] = [
    {
      label: "Invoices",
      items: [
        {
          label: "Overview",
          title: "Invoices & Quotations",
          description: "Billing summary, receivables & quotations",
          href: baseHref,
          icon: LayoutDashboard,
          exact: true,
        },
        {
          label: "All Documents",
          title: "All Invoices & Quotations",
          description: "Filter, search & manage client billing",
          href: `${baseHref}/list`,
          icon: FileText,
          exact: false,
        },
      ],
    },
  ];

  return (
    <SectionSidebarLayout
      navGroups={navGroups}
      drawerTitle="Invoices"
      drawerDescription="Invoices & quotations"
      defaultTitle="Invoices"
    >
      {children}
    </SectionSidebarLayout>
  );
}
