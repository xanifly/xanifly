import { useMemo } from "react";
import { LayoutDashboard, Settings } from "lucide-react";
import { navigate, pathname } from "xanix";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { BranchWorkspaceData } from "@/hooks";
import { getRegisteredApps, sortOrgApps } from "@/lib/appRegistry";
import { createPermissionChecker } from "@/lib/permissions";
import { UserOrgSwitcher } from "@/partials/user/layout/UserOrgSwitcher";

function dockButtonClass(active: boolean, extra?: string) {
  return cn(
    "rounded-md bg-transparent! hover:bg-transparent! dark:hover:bg-transparent! transition-colors duration-150",
    active
      ? "text-blue-600 hover:text-blue-600 dark:text-blue-400 dark:hover:text-blue-400"
      : "text-foreground/55 hover:text-foreground",
    extra,
  );
}

export default function BranchDock({
  userId,
  branchWorkspace,
  branchBaseHref,
  isDashboardActive,
  isSettingsActive,
  settingsLabel,
}: {
  userId: number;
  branchWorkspace: BranchWorkspaceData;
  branchBaseHref: string;
  isDashboardActive: boolean;
  isSettingsActive: boolean;
  settingsLabel: string;
}) {
  const currentPath = pathname();

  const visibleApps = useMemo(() => {
    const { installedApps, permissions, isOwner, businessType } =
      branchWorkspace.org;
    const installedSet = new Set(installedApps);
    const checker = createPermissionChecker(permissions, {
      isOwner,
      installedApps,
    });
    return sortOrgApps(
      getRegisteredApps("organization").filter(
        (app) =>
          installedSet.has(app.id) &&
          checker.canApp(app.id),
      ),
      businessType,
    );
  }, [branchWorkspace]);

  return (
    <TooltipProvider delay={150}>
      {/* Desktop Left Dock (only shown inside /[org]/[branch]) */}
      <aside className="hidden md:flex h-full w-[50px] shrink-0 flex-col items-center justify-between border-r bg-card py-2">
        <ScrollArea className="min-h-0 flex-1 w-full">
          <nav className="flex flex-col items-center gap-1.5 px-1.5 py-0.5">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    onClick={() => navigate(branchBaseHref)}
                    className={dockButtonClass(isDashboardActive)}
                    aria-label="Dashboard"
                  />
                }
              >
                <LayoutDashboard className="size-5" />
              </TooltipTrigger>
              <TooltipContent side="right">Dashboard</TooltipContent>
            </Tooltip>

            {visibleApps.map((app) => {
              const Icon = app.icon;
              const appHref = `${branchBaseHref}/${app.id}`;
              const active = currentPath.is(appHref, { exact: false });
              return (
                <Tooltip key={app.id}>
                  <TooltipTrigger
                    render={
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-lg"
                        onClick={() => navigate(appHref)}
                        className={dockButtonClass(active)}
                        aria-label={app.name}
                      />
                    }
                  >
                    <Icon className="size-5" />
                  </TooltipTrigger>
                  <TooltipContent side="right">{app.name}</TooltipContent>
                </Tooltip>
              );
            })}
          </nav>
        </ScrollArea>

        <div className="flex flex-col items-center gap-1.5">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  onClick={() => navigate(`${branchBaseHref}/settings`)}
                  className={dockButtonClass(isSettingsActive)}
                  aria-label="Settings"
                />
              }
            >
              <Settings className="size-5" />
            </TooltipTrigger>
            <TooltipContent side="right">{settingsLabel}</TooltipContent>
          </Tooltip>

          <UserOrgSwitcher
            userId={userId}
            activeOrg={branchWorkspace.org}
            side="right"
            onCreateOrg={() => navigate("/create-org")}
          />
        </div>
      </aside>

      {/* Mobile Bottom Dock (only shown inside /[org]/[branch]) */}
      <nav className="md:hidden fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-between gap-1.5 border-t bg-card px-2.5 shadow-sm">
        <div className="flex flex-1 items-center gap-1.5 overflow-x-auto px-1 no-scrollbar">
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            onClick={() => navigate(branchBaseHref)}
            className={dockButtonClass(isDashboardActive, "size-11 shrink-0 rounded-xl")}
            aria-label="Dashboard"
          >
            <LayoutDashboard className="size-6" />
          </Button>

          {visibleApps.map((app) => {
            const Icon = app.icon;
            const appHref = `${branchBaseHref}/${app.id}`;
            const active = currentPath.is(appHref, { exact: false });
            return (
              <Button
                key={app.id}
                type="button"
                variant="ghost"
                size="icon-lg"
                onClick={() => navigate(appHref)}
                className={dockButtonClass(active, "size-11 shrink-0 rounded-xl")}
                aria-label={app.name}
              >
                <Icon className="size-6" />
              </Button>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            onClick={() => navigate(`${branchBaseHref}/settings`)}
            className={dockButtonClass(isSettingsActive, "size-11 shrink-0 rounded-xl")}
            aria-label="Settings"
          >
            <Settings className="size-6" />
          </Button>
          <UserOrgSwitcher
            userId={userId}
            activeOrg={branchWorkspace.org}
            side="top"
            onCreateOrg={() => navigate("/create-org")}
            triggerClassName="size-10"
            avatarClassName="size-10"
          />
        </div>
      </nav>
    </TooltipProvider>
  );
}
