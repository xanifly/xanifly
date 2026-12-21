import type { ReactNode } from "react";
import {
  ArrowLeftRight,
  BarChart3,
  Landmark,
  LayoutDashboard,
  Tag,
} from "lucide-react";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionSidebarLayout, type SectionSidebarGroup } from "xanos/ui";

export default function FinanceLayout({ children }: { children: ReactNode }) {
  const workspace = useUserBranchWorkspace();
  if (!workspace) return null;

  const { org, branch } = workspace;
  const baseHref = `${orgBranchHref(org.oid, branch.bid)}/finance`;

  const navGroups: SectionSidebarGroup[] = [
    {
      label: "Finance",
      items: [
        {
          label: "Overview",
          title: "Finance Overview",
          description: "Cash balances, income, expenses & net profit",
          href: baseHref,
          icon: LayoutDashboard,
          exact: true,
        },
        {
          label: "Transactions",
          title: "Transactions",
          description: "Expenses, income entries & account transfers",
          href: `${baseHref}/transactions`,
          icon: ArrowLeftRight,
          exact: false,
        },
        {
          label: "Accounts",
          title: "Accounts",
          description: "Cash drawers, bank & MFS balances",
          href: `${baseHref}/accounts`,
          icon: Landmark,
          exact: false,
        },
        {
          label: "Categories",
          title: "Categories",
          description: "Income & expense categories",
          href: `${baseHref}/categories`,
          icon: Tag,
          exact: false,
        },
        {
          label: "Reports",
          title: "Finance Reports",
          description: "Profit & Loss (P&L), category & account reports",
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
      drawerTitle="Finance"
      drawerDescription="Accounts, expenses & P&L"
      defaultTitle="Finance"
    >
      {children}
    </SectionSidebarLayout>
  );
}
