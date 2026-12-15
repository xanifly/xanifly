import {
  Suspense,
  lazy,
  useEffect,
  useState,
  type ReactNode,
} from "react";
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
import { Auth } from "@/auth/session";
import {
  UserBranchWorkspaceContext,
  type BranchWorkspaceData,
  type WorkspaceBranch,
  type WorkspaceWallet,
} from "@/hooks";
import { getRequiredAppIdsForBusinessType } from "@/config/businessApps";
import { setActiveWorkspacePermissions } from "@/lib/permissions";
import { extractOwnerId, orgBranchHref } from "@/lib/utils";
import { BranchSwitcher } from "@/partials/user/layout/BranchSwitcher";
import {
  BranchModel,
  OrganizationAppModel,
  OrganizationModel,
  UserOrganizationModel,
  WalletModel,
} from "../../xansql/main";

const BranchDock = lazy(() => import("@/partials/user/layout/BranchDock"));

if (typeof window !== "undefined") {
  // Preload encrypted bridge transport in parallel with React hydration on hard reload.
  void import("httpseal/client").catch(() => {});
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
  const orgOid = segments[0] ?? null;
  const branchBid = segments[1] ?? null;
  const isReservedRoot =
    orgOid === "create-org" || orgOid === "account" || orgOid === "api";
  const inBranch = Boolean(!isReservedRoot && orgOid && branchBid);

  const [createBranchOpen, setCreateBranchOpen] = useState(false);

  const {
    data: branchWorkspace,
    isLoading: workspaceLoading,
    reload: reloadWorkspace,
  } = useSync(async (): Promise<BranchWorkspaceData | null> => {
    if (!inBranch || !orgOid || !branchBid) return null;

    const orgRow = await OrganizationModel.findOne({
      where: { oid: orgOid, status: "active" },
    });
    if (!orgRow) return null;

    const [membership, branchRows, orgApps, walletRow] = await Promise.all([
      UserOrganizationModel.findOne({
        where: { user: user.id, organization: orgRow.id, status: "active" },
        select: {
          id: true,
          permissions: true,
          branch: { id: true, name: true, bid: true },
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
      bid: String(b.bid),
      isMain: Boolean(b.isMain),
      address: b.address ?? null,
      phone: b.phone ?? null,
      timezone: b.timezone ?? orgRow.timezone ?? "UTC",
    }));
    if (!branches.length) return null;

    const cleanBid = branchBid.trim();
    const matchedBranch = branches.find((b) => b.bid === cleanBid);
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
    const permissions = isOwner
      ? ["*"]
      : ((membership as any).permissions ?? []);
    const installedApps = Array.from(
      new Set([
        ...getRequiredAppIdsForBusinessType(orgRow.businessType),
        ...(orgApps as any[]).map((a) => String(a.app)),
      ]),
    );

    if (typeof window !== "undefined") {
      setActiveWorkspacePermissions({
        organizationId: orgRow.id,
        permissions,
        isOwner,
        installedApps,
      });
    }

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
        oid: orgRow.oid,
        businessType: orgRow.businessType,
        logo: typeof orgRow.logo === "string" ? orgRow.logo : null,
        brandColor: orgRow.brandColor || "#2563eb",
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
        branchBid: branch.bid,
        branchCount: branches.length,
        permissions,
        installedApps,
      },
      branch,
      branches,
      wallet,
    };
  }, [user.id, inBranch, orgOid, branchBid]);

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
    inBranch && orgOid && branchBid ? orgBranchHref(orgOid, branchBid) : "/";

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
                  orgOid={branchWorkspace.org.oid}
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
            <Suspense
              fallback={
                <aside className="hidden md:flex h-full w-[50px] shrink-0 border-r bg-card" />
              }
            >
              <BranchDock
                userId={user.id}
                branchWorkspace={branchWorkspace}
                branchBaseHref={branchBaseHref}
                isDashboardActive={isDashboardActive}
                isSettingsActive={isSettingsActive}
                settingsLabel={settingsLabel}
              />
            </Suspense>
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
                orgBranchHref(branchWorkspace.org.oid, created.branchBid),
              );
            }}
          />
        )}
      </div>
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
