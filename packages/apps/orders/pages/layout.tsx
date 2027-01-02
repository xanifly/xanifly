import type { ReactNode } from "react";
import {
  BarChart3,
  CheckCircle2,
  Clock,
  LayoutDashboard,
  ListTodo,
  PhoneOff,
  RotateCcw,
  Settings,
  ShoppingBag,
  Star,
} from "lucide-react";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionSidebarLayout, type SectionSidebarGroup } from "xanos/ui";
import { ordersPermission } from "../permission";

export default function OrdersLayout({ children }: { children: ReactNode }) {
  const workspace = useUserBranchWorkspace();

  if (!workspace) return null;

  const { org, branch } = workspace;
  const baseHref = `${orgBranchHref(org.oid, branch.bid)}/orders`;
  const hasReviewsApp = org.installedApps.includes("reviews");
  const hasTasksApp = org.installedApps.includes("tasks");
  const canViewReports = ordersPermission.has("view_reports");
  const canManageSettings = ordersPermission.has("manage_settings");

  const navGroups: SectionSidebarGroup[] = [
    {
      label: "Orders",
      items: [
        {
          label: "Overview",
          title: "Orders Overview",
          description: "Revenue, KPIs & sales performance",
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
          exact: true,
        },
        ...(canViewReports
          ? [
              {
                label: "Reports",
                title: "Order Reports",
                description: "Sales summary, channels, profit & branch reports",
                href: `${baseHref}/reports`,
                icon: BarChart3,
                exact: true,
              },
            ]
          : []),
        ...(hasTasksApp
          ? [
              {
                label: "Tasks",
                title: "Order Tasks",
                description: "Follow-up tasks linked to orders",
                href: `${baseHref}/tasks`,
                icon: ListTodo,
                exact: true,
              },
            ]
          : []),
        ...(hasReviewsApp
          ? [
              {
                label: "Reviews",
                title: "Order Reviews",
                description: "Delivery, packaging & accuracy reviews",
                href: `${baseHref}/reviews`,
                icon: Star,
                exact: true,
              },
            ]
          : []),
        ...(canManageSettings
          ? [
              {
                label: "Settings",
                title: "Order Settings",
                description: "Duplicate detection & order rules",
                href: `${baseHref}/settings`,
                icon: Settings,
                exact: true,
              },
            ]
          : []),
      ],
    },
    {
      label: "Quick Views",
      items: [
        {
          label: "Pending",
          title: "Pending Orders",
          description: "Orders waiting for confirmation",
          href: `${baseHref}/pending`,
          icon: Clock,
          exact: true,
        },
        {
          label: "No Response",
          title: "No Response Orders",
          description: "Calls not answered yet",
          href: `${baseHref}/follow-up`,
          icon: PhoneOff,
          exact: true,
        },
        {
          label: "Confirmed",
          title: "Confirmed Orders",
          description: "Ready for packing & shipment",
          href: `${baseHref}/confirmed`,
          icon: CheckCircle2,
          exact: true,
        },
        {
          label: "Returns",
          title: "Returned Orders",
          description: "Returned & refunded orders",
          href: `${baseHref}/returns`,
          icon: RotateCcw,
          exact: true,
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
