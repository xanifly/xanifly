import { useEffect, type ReactNode } from "react";
import {
  Bell,
  Bot,
  Building2,
  Clock,
  GitBranch,
  Layers,
  LayoutGrid,
  PanelLeft,
  Plug,
  Users,
} from "lucide-react";
import { cn } from "cn";
import { navigate, pathname } from "xanix";
import {
  SectionSidebarLayout,
  type SectionSidebarItem,
} from "@/components/layout/SectionSidebarLayout";
import { useUserBranchWorkspace } from "@/hooks";
import { integrationsCatalogHref } from "@/lib/integrationRegistry";
import { orgBranchHref } from "@/lib/utils";
import { SettingsLayoutSkeleton } from "@/skeleton/user/settings/SettingsLayoutSkeleton";

export default function OrganizationSettingsLayout({
  children,
}: {
  children: ReactNode;
}) {
  const workspace = useUserBranchWorkspace();
  const currentPath = pathname();

  const baseHref = workspace
    ? `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/settings`
    : "";
  const isOwner = workspace?.org.isOwner ?? false;
  const isExactSettingsRoot = baseHref
    ? currentPath.is(baseHref, { exact: true })
    : true;

  useEffect(() => {
    if (workspace && !isOwner && !isExactSettingsRoot && baseHref) {
      navigate(baseHref);
    }
  }, [workspace, isOwner, isExactSettingsRoot, baseHref]);

  if (!workspace) {
    return <SettingsLayoutSkeleton segments={currentPath.segments} />;
  }

  const { org, branch } = workspace;

  const rawNavGroups: Array<{
    label: string;
    items: Array<SectionSidebarItem & { ownerOnly: boolean }>;
  }> = [
    {
      label: "General",
      items: [
        {
          label: "General",
          title: "General Settings",
          description: "Organization profile & workspace info",
          href: baseHref,
          icon: Building2,
          exact: true,
          ownerOnly: false,
        },
        {
          label: "Branches",
          title: "Branches",
          description: "Manage locations & store branches",
          href: `${baseHref}/branches`,
          icon: GitBranch,
          exact: false,
          ownerOnly: true,
        },
        {
          label: "Office Hours",
          title: "Office Hours",
          description: "Weekly open/close hours & auto check-out",
          href: `${baseHref}/office-hours`,
          icon: Clock,
          exact: false,
          ownerOnly: true,
        },
        {
          label: "Team",
          title: "Team & Access",
          description: "Members, invitations & permissions",
          href: `${baseHref}/team`,
          icon: Users,
          exact: false,
          ownerOnly: true,
        },
        {
          label: "Notifications",
          title: "Notifications",
          description: "In-app alerts, browser push & team preferences",
          href: `${baseHref}/notifications`,
          icon: Bell,
          exact: false,
          ownerOnly: false,
        },
        {
          label: "Dock",
          title: "Dock Settings",
          description: "Customize dock apps, order & appearance",
          href: `${baseHref}/dock`,
          icon: PanelLeft,
          exact: false,
          ownerOnly: false,
        },
      ],
    },
    {
      label: "Integrations",
      items: [
        {
          label: "Solutions",
          title: "Solutions",
          description: "Install or remove bundled business solutions",
          href: `${baseHref}/solutions`,
          icon: Layers,
          exact: false,
          ownerOnly: true,
        },
        {
          label: "Apps",
          title: "Installed Apps",
          description: "Enable or configure branch apps",
          href: `${baseHref}/apps`,
          icon: LayoutGrid,
          exact: false,
          ownerOnly: true,
        },
        {
          label: "Integrations",
          title: "Integrations",
          description: "Connected third-party services",
          href: integrationsCatalogHref(org.oid, branch.bid),
          icon: Plug,
          exact: false,
          ownerOnly: true,
        },
      ],
    },
    {
      label: "AI & Automation",
      items: [
        {
          label: "AI Assistant",
          title: "AI Assistant",
          description: "Automation & assistant settings",
          href: `${baseHref}/ai-assistant`,
          icon: Bot,
          exact: false,
          ownerOnly: true,
        },
      ],
    },
  ];

  const navGroups = rawNavGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.ownerOnly || org.isOwner),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <SectionSidebarLayout
      navGroups={navGroups}
      showSidebar={org.isOwner}
      drawerTitle="Settings"
      drawerDescription="Organization & branch settings"
      defaultTitle="Settings"
      scrollContainerClassName="p-4 md:p-8"
      contentClassName={cn(
        "mx-auto flex w-full flex-col gap-6",
        org.isOwner ? "max-w-6xl" : "max-w-4xl",
      )}
    >
      {children}
    </SectionSidebarLayout>
  );
}
