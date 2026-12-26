import type { ReactNode } from "react";
import {
  AtSign,
  BarChart3,
  CalendarDays,
  Image,
  LayoutDashboard,
  MessageSquareText,
  PenSquare,
} from "lucide-react";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionSidebarLayout, type SectionSidebarGroup } from "xanos/ui";

export default function SocialLayout({ children }: { children: ReactNode }) {
  const workspace = useUserBranchWorkspace();
  if (!workspace) return null;

  const { org, branch } = workspace;
  const baseHref = `${orgBranchHref(org.oid, branch.bid)}/social`;

  const navGroups: SectionSidebarGroup[] = [
    {
      label: "Social Media",
      items: [
        {
          label: "Overview",
          title: "Social Overview",
          description: "Posts, comments & connected page summary",
          href: baseHref,
          icon: LayoutDashboard,
          exact: true,
        },
      ],
    },
    {
      label: "Publishing",
      items: [
        {
          label: "Posts",
          title: "Posts & Composer",
          description: "Create, schedule, publish & manage posts",
          href: `${baseHref}/posts`,
          icon: PenSquare,
          exact: true,
        },
        {
          label: "Calendar",
          title: "Content Calendar",
          description: "Scheduled & published post timeline",
          href: `${baseHref}/calendar`,
          icon: CalendarDays,
          exact: true,
        },
        {
          label: "Media Library",
          title: "Media Library",
          description: "Reusable post images & product visuals",
          href: `${baseHref}/media`,
          icon: Image,
          exact: true,
        },
      ],
    },
    {
      label: "Engagement",
      items: [
        {
          label: "Comments",
          title: "Comments",
          description: "Reply publicly or moderate page comments",
          href: `${baseHref}/comments`,
          icon: MessageSquareText,
          exact: true,
        },
        {
          label: "Mentions",
          title: "Mentions & Tags",
          description: "Brand mentions across connected pages",
          href: `${baseHref}/mentions`,
          icon: AtSign,
          exact: true,
        },
      ],
    },
    {
      label: "Insights",
      items: [
        {
          label: "Analytics",
          title: "Social Analytics",
          description: "Publishing velocity & comment response breakdown",
          href: `${baseHref}/analytics`,
          icon: BarChart3,
          exact: true,
        },
      ],
    },
  ];

  return (
    <SectionSidebarLayout
      navGroups={navGroups}
      drawerTitle="Social Media"
      drawerDescription="Organic content & engagement"
      defaultTitle="Social Overview"
    >
      {children}
    </SectionSidebarLayout>
  );
}
