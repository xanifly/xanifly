import type { ReactNode } from "react";
import { Flag, LayoutDashboard, ListFilter } from "lucide-react";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionSidebarLayout, type SectionSidebarGroup } from "xanos/ui";

export default function RatingsLayout({ children }: { children: ReactNode }) {
  const workspace = useUserBranchWorkspace();
  if (!workspace) return null;

  const baseHref = `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/ratings`;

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
