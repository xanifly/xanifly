import type { ReactNode } from "react";
import {
  Activity,
  Bot,
  Building2,
  GitBranch,
  LayoutGrid,
  Plug,
  Radio,
  Users,
} from "lucide-react";
import { cn } from "cn";
import { navigate, pathname } from "xanix";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { useUserBranchWorkspace } from "@/hooks";
import { orgBranchHref } from "@/lib/utils";

export default function OrganizationSettingsLayout({
  children,
}: {
  children: ReactNode;
}) {
  const workspace = useUserBranchWorkspace();
  const currentPath = pathname();

  if (!workspace) {
    return (
      <div className="flex min-h-0 w-full flex-1 flex-col md:flex-row">
        <aside className="hidden w-60 shrink-0 border-r bg-card md:flex md:h-full md:flex-col">
          <ScrollArea className="min-h-0 flex-1">
            <div className="flex flex-col gap-4 p-4">
              <div className="flex flex-col gap-1.5">
                <Skeleton className="h-5 w-36" />
                <Skeleton className="h-3.5 w-28" />
              </div>
              <Separator />
              <div className="flex flex-col gap-2">
                {[0, 1, 2, 3, 4, 5].map((idx) => (
                  <Skeleton key={idx} className="h-8 w-full rounded-md" />
                ))}
              </div>
            </div>
          </ScrollArea>
        </aside>
        <ScrollArea className="min-h-0 min-w-0 flex-1">
          <div className="px-4 py-6 md:px-8">
            <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
              <Skeleton className="h-7 w-48" />
              <Skeleton className="h-44 w-full rounded-lg" />
            </div>
          </div>
        </ScrollArea>
      </div>
    );
  }

  const { org, branch } = workspace;
  const baseHref = `${orgBranchHref(org.oid, branch.bid)}/settings`;

  const navGroups = [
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
      label: "Extensions",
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
          href: `${baseHref}/channels`,
          icon: Radio,
          exact: false,
          ownerOnly: true,
        },
        {
          label: "Integrations",
          href: `${baseHref}/integrations`,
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
  ]
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.ownerOnly || org.isOwner),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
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
                    const active = currentPath.is(item.href, {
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

      <ScrollArea className="min-h-0 min-w-0 flex-1">
        <div className="p-4 md:p-8">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
            {children}
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
