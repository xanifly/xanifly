import { useMemo, useState } from "react";
import {
  ChevronRight,
  LayoutDashboard,
  LayoutGrid,
  Settings,
} from "lucide-react";
import { navigate, pathname } from "xanix";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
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
  const [appsDrawerOpen, setAppsDrawerOpen] = useState(false);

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

  const pinnedMobileApps = useMemo(() => visibleApps.slice(0, 2), [visibleApps]);
  const isAnyAppActive = useMemo(
    () =>
      visibleApps.some((app) =>
        currentPath.is(`${branchBaseHref}/${app.id}`, { exact: false }),
      ),
    [visibleApps, currentPath, branchBaseHref],
  );
  const isUnpinnedAppActive = useMemo(() => {
    const pinnedIds = new Set(pinnedMobileApps.map((a) => a.id));
    return visibleApps.some(
      (app) =>
        !pinnedIds.has(app.id) &&
        currentPath.is(`${branchBaseHref}/${app.id}`, { exact: false }),
    );
  }, [visibleApps, pinnedMobileApps, currentPath, branchBaseHref]);

  const handleMobileNavigate = (href: string) => {
    setAppsDrawerOpen(false);
    navigate(href);
  };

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
      <nav className="md:hidden fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t bg-card px-2 shadow-sm">
        <Button
          type="button"
          variant="ghost"
          size="icon-lg"
          onClick={() => navigate(branchBaseHref)}
          className={dockButtonClass(
            isDashboardActive,
            "size-11 shrink-0 rounded-xl",
          )}
          aria-label="Dashboard"
        >
          <LayoutDashboard className="size-5" />
        </Button>

        {pinnedMobileApps.map((app) => {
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
              <Icon className="size-5" />
            </Button>
          );
        })}

        <Button
          type="button"
          variant="ghost"
          size="icon-lg"
          onClick={() => setAppsDrawerOpen(true)}
          className={dockButtonClass(
            appsDrawerOpen || (isAnyAppActive && isUnpinnedAppActive),
            "size-11 shrink-0 rounded-xl",
          )}
          aria-label="All Apps"
        >
          <LayoutGrid className="size-5" />
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon-lg"
          onClick={() => navigate(`${branchBaseHref}/settings`)}
          className={dockButtonClass(
            isSettingsActive,
            "size-11 shrink-0 rounded-xl",
          )}
          aria-label="Settings"
        >
          <Settings className="size-5" />
        </Button>

        <UserOrgSwitcher
          userId={userId}
          activeOrg={branchWorkspace.org}
          side="top"
          onCreateOrg={() => navigate("/create-org")}
          triggerClassName="size-9"
          avatarClassName="size-9"
        />
      </nav>

      {/* Mobile Left Apps Drawer */}
      <Sheet open={appsDrawerOpen} onOpenChange={setAppsDrawerOpen}>
        <SheetContent
          side="left"
          className="md:hidden flex w-72 max-w-[82vw] flex-col gap-0 p-0"
        >
          <SheetHeader className="border-b px-4 py-4 pr-12 text-left">
            <SheetTitle className="truncate text-base">
              {branchWorkspace.org.name}
            </SheetTitle>
            <SheetDescription className="truncate text-xs">
              {branchWorkspace.branch.name} · All Apps
            </SheetDescription>
          </SheetHeader>

          <ScrollArea className="min-h-0 flex-1">
            <div className="flex flex-col gap-1 p-3">
              <button
                type="button"
                onClick={() => handleMobileNavigate(branchBaseHref)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors",
                  isDashboardActive
                    ? "bg-primary/10 text-primary"
                    : "text-foreground hover:bg-muted",
                )}
              >
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-lg",
                    isDashboardActive
                      ? "bg-primary/15 text-primary"
                      : "bg-muted text-foreground/75",
                  )}
                >
                  <LayoutDashboard className="size-4" />
                </span>
                <span className="flex-1 truncate">Dashboard</span>
                <ChevronRight className="size-4 text-muted-foreground/50" />
              </button>

              {visibleApps.length > 0 && (
                <>
                  <div className="mt-3 mb-1 px-3 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    Apps
                  </div>
                  {visibleApps.map((app) => {
                    const Icon = app.icon;
                    const appHref = `${branchBaseHref}/${app.id}`;
                    const active = currentPath.is(appHref, { exact: false });
                    return (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() => handleMobileNavigate(appHref)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors",
                          active
                            ? "bg-primary/10 text-primary"
                            : "text-foreground hover:bg-muted",
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-8 shrink-0 items-center justify-center rounded-lg",
                            active
                              ? "bg-primary/15 text-primary"
                              : "bg-muted text-foreground/75",
                          )}
                        >
                          <Icon className="size-4" />
                        </span>
                        <span className="flex-1 truncate">{app.name}</span>
                        <ChevronRight className="size-4 text-muted-foreground/50" />
                      </button>
                    );
                  })}
                </>
              )}
            </div>
          </ScrollArea>

          <div className="border-t p-3">
            <button
              type="button"
              onClick={() => handleMobileNavigate(`${branchBaseHref}/settings`)}
              className={cn(
                "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors",
                isSettingsActive
                  ? "bg-primary/10 text-primary"
                  : "text-foreground hover:bg-muted",
              )}
            >
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-lg",
                  isSettingsActive
                    ? "bg-primary/15 text-primary"
                    : "bg-muted text-foreground/75",
                )}
              >
                <Settings className="size-4" />
              </span>
              <span className="flex-1 truncate">{settingsLabel}</span>
              <ChevronRight className="size-4 text-muted-foreground/50" />
            </button>
          </div>
        </SheetContent>
      </Sheet>
    </TooltipProvider>
  );
}
