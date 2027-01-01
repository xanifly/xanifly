import type { ReactNode } from "react";
import { Flag, LayoutDashboard, ListFilter } from "lucide-react";
import { orgBranchHref } from "xanos";
import { getRegisteredApps } from "xanos/apps";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionSidebarLayout, type SectionSidebarGroup } from "xanos/ui";
import type { ReviewsIntegrationConfig } from "../types";

export default function ReviewsLayout({ children }: { children: ReactNode }) {
  const workspace = useUserBranchWorkspace();
  if (!workspace) return null;

  const baseHref = `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/reviews`;

  const appSidebarItems = getRegisteredApps()
    .filter((app) => {
      if (app.id === "reviews") return false;
      if (!workspace.org.installedApps.includes(app.id)) return false;
      const cfg = app.apps?.reviews as ReviewsIntegrationConfig | undefined;
      return Boolean(cfg?.sidebar);
    })
    .map((app) => {
      const cfg = app.apps!.reviews as ReviewsIntegrationConfig;
      return {
        label: cfg.sidebar?.label ?? cfg.label ?? app.name,
        title: cfg.sidebar?.label ?? `${app.name} Reviews`,
        description:
          cfg.sidebar?.description ?? `Reviews linked to ${app.name}`,
        href: `${baseHref}/app/${encodeURIComponent(app.id)}`,
        icon: cfg.sidebar?.icon ?? app.icon,
        exact: true,
      };
    });

  const navGroups: SectionSidebarGroup[] = [
    {
      label: "Reviews",
      items: [
        {
          label: "Overview",
          title: "Reviews Overview",
          description: "Average scores & star breakdown",
          href: baseHref,
          icon: LayoutDashboard,
          exact: true,
        },
        {
          label: "All Reviews",
          title: "All Reviews",
          description: "Filter & manage every review",
          href: `${baseHref}/list`,
          icon: ListFilter,
          exact: true,
        },
        {
          label: "Needs Follow-up",
          title: "Flagged Reviews",
          description: "Low scores & flagged reviews",
          href: `${baseHref}/flagged`,
          icon: Flag,
          exact: true,
        },
      ],
    },
    ...(appSidebarItems.length > 0
      ? [{ label: "By App", items: appSidebarItems }]
      : []),
  ];

  return (
    <SectionSidebarLayout
      navGroups={navGroups}
      drawerTitle="Reviews"
      drawerDescription="Feedback & performance scores"
      defaultTitle="Reviews"
    >
      {children}
    </SectionSidebarLayout>
  );
}
