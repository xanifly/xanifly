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
import { CreateBranchDialog } from "@/partials/user/layout/CreateBranchDialog";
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
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Auth } from "@/auth/session";
import {
  UserBranchWorkspaceContext,
  type BranchWorkspaceData,
  type WorkspaceBranch,
  type WorkspaceWallet,
} from "@/hooks";
import { getRegisteredApps, resolveAppIcon } from "@/lib/appRegistry";
import { perm, setActiveWorkspacePermissions } from "@/lib/permissions";
import { extractOwnerId, orgBranchHref } from "@/lib/utils";
import { BranchSwitcher } from "@/partials/user/layout/BranchSwitcher";
import { UserOrgSwitcher } from "@/partials/user/layout/UserOrgSwitcher";
import {
  BranchModel,
  OrganizationAppModel,
  OrganizationModel,
  UserOrganizationModel,
  WalletModel,
} from "../../xansql/main";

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
  const isReservedRoot = orgSlug === "create-org" || orgSlug === "account";
  const inBranch = Boolean(!isReservedRoot && orgSlug && branchCode);

  const [createBranchOpen, setCreateBranchOpen] = useState(false);

  const {
    data: branchWorkspace,
    isLoading: workspaceLoading,
    reload: reloadWorkspace,
  } = useSync(async (): Promise<BranchWorkspaceData | null> => {
    if (!inBranch || !orgSlug || !branchCode) return null;

    const orgRow = await OrganizationModel.findOne({
      where: { slug: orgSlug, status: "active" },
      cache: true,
    });
    if (!orgRow) return null;

    const [membership, branchRows, orgApps, walletRow] = await Promise.all([
      UserOrganizationModel.findOne({
        where: { user: user.id, organization: orgRow.id, status: "active" },
        select: {
          id: true,
          permissions: true,
          branch: { id: true, name: true, code: true },
        },
        cache: true,
      }),
      BranchModel.find({
        where: { organization: orgRow.id, status: "active" },
        order: { isMain: "desc", id: "asc" },
        cache: true,
      }),
      OrganizationAppModel.find({
        where: { organization: orgRow.id },
        cache: true,
      }),
      WalletModel.findOne({
        where: { user: user.id },
        cache: true,
      }),
    ]);

    if (!membership) return null;

    const branches: WorkspaceBranch[] = (branchRows as any[]).map((b) => ({
      id: Number(b.id),
      name: String(b.name),
      code: String(b.code),
      isMain: Boolean(b.isMain),
      address: b.address ?? null,
      phone: b.phone ?? null,
      timezone: b.timezone ?? orgRow.timezone ?? "UTC",
    }));
    if (!branches.length) return null;

    const cleanCode = branchCode.trim().toLowerCase();
    const matchedBranch = branches.find(
      (b) => b.code.toLowerCase() === cleanCode,
    );
    const memberBranchId =
      typeof (membership as any).branch === "object" &&
      (membership as any).branch !== null
        ? Number((membership as any).branch.id)
        : Number((membership as any).branch ?? 0);

    const branch =
      matchedBranch ??
      branches.find((b) => b.id === memberBranchId) ??
      branches.find((b) => b.isMain) ??
      branches[0]!;

    const ownerId = extractOwnerId(orgRow.owner);
    const isOwner = ownerId === user.id;
    const wallet: WorkspaceWallet | null = walletRow
      ? {
          balance: Number(walletRow.balance ?? 0),
          currency: walletRow.currency ?? "USD",
          status: walletRow.status ?? "active",
          lowBalanceThreshold: Number(walletRow.lowBalanceThreshold ?? 2),
        }
      : null;

    return {
      org: {
        id: orgRow.id,
        name: orgRow.name,
        slug: orgRow.slug,
        businessType: orgRow.businessType,
        logo: typeof orgRow.logo === "string" ? orgRow.logo : null,
        email: orgRow.email ?? null,
        phone: orgRow.phone ?? null,
        address: orgRow.address ?? null,
        country: orgRow.country ?? null,
        currency: orgRow.currency ?? "USD",
        timezone: orgRow.timezone ?? "UTC",
        owner: ownerId,
        isOwner,
        branchId: branch.id,
        branchName: branch.name,
        branchCode: branch.code,
        branchCount: branches.length,
        permissions: isOwner ? ["*"] : ((membership as any).permissions ?? []),
        installedApps: (orgApps as any[]).map((a) => String(a.app)),
      },
      branch,
      branches,
      wallet,
    };
  }, [user.id, inBranch, orgSlug, branchCode]);

  const { data: standaloneWallet, isLoading: walletLoading } = useSync(
    async (): Promise<WorkspaceWallet | null> => {
      if (inBranch) return null;
      const walletRow = await WalletModel.findOne({
        where: { user: user.id },
        cache: true,
      });
      if (!walletRow) return null;
      return {
        balance: Number(walletRow.balance ?? 0),
        currency: walletRow.currency ?? "USD",
        status: walletRow.status ?? "active",
        lowBalanceThreshold: Number(walletRow.lowBalanceThreshold ?? 2),
      };
    },
    [user.id, inBranch],
  );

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
  const isAccountActive = currentPath.is("/account", { exact: false });
  const isCreateOrgActive = currentPath.is("/create-org", { exact: false });
  const hasFullBleedSubLayout =
    (isSettingsActive || isAccountActive || isCreateOrgActive) && !notFound;

  const settingsLabel = branchWorkspace?.org.isOwner
    ? "Organization Settings"
    : "Organization Info";

  const content = (
    <TooltipProvider delay={150}>
      <div className="flex h-dvh w-full flex-col overflow-hidden bg-background text-foreground">
        <header className="z-30 flex h-[50px] w-full shrink-0 items-center justify-between gap-3 border-b bg-card px-3 md:px-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/")}
              className="flex shrink-0 items-center rounded-md"
              aria-label="Xanifly"
            >
              <XaniflyLogo size="sm" showText />
            </button>

            {showDock && branchWorkspace ? (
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
            ) : (
              inBranch &&
              workspaceLoading && (
                <>
                  <Separator
                    orientation="vertical"
                    className="h-4 data-vertical:self-center"
                  />
                  <Skeleton className="h-6 w-28" />
                </>
              )
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {(inBranch ? workspaceLoading : walletLoading) && !wallet ? (
              <Skeleton className="hidden h-7 w-24 sm:inline-flex" />
            ) : (
              wallet && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => navigate("/account/wallet")}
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
              )
            )}

            <NotificationMenu userId={user.id} />
            <UserMenu
              user={user}
              onCreateOrg={() => navigate("/create-org")}
            />
          </div>
        </header>

        <div
          className={cn(
            "flex min-h-0 min-w-0 flex-1",
            showDock ? "pb-[50px] md:pb-0" : "",
          )}
        >
          {inBranch && workspaceLoading && !branchWorkspace && (
            <aside className="hidden md:flex h-full w-[50px] shrink-0 flex-col items-center justify-between border-r bg-card py-2.5">
              <div className="flex flex-col items-center gap-2">
                {[0, 1, 2, 3].map((idx) => (
                  <Skeleton key={idx} className="size-8 rounded-md" />
                ))}
              </div>
              <div className="flex flex-col items-center gap-2">
                <Skeleton className="size-8 rounded-md" />
                <Skeleton className="size-8 rounded-full" />
              </div>
            </aside>
          )}

          {showDock && branchWorkspace && (
            <>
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
                    onCreateOrg={() => navigate("/create-org")}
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
                    onCreateOrg={() => navigate("/create-org")}
                  />
                </div>
              </nav>
            </>
          )}

          <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            {hasFullBleedSubLayout ? (
              children
            ) : (
              <ScrollArea className="min-h-0 flex-1">
                <div className="p-4 md:p-6">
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
                </div>
              </ScrollArea>
            )}
          </main>
        </div>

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
          ? {
              ...branchWorkspace,
              isLoading: workspaceLoading,
              reloadWorkspace,
            }
          : null
      }
    >
      {content}
    </UserBranchWorkspaceContext.Provider>
  );
}
