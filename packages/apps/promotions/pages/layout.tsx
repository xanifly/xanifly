import type { ReactNode } from "react";
import { TicketPercent } from "lucide-react";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionSidebarLayout, type SectionSidebarGroup } from "xanos/ui";

export default function PromotionsLayout({
  children,
}: {
  children: ReactNode;
}) {
  const workspace = useUserBranchWorkspace();
  if (!workspace) return null;

  const { org, branch } = workspace;
  const baseHref = `${orgBranchHref(org.oid, branch.bid)}/promotions`;

  const navGroups: SectionSidebarGroup[] = [
    {
      label: "Promotions",
      items: [
        {
          label: "Coupons",
          title: "Coupons & Offers",
          description: "Promo codes, discounts & expiry rules",
          href: baseHref,
          icon: TicketPercent,
          exact: true,
        },
      ],
    },
  ];

  return (
    <SectionSidebarLayout
      navGroups={navGroups}
      drawerTitle="Promotions"
      drawerDescription="Coupons & discount codes"
      defaultTitle="Promotions"
    >
      {children}
    </SectionSidebarLayout>
  );
}
