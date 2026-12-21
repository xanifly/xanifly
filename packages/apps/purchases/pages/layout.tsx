import type { ReactNode } from "react";
import { BarChart3, ClipboardList, LayoutDashboard } from "lucide-react";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionSidebarLayout, type SectionSidebarGroup } from "xanos/ui";

export default function PurchasesLayout({ children }: { children: ReactNode }) {
  const workspace = useUserBranchWorkspace();
  if (!workspace) return null;

  const { org, branch } = workspace;
  const baseHref = `${orgBranchHref(org.oid, branch.bid)}/purchases`;

  const navGroups: SectionSidebarGroup[] = [
    {
      label: "Purchases",
      items: [
        {
          label: "Overview",
          title: "Purchases Overview",
          description: "PO summary, pending receipts & supplier dues",
          href: baseHref,
          icon: LayoutDashboard,
          exact: true,
        },
        {
          label: "Purchase Orders",
          title: "Purchase Orders",
          description: "Create, view & receive supplier POs",
          href: `${baseHref}/list`,
          icon: ClipboardList,
          exact: false,
        },
        {
          label: "Reports",
          title: "Purchase Reports",
          description: "Spending summary & supplier breakdown",
          href: `${baseHref}/reports`,
          icon: BarChart3,
          exact: true,
        },
      ],
    },
  ];

  return (
    <SectionSidebarLayout
      navGroups={navGroups}
      drawerTitle="Purchases"
      drawerDescription="Purchase orders & stock-in"
      defaultTitle="Purchases"
    >
      {children}
    </SectionSidebarLayout>
  );
}
