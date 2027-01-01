import type { ReactNode } from "react";
import { BarChart3, LayoutDashboard, Settings, Truck } from "lucide-react";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionSidebarLayout, type SectionSidebarGroup } from "xanos/ui";

export default function ShipmentsLayout({ children }: { children: ReactNode }) {
  const workspace = useUserBranchWorkspace();
  if (!workspace) return null;

  const { org, branch } = workspace;
  const baseHref = `${orgBranchHref(org.oid, branch.bid)}/shipments`;

  const navGroups: SectionSidebarGroup[] = [
    {
      label: "Shipments",
      items: [
        {
          label: "Overview",
          title: "Shipments Overview",
          description: "Parcel dispatch queue & courier summary",
          href: baseHref,
          icon: LayoutDashboard,
          exact: true,
        },
        {
          label: "All Shipments",
          title: "All Shipments",
          description: "Tracking codes, couriers & COD status",
          href: `${baseHref}/list`,
          icon: Truck,
          exact: false,
        },
        {
          label: "Reports",
          title: "Shipment Reports",
          description: "Courier performance, delivery summary & COD reports",
          href: `${baseHref}/reports`,
          icon: BarChart3,
          exact: true,
        },
        {
          label: "Settings",
          title: "Shipment Settings",
          description: "Default courier, shipping fees, automation & alerts",
          href: `${baseHref}/settings`,
          icon: Settings,
          exact: true,
        },
      ],
    },
  ];

  return (
    <SectionSidebarLayout
      navGroups={navGroups}
      drawerTitle="Shipments"
      drawerDescription="Courier dispatch & tracking"
      defaultTitle="Shipments Overview"
    >
      {children}
    </SectionSidebarLayout>
  );
}
