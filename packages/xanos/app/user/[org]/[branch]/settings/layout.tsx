import { useEffect, type ReactNode } from "react";
import {
  Activity,
  Bot,
  Building2,
  CreditCard,
  GitBranch,
  LayoutGrid,
  Radio,
  Truck,
  Users,
} from "lucide-react";
import { cn } from "cn";
import { navigate, pathname, searchParams } from "xanix";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useUserBranchWorkspace } from "@/hooks";
import {
  findIntegration,
  integrationsCatalogHref,
  normalizeIntegrationType,
} from "@/lib/integrationRegistry";
import { orgBranchHref } from "@/lib/utils";
import { SettingsLayoutSkeleton } from "@/skeleton/user/settings/SettingsLayoutSkeleton";
import type { IntegrationCategory } from "@/types/integration";

export default function OrganizationSettingsLayout({
  children,
}: {
  children: ReactNode;
}) {
  const workspace = useUserBranchWorkspace();
  const currentPath = pathname();
  const queryParams = searchParams();

  const baseHref = workspace
    ? `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/settings`
    : "";
  const isOwner = workspace?.org.isOwner ?? false;
  const isExactSettingsRoot = baseHref
    ? currentPath.is(baseHref, { exact: true })
    : true;
  const isIntegrationsRoot =
    currentPath.segments[2] === "settings" &&
    currentPath.segments[3] === "integrations" &&
    !currentPath.segments[4];
  const activeIntegrationType = isIntegrationsRoot
    ? (normalizeIntegrationType(queryParams.get("type")) ?? "channel")
    : null;
  const activeIntegration =
    currentPath.segments[2] === "settings" &&
    currentPath.segments[3] === "integrations" &&
    currentPath.segments[4]
      ? findIntegration(currentPath.segments[4])
      : undefined;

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
    items: Array<{
      label: string;
      href: string;
      icon: typeof Building2;
      exact: boolean;
      ownerOnly: boolean;
      integrationCategory?: IntegrationCategory;
    }>;
  }> = [
    {
      label: "General",
      items: [
        {
          label: "General",
          href: baseHref,
          icon: Building2,
          exact: true,
          ownerOnly: false,
        },
        {
          label: "Branches",
          href: `${baseHref}/branches`,
          icon: GitBranch,
          exact: false,
          ownerOnly: true,
        },
        {
          label: "Team",
          href: `${baseHref}/team`,
          icon: Users,
          exact: false,
          ownerOnly: true,
        },
      ],
    },
    {
      label: "Integrations",
      items: [
        {
          label: "Apps",
          href: `${baseHref}/apps`,
          icon: LayoutGrid,
          exact: false,
          ownerOnly: true,
        },
        {
          label: "Channels",
          href: integrationsCatalogHref(org.oid, branch.bid, "channel"),
          icon: Radio,
          exact: false,
          ownerOnly: true,
          integrationCategory: "channel",
        },
        {
          label: "Payment Gateways",
          href: integrationsCatalogHref(
            org.oid,
            branch.bid,
            "payment-gateway",
          ),
          icon: CreditCard,
          exact: false,
          ownerOnly: true,
          integrationCategory: "payment-gateway",
        },
        {
          label: "Couriers",
          href: integrationsCatalogHref(org.oid, branch.bid, "courier"),
          icon: Truck,
          exact: false,
          ownerOnly: true,
          integrationCategory: "courier",
        },
      ],
    },
    {
      label: "AI & Automation",
      items: [
        {
          label: "AI Assistant",
          href: `${baseHref}/ai-assistant`,
          icon: Bot,
          exact: false,
          ownerOnly: true,
        },
      ],
    },
    {
      label: "Logs",
      items: [
        {
          label: "Activity",
          href: `${baseHref}/activity`,
          icon: Activity,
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
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      {org.isOwner && (
        <aside className="w-full shrink-0 border-b bg-card md:h-full md:w-60 md:border-r md:border-b-0">
          <ScrollArea className="w-full md:h-full">
            <div className="flex flex-col gap-4 px-3 py-3 md:py-4">
              {navGroups.map((group) => (
                <div key={group.label} className="flex flex-col gap-1">
                  <div className="hidden px-2.5 pb-1 text-xs font-medium text-muted-foreground/75 md:block">
                    {group.label}
                  </div>
                  <nav className="flex flex-row gap-1 overflow-x-auto no-scrollbar md:flex-col md:overflow-visible">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = item.integrationCategory
                        ? activeIntegrationType === item.integrationCategory ||
                          activeIntegration?.category ===
                            item.integrationCategory
                        : currentPath.is(item.href, {
                            exact: item.exact,
                          });
                      return (
                        <Button
                          key={item.href}
                          type="button"
                          variant={active ? "secondary" : "ghost"}
                          size="sm"
                          onClick={() => navigate(item.href)}
                          className={cn(
                            "shrink-0 justify-start md:w-full",
                            active
                              ? "font-medium text-foreground"
                              : "text-muted-foreground hover:text-foreground",
                          )}
                        >
                          <Icon
                            data-icon="inline-start"
                            className={cn(
                              active
                                ? "text-foreground"
                                : "text-muted-foreground/80",
                            )}
                          />
                          {item.label}
                        </Button>
                      );
                    })}
                  </nav>
                </div>
              ))}
            </div>
          </ScrollArea>
        </aside>
      )}

      <ScrollArea className="min-h-0 min-w-0 flex-1">
        <div className="p-4 md:p-8">
          <div
            className={cn(
              "mx-auto flex w-full flex-col gap-6",
              org.isOwner ? "max-w-6xl" : "max-w-4xl",
            )}
          >
            {children}
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
