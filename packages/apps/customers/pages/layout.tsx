import type { ReactNode } from "react";
import {
  BarChart3,
  BookOpenCheck,
  LayoutDashboard,
  Star,
  Users,
} from "lucide-react";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionSidebarLayout, type SectionSidebarGroup } from "xanos/ui";

export default function CustomersLayout({
  children,
}: {
  children: ReactNode;
}) {
  const workspace = useUserBranchWorkspace();

  if (!workspace) return null;

  const { org, branch } = workspace;
  const baseHref = `${orgBranchHref(org.oid, branch.bid)}/customers`;
  const hasReviewsApp = org.installedApps.includes("reviews");

  const navGroups: SectionSidebarGroup[] = [
    {
      label: "Customers",
      items: [
        {
          label: "Overview",
          title: "Customers Overview",
          description: "CRM health, due balances, segments & top buyers",
          href: baseHref,
          icon: LayoutDashboard,
          exact: true,
        },
        {
          label: "All Customers",
          title: "All Customers",
          description: "Profiles, segments, credit limits & due balances",
          href: `${baseHref}/list`,
          icon: Users,
          exact: false,
        },
        {
          label: "Due & Ledger",
          title: "Customer Ledger",
          description: "Payments received, store credits & loyalty history",
          href: `${baseHref}/ledger`,
          icon: BookOpenCheck,
          exact: false,
        },
        {
          label: "Reports",
          title: "Customer Reports",
          description: "Due balances, top buyers & segment summaries",
          href: `${baseHref}/reports`,
          icon: BarChart3,
          exact: true,
        },
        ...(hasReviewsApp
          ? [
              {
                label: "Reviews",
                title: "Customer Reviews",
                description: "Customer satisfaction scores & reviews",
                href: `${baseHref}/reviews`,
                icon: Star,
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
      drawerTitle="Customers"
      drawerDescription="CRM, dues & loyalty"
      defaultTitle="Customers"
    >
      {children}
    </SectionSidebarLayout>
  );
}
