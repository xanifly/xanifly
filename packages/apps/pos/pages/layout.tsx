import type { ReactNode } from "react";
import { BarChart3, Clock, Receipt, ScanBarcode } from "lucide-react";
import { pathname } from "xanix";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionSidebarLayout, type SectionSidebarGroup } from "xanos/ui";

export default function PosLayout({ children }: { children: ReactNode }) {
  const workspace = useUserBranchWorkspace();
  const currentPath = pathname();

  if (!workspace) return null;

  const { org, branch } = workspace;
  const baseHref = `${orgBranchHref(org.oid, branch.bid)}/pos`;
  const isRegisterRoute = currentPath.is(baseHref, { exact: true });

  const navGroups: SectionSidebarGroup[] = [
    {
      label: "Point of Sale",
      items: [
        {
          label: "Register",
          title: "POS Register",
          description: "Barcode checkout & instant receipts",
          href: baseHref,
          icon: ScanBarcode,
          exact: true,
        },
        {
          label: "POS Sales",
          title: "POS Sales",
          description: "Orders placed from POS counter",
          href: `${baseHref}/sales`,
          icon: Receipt,
          exact: false,
        },
        {
          label: "Shifts",
          title: "Register Shifts",
          description: "Open/close cash drawer & reconciliation",
          href: `${baseHref}/shifts`,
          icon: Clock,
          exact: false,
        },
        {
          label: "Reports",
          title: "POS Reports",
          description: "Counter sales, payment, cashier & shift reports",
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
      drawerTitle="Point of Sale"
      drawerDescription="Counter checkout & shifts"
      defaultTitle="POS Register"
      disableScroll={isRegisterRoute}
    >
      {children}
    </SectionSidebarLayout>
  );
}
