import { useEffect, useMemo, useState, type ReactNode } from "react";
import { GearSix, SquaresFour } from "@phosphor-icons/react";
import { Wallet } from "lucide-react";
import { navigate, pathname } from "xanix";
import { useSync } from "xansync";
import { cn } from "cn";
import "@/styles/globals.css";
import { XaniflyLogo } from "@/components/brand/XaniflyLogo";
import { NotificationMenu } from "@/components/layout/NotificationMenu";
import { UserMenu } from "@/components/layout/UserMenu";
import { CreateBranchDialog } from "@/components/organization/CreateBranchDialog";
import { CreateOrganizationDialog } from "@/components/organization/CreateOrganizationDialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Auth } from "@/auth/session";
import { getRegisteredApps, resolveAppIcon } from "@/lib/appRegistry";
import { perm, setActiveWorkspacePermissions } from "@/lib/permissions";
import {
  UserBranchWorkspaceContext,
  loadBranchWorkspace,
  loadWalletBalance,
  orgBranchHref,
} from "@/lib/workspace";
import { BranchSwitcher } from "./BranchSwitcher";
import { UserOrgSwitcher } from "./UserOrgSwitcher";

function dockButtonClass(active: boolean, extra?: string) {
  return cn(
    "rounded-md bg-transparent! hover:bg-transparent! dark:hover:bg-transparent! transition-colors duration-150",
    active
      ? "text-blue-600 hover:text-blue-600 dark:text-blue-400 dark:hover:text-blue-400"
      : "text-foreground/55 hover:text-foreground",
    extra,
  );
}

export default function UserLayout({
  children,
  notFound,
}: {
  children: ReactNode;
  notFound?: boolean;
}) {
  const user = Auth.data()!;
  const currentPath = pathname();
  const segments = currentPath.segments;
  const orgSlug = segments[0] ?? null;
  const branchCode = segments[1] ?? null;
  const inBranch = Boolean(orgSlug && branchCode);

  const [createOrgOpen, setCreateOrgOpen] = useState(false);
  const [createBranchOpen, setCreateBranchOpen] = useState(false);

  const { data: branchWorkspace, reload: reloadWorkspace } = useSync(
    async () => {
      if (!inBranch || !orgSlug || !branchCode) return null;
      return await loadBranchWorkspace(user.id, orgSlug, branchCode);
    },
    [user.id, inBranch, orgSlug, branchCode],
  );

  const { data: standaloneWallet } = useSync(async () => {
    if (inBranch) return null;
    return await loadWalletBalance(user.id);
  }, [user.id, inBranch]);

  useEffect(() => {
    if (!inBranch || !branchWorkspace) {
      setActiveWorkspacePermissions(null);
      return;
    }
    setActiveWorkspacePermissions({
      organizationId: branchWorkspace.org.id,
      permissions: branchWorkspace.org.permissions,
      isOwner: branchWorkspace.org.isOwner,
      installedApps: branchWorkspace.org.installedApps,
    });
  }, [inBranch, branchWorkspace]);

  const branchBaseHref =
    inBranch && orgSlug && branchCode
      ? orgBranchHref(orgSlug, branchCode)
      : "/";
  const settingsHref = inBranch ? `${branchBaseHref}/settings` : null;

  const visibleApps = useMemo(() => {
    if (!branchWorkspace) return [];
    const installedSet = new Set(branchWorkspace.org.installedApps);
    return getRegisteredApps("organization").filter(
      (app) => installedSet.has(app.id) && perm.has(app.requiredPermission),
    );
  }, [branchWorkspace]);

  const wallet = branchWorkspace?.wallet ?? standaloneWallet;
  const showDock = inBranch && Boolean(branchWorkspace);
  const isDashboardActive = inBranch && currentPath.is(branchBaseHref);
  const isSettingsActive =
    inBranch && currentPath.is(`${branchBaseHref}/settings`, { exact: false });

  const settingsLabel = branchWorkspace?.org.isOwner
    ? "Organization Settings"
    : "Organization Info";

  const content = (
    <TooltipProvider delay={150}>
      <div className="flex min-h-screen w-full flex-col bg-background text-foreground">
        <header className="sticky top-0 z-30 flex h-[50px] w-full shrink-0 items-center justify-between gap-3 border-b bg-card px-3 md:px-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/")}
              className="flex shrink-0 items-center rounded-md"
              aria-label="Xanifly"
            >
              <XaniflyLogo size="sm" showText />
            </button>

            {showDock && branchWorkspace && (
              <>
                <Separator
                  orientation="vertical"
                  className="h-4 data-vertical:self-center"
                />
                <BranchSwitcher
                  userId={user.id}
                  orgId={branchWorkspace.org.id}
                  orgSlug={branchWorkspace.org.slug}
                  activeBranch={branchWorkspace.branch}
                  branches={branchWorkspace.branches}
                  isOwner={branchWorkspace.org.isOwner}
                  onCreateBranch={() => setCreateBranchOpen(true)}
                />
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {wallet && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  if (settingsHref) navigate(settingsHref);
                }}
                className={cn(
                  "hidden h-7 gap-1.5 px-2 text-xs sm:inline-flex",
                  wallet.status !== "active" &&
                    "border-destructive/40 text-destructive",
                )}
              >
                <Wallet className="size-3.5" />
                <span className="font-mono font-medium">
                  {wallet.currency} {wallet.balance.toFixed(2)}
                </span>
              </Button>
            )}

            <NotificationMenu userId={user.id} />
            <UserMenu
              user={user}
              settingsHref={settingsHref}
              onCreateOrg={() => setCreateOrgOpen(true)}
            />
          </div>
        </header>

        <div
          className={cn(
            "flex min-w-0 flex-1",
            showDock ? "pb-[50px] md:pb-0" : "",
          )}
        >
          {showDock && branchWorkspace && (
            <>
              {/* Desktop Left Dock (only shown inside /[org]/[branch]) */}
              <aside className="hidden md:flex sticky top-[50px] h-[calc(100vh-50px)] w-[50px] shrink-0 flex-col items-center justify-between border-r bg-card py-2">
                <ScrollArea className="max-h-[calc(100vh-140px)] w-full">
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
                        <SquaresFour weight="fill" className="size-5" />
                      </TooltipTrigger>
                      <TooltipContent side="right">Dashboard</TooltipContent>
                    </Tooltip>

                    {visibleApps.map((app) => {
                      const Icon = resolveAppIcon(app.icon);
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
                            <Icon weight="fill" className="size-5" />
                          </TooltipTrigger>
                          <TooltipContent side="right">
                            {app.name}
                          </TooltipContent>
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
                      <GearSix weight="fill" className="size-5" />
                    </TooltipTrigger>
                    <TooltipContent side="right">
                      {settingsLabel}
                    </TooltipContent>
                  </Tooltip>

                  <UserOrgSwitcher
                    userId={user.id}
                    activeOrg={branchWorkspace.org}
                    side="right"
                    onCreateOrg={() => setCreateOrgOpen(true)}
                  />
                </div>
              </aside>

              {/* Mobile Bottom Dock (only shown inside /[org]/[branch]) */}
              <nav className="md:hidden fixed inset-x-0 bottom-0 z-40 flex h-[50px] items-center justify-between gap-1 border-t bg-card px-2">
                <div className="flex flex-1 items-center gap-1 overflow-x-auto px-1 no-scrollbar">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    onClick={() => navigate(branchBaseHref)}
                    className={dockButtonClass(isDashboardActive, "shrink-0")}
                    aria-label="Dashboard"
                  >
                    <SquaresFour weight="fill" className="size-5" />
                  </Button>

                  {visibleApps.map((app) => {
                    const Icon = resolveAppIcon(app.icon);
                    const appHref = `${branchBaseHref}/${app.id}`;
                    const active = currentPath.is(appHref, { exact: false });
                    return (
                      <Button
                        key={app.id}
                        type="button"
                        variant="ghost"
                        size="icon-lg"
                        onClick={() => navigate(appHref)}
                        className={dockButtonClass(active, "shrink-0")}
                        aria-label={app.name}
                      >
                        <Icon weight="fill" className="size-5" />
                      </Button>
                    );
                  })}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    onClick={() => navigate(`${branchBaseHref}/settings`)}
                    className={dockButtonClass(isSettingsActive, "shrink-0")}
                    aria-label="Settings"
                  >
                    <GearSix weight="fill" className="size-5" />
                  </Button>
                  <UserOrgSwitcher
                    userId={user.id}
                    activeOrg={branchWorkspace.org}
                    side="top"
                    onCreateOrg={() => setCreateOrgOpen(true)}
                  />
                </div>
              </nav>
            </>
          )}

          <main
            className={cn(
              "min-w-0 flex-1",
              isSettingsActive && !notFound
                ? "flex flex-col"
                : "p-4 md:p-6",
            )}
          >
            {isSettingsActive && !notFound ? (
              children
            ) : (
              <div className="mx-auto flex w-full max-w-7xl flex-col gap-5">
                {notFound ? (
                  <Card className="mx-auto max-w-md text-center shadow-none">
                    <CardHeader>
                      <CardTitle className="text-lg">
                        404 — Page Not Found
                      </CardTitle>
                      <CardDescription>
                        The route you requested does not exist.
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Button type="button" onClick={() => navigate("/")}>
                        Return to Organizations
                      </Button>
                    </CardContent>
                  </Card>
                ) : (
                  children
                )}
              </div>
            )}
          </main>
        </div>

        <CreateOrganizationDialog
          userId={user.id}
          open={createOrgOpen}
          onOpenChange={setCreateOrgOpen}
          onCreated={(created) => {
            navigate(orgBranchHref(created.orgSlug, created.branchCode));
          }}
        />

        {branchWorkspace && branchWorkspace.org.isOwner && (
          <CreateBranchDialog
            userId={user.id}
            organizationId={branchWorkspace.org.id}
            organizationName={branchWorkspace.org.name}
            open={createBranchOpen}
            onOpenChange={setCreateBranchOpen}
            onCreated={async (created) => {
              await reloadWorkspace();
              navigate(
                orgBranchHref(branchWorkspace.org.slug, created.branchCode),
              );
            }}
          />
        )}
      </div>
    </TooltipProvider>
  );

  return (
    <UserBranchWorkspaceContext.Provider
      value={
        branchWorkspace
          ? { ...branchWorkspace, reloadWorkspace }
          : null
      }
    >
      {content}
    </UserBranchWorkspaceContext.Provider>
  );
}
