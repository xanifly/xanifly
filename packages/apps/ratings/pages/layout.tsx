import type { ReactNode } from "react";
import { Flag, LayoutDashboard, ListFilter } from "lucide-react";
import { orgBranchHref } from "xanos";
import { getRegisteredApps } from "xanos/apps";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionSidebarLayout, type SectionSidebarGroup } from "xanos/ui";
import type { RatingsIntegrationConfig } from "../types";

export default function RatingsLayout({ children }: { children: ReactNode }) {
  const workspace = useUserBranchWorkspace();
  if (!workspace) return null;

  const baseHref = `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/ratings`;

  const appSidebarItems = getRegisteredApps()
    .filter((app) => {
      if (app.id === "ratings") return false;
      if (!workspace.org.installedApps.includes(app.id)) return false;
      const cfg = app.apps?.ratings as RatingsIntegrationConfig | undefined;
      return Boolean(cfg?.sidebar);
    })
    .map((app) => {
      const cfg = app.apps!.ratings as RatingsIntegrationConfig;
      return {
        label: cfg.sidebar?.label ?? cfg.label ?? app.name,
        title: cfg.sidebar?.label ?? `${app.name} Ratings`,
        description:
          cfg.sidebar?.description ?? `Ratings linked to ${app.name}`,
        href: `${baseHref}/app/${encodeURIComponent(app.id)}`,
        icon: cfg.sidebar?.icon ?? app.icon,
        exact: true,
      };
    });

  const navGroups: SectionSidebarGroup[] = [
    {
      label: "Ratings",
      items: [
        {
          label: "Overview",
          title: "Ratings Overview",
          description: "Average scores & star breakdown",
          href: baseHref,
          icon: LayoutDashboard,
          exact: true,
        },
        {
          label: "All Ratings",
          title: "All Ratings",
          description: "Filter & manage every rating",
          href: `${baseHref}/list`,
          icon: ListFilter,
          exact: true,
        },
        {
          label: "Needs Follow-up",
          title: "Flagged Ratings",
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
      drawerTitle="Ratings"
      drawerDescription="Feedback & performance scores"
      defaultTitle="Ratings"
    >
      {children}
    </SectionSidebarLayout>
  );
}
