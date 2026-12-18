import type { ReactNode } from "react";
import { LayoutDashboard, ShoppingBag } from "lucide-react";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionSidebarLayout, type SectionSidebarGroup } from "xanos/ui";

export default function OrdersLayout({ children }: { children: ReactNode }) {
  const workspace = useUserBranchWorkspace();

  if (!workspace) return null;

  const { org, branch } = workspace;
  const baseHref = `${orgBranchHref(org.oid, branch.bid)}/orders`;

  const navGroups: SectionSidebarGroup[] = [
    {
      label: "Orders",
      items: [
        {
          label: "Overview",
          title: "Orders Overview",
          description: "Fulfillment health, channels & action queue",
          href: baseHref,
          icon: LayoutDashboard,
          exact: true,
        },
        {
          label: "All Orders",
          title: "All Orders",
          description: "POS, online, phone & social orders",
          href: `${baseHref}/list`,
          icon: ShoppingBag,
          exact: false,
        },
      ],
    },
  ];

  return (
    <SectionSidebarLayout
      navGroups={navGroups}
      drawerTitle="Orders"
      drawerDescription="Fulfillment & sales channels"
      defaultTitle="Orders Overview"
    >
      {children}
    </SectionSidebarLayout>
  );
}
