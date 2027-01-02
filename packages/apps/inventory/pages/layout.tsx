import type { ReactNode } from "react";
import {
  ArrowLeftRight,
  BarChart3,
  Boxes,
  ClipboardCheck,
  History,
  LayoutDashboard,
  Printer,
  Settings,
} from "lucide-react";
import { pathname } from "xanix";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionSidebarLayout, type SectionSidebarGroup } from "xanos/ui";
import { inventoryPermission } from "../permission";

export default function InventoryLayout({
  children,
}: {
  children: ReactNode;
}) {
  const workspace = useUserBranchWorkspace();
  const currentPath = pathname();

  if (!workspace) return null;

  const { org, branch } = workspace;
  const baseHref = `${orgBranchHref(org.oid, branch.bid)}/inventory`;
  const isLabelsRoute = currentPath.is(`${baseHref}/labels`, { exact: true });
  const canTransfer = inventoryPermission.has("transfer");
  const canAudit = inventoryPermission.has("audit");
  const canPrintLabels = inventoryPermission.has("print_labels");
  const canViewReports = inventoryPermission.has("view_reports");
  const canManageSettings = inventoryPermission.has("manage_settings");

  const navGroups: SectionSidebarGroup[] = [
    {
      label: "Inventory",
      items: [
        {
          label: "Overview",
          title: "Inventory Overview",
          description: "Stock flow, alerts & warehouse health",
          href: baseHref,
          icon: LayoutDashboard,
          exact: true,
        },
        {
          label: "Stock Levels",
          title: "Stock Levels",
          description: "Quantities & stock status per branch",
          href: `${baseHref}/stock`,
          icon: Boxes,
          exact: false,
        },
        {
          label: "Movements",
          title: "Stock Movements",
          description: "Stock in, deductions & audit history",
          href: `${baseHref}/movements`,
          icon: History,
          exact: false,
        },
      ],
    },
    {
      label: "Operations",
      items: [
        ...(canTransfer
          ? [
              {
                label: "Transfers",
                title: "Branch Transfers",
                description: "Move inventory between branches",
                href: `${baseHref}/transfers`,
                icon: ArrowLeftRight,
                exact: false,
              },
            ]
          : []),
        ...(canAudit
          ? [
              {
                label: "Stock Audits",
                title: "Stock Audits",
                description: "Physical counts & stock reconciliation",
                href: `${baseHref}/audits`,
                icon: ClipboardCheck,
                exact: false,
              },
            ]
          : []),
        ...(canPrintLabels
          ? [
              {
                label: "Barcode Labels",
                title: "Barcode Labels",
                description: "Generate & print scannable barcode stickers",
                href: `${baseHref}/labels`,
                icon: Printer,
                exact: false,
              },
            ]
          : []),
        ...(canViewReports
          ? [
              {
                label: "Reports",
                title: "Inventory Reports",
                description: "Movements, valuation, damage & low-stock reports",
                href: `${baseHref}/reports`,
                icon: BarChart3,
                exact: true,
              },
            ]
          : []),
        ...(canManageSettings
          ? [
              {
                label: "Settings",
                title: "Inventory Settings",
                description: "Reorder point, stock rules & barcode defaults",
                href: `${baseHref}/settings`,
                icon: Settings,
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
      drawerTitle="Inventory"
      drawerDescription="Inventory navigation & tools"
      defaultTitle="Inventory Overview"
      disableScroll={isLabelsRoute}
    >
      {children}
    </SectionSidebarLayout>
  );
}
