import type { ReactNode } from "react";
import { BarChart3, Building2, LayoutDashboard, ReceiptText } from "lucide-react";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionSidebarLayout, type SectionSidebarGroup } from "xanos/ui";

export default function SuppliersLayout({
  children,
}: {
  children: ReactNode;
}) {
  const workspace = useUserBranchWorkspace();

  if (!workspace) return null;

  const { org, branch } = workspace;
  const baseHref = `${orgBranchHref(org.oid, branch.bid)}/suppliers`;

  const navGroups: SectionSidebarGroup[] = [
    {
      label: "Suppliers",
      items: [
        {
          label: "Overview",
          title: "Suppliers Overview",
          description: "Vendor volume, payables, lead times & terms",
          href: baseHref,
          icon: LayoutDashboard,
          exact: true,
        },
        {
          label: "All Suppliers",
          title: "All Suppliers",
          description: "Vendors, contacts, terms & payable balances",
          href: `${baseHref}/list`,
          icon: Building2,
          exact: false,
        },
        {
          label: "Payable Ledger",
          title: "Supplier Ledger",
          description: "Purchase bills, payouts & credit notes",
          href: `${baseHref}/ledger`,
          icon: ReceiptText,
          exact: false,
        },
        {
          label: "Reports",
          title: "Supplier Reports",
          description: "Payables, vendor volume & payment terms",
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
      drawerTitle="Suppliers"
      drawerDescription="Vendors & payables"
      defaultTitle="Suppliers"
    >
      {children}
    </SectionSidebarLayout>
  );
}
