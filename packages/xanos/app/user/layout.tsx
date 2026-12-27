import { Suspense, lazy, useEffect, useState, type ReactNode } from "react";
import { Wallet } from "lucide-react";
import { cookies, navigate, pathname } from "xanix";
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
import { Toaster } from "@/components/ui/toast";
import { ConfirmHost } from "@/components/layout/ConfirmHost";
import { ContextMenuHost } from "@/components/layout/ContextMenuHost";
import { DrawerHost } from "@/components/layout/DrawerHost";
import { SocketHost } from "@/socket/SocketHost";
import { Auth } from "@/auth/session";
import {
  useWorkspace,
  type WorkspaceBranch,
  type WorkspaceWallet,
} from "@/hooks";
import { orgBranchHref } from "@/lib/utils";
import { BranchSwitcher } from "@/partials/user/layout/BranchSwitcher";
import BranchDock from "@/partials/user/layout/BranchDock";
import { WalletModel } from "xanos/db";

const AiOrbOverlay = lazy(() =>
  import("@/components/ai/AiOrbOverlay").then((m) => ({
    default: m.AiOrbOverlay,
  })),
);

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
    setWorkspace,
  } = useWorkspace();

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

  const branchBaseHref =
    inBranch && orgOid && branchBid ? orgBranchHref(orgOid, branchBid) : "/";

  const wallet = branchWorkspace?.wallet ?? standaloneWallet;
  const showDock = inBranch && Boolean(branchWorkspace);
  const isDashboardActive = inBranch && currentPath.is(branchBaseHref);
  const isSettingsActive =
    inBranch && currentPath.is(`${branchBaseHref}/settings`, { exact: false });
  const hasSidebarAppActive =
    inBranch &&
    [
      "settings",
      "products",
      "inventory",
      "customers",
      "suppliers",
      "pos",
      "orders",
      "shipments",
      "finance",
      "purchases",
      "invoices",
      "employees",
      "attendance",
      "staff-leaves",
      "payroll",
      "staff-expenses",
      "staff-performance",
      "staff-hiring",
      "staff-training",
      "promotions",
      "chat",
    ].some((slug) =>
      currentPath.is(`${branchBaseHref}/${slug}`, { exact: false }),
    );
  const isAccountActive = currentPath.is("/account", { exact: false });
  const isCreateOrgActive = currentPath.is("/create-org", { exact: false });
  const [aiOpen, setAiOpen] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(true);
  const [aiMode, setAiMode] = useState<"call" | "chat">("chat");
  const [aiVoice, setAiVoice] = useState<string>("Aoede");
  const [aiName, setAiName] = useState<string>("");
  const [aiLanguage, setAiLanguage] = useState<"auto" | "bn" | "en">("auto");
  const [aiTone, setAiTone] = useState<"professional" | "friendly" | "concise">(
    "professional",
  );

  useEffect(() => {
    if (IS_SSR || !branchWorkspace?.org?.id) return;
    const orgId = branchWorkspace.org.id;
    let cancelled = false;

    const applyCfg = (parsed: {
      enabled?: boolean;
      dockMode?: string;
      voice?: string;
      name?: string;
      language?: "auto" | "bn" | "en";
      tone?: "professional" | "friendly" | "concise";
    }) => {
      setAiEnabled(parsed.enabled !== false);
      setAiMode(parsed.dockMode === "call" ? "call" : "chat");
      setAiVoice(parsed.voice || "Aoede");
      setAiName(parsed.name || "");
      setAiLanguage(parsed.language || "auto");
      setAiTone(parsed.tone || "professional");
    };

    try {
      const raw = window.localStorage.getItem(`xanifly_org_ai_${orgId}`);
      if (raw) {
        applyCfg(JSON.parse(raw));
      } else {
        applyCfg({});
      }
    } catch {
      applyCfg({});
    }

    // Hydrate from DB so all devices & team members get the saved settings
    void fetch(`/api/ai/config?orgId=${encodeURIComponent(String(orgId))}`)
      .then((r) => r.json())
      .then((data: { ok?: boolean; config?: Record<string, any> }) => {
        if (!cancelled && data?.ok && data.config) {
          applyCfg(data.config);
          try {
            window.localStorage.setItem(
              `xanifly_org_ai_${orgId}`,
              JSON.stringify(data.config),
            );
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {});

    const onModeChange = (e: Event) => {
      const detail = (
        e as CustomEvent<{
          orgId?: number;
          enabled?: boolean;
          dockMode?: string;
          voice?: string;
          name?: string;
          language?: "auto" | "bn" | "en";
          tone?: "professional" | "friendly" | "concise";
        }>
      ).detail;
      if (detail?.orgId === orgId) {
        if (typeof detail.enabled === "boolean") {
          setAiEnabled(detail.enabled);
          if (!detail.enabled) setAiOpen(false);
        }
        setAiMode(detail.dockMode === "call" ? "call" : "chat");
        if (detail.voice) setAiVoice(detail.voice);
        if (typeof detail.name === "string") setAiName(detail.name);
        if (detail.language) setAiLanguage(detail.language);
        if (detail.tone) setAiTone(detail.tone);
      }
    };
    const onToggle = (e: Event) => {
      const detail = (e as CustomEvent<{ open?: boolean }>).detail;
      if (typeof detail?.open === "boolean") {
        setAiOpen(detail.open);
      } else {
        setAiOpen((prev) => !prev);
      }
    };
    window.addEventListener("xanifly:ai-mode-changed", onModeChange);
    window.addEventListener("xanifly:ai-toggle", onToggle);
    return () => {
      cancelled = true;
      window.removeEventListener("xanifly:ai-mode-changed", onModeChange);
      window.removeEventListener("xanifly:ai-toggle", onToggle);
    };
  }, [branchWorkspace?.org?.id]);

  const closeAi = () => {
    setAiOpen(false);
    if (!IS_SSR) {
      window.dispatchEvent(
        new CustomEvent("xanifly:ai-toggle", { detail: { open: false } }),
      );
    }
  };

  const hasFullBleedSubLayout =
    (isDashboardActive ||
      hasSidebarAppActive ||
      isAccountActive ||
      isCreateOrgActive) &&
    !notFound;

  const settingsLabel = branchWorkspace?.org.isOwner
    ? "Organization Settings"
    : "Organization Info";

  const content = (
      <div className="flex h-dvh w-full flex-col overflow-hidden bg-background text-foreground">
        <header className="z-30 flex h-14 w-full shrink-0 items-center justify-between gap-3 border-b bg-card px-3.5 md:h-[50px] md:px-4">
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
            showDock ? "pb-16 md:pb-0" : "",
          )}
        >
          {(() => {
            const isSidebarHint =
              branchWorkspace
                ? branchWorkspace.preferences?.dock?.[
                    String(branchWorkspace.org.id)
                  ]?.displayMode === "sidebar"
                : cookies().get("xanos_dock_mode") === "sidebar";

            const dockSkeleton = isSidebarHint ? (
              <aside className="hidden md:flex h-full w-56 shrink-0 flex-col justify-between border-r bg-card px-2.5 py-2.5">
                <div className="flex flex-col gap-1.5">
                  {[0, 1, 2, 3, 4, 5].map((idx) => (
                    <div
                      key={idx}
                      className="flex h-9 items-center gap-2.5 rounded-lg px-2.5"
                    >
                      <Skeleton className="size-5 shrink-0 rounded-md" />
                      <Skeleton className="h-3.5 w-24 rounded" />
                    </div>
                  ))}
                </div>
                <div className="flex flex-col gap-2 border-t pt-2.5">
                  <div className="flex h-9 items-center gap-2.5 px-2.5">
                    <Skeleton className="size-5 shrink-0 rounded-md" />
                    <Skeleton className="h-3.5 w-16 rounded" />
                  </div>
                  <div className="flex items-center gap-2.5 px-2">
                    <Skeleton className="size-8 shrink-0 rounded-full" />
                    <Skeleton className="h-3.5 w-28 rounded" />
                  </div>
                </div>
              </aside>
            ) : (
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
            );

            if (inBranch && workspaceLoading && !branchWorkspace) {
              return dockSkeleton;
            }

            if (showDock && branchWorkspace) {
              return (
                <BranchDock
                  userId={user.id}
                  branchWorkspace={branchWorkspace}
                  branchBaseHref={branchBaseHref}
                  isDashboardActive={isDashboardActive}
                  isSettingsActive={isSettingsActive}
                  settingsLabel={settingsLabel}
                />
              );
            }

            return null;
          })()}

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

          {showDock && branchWorkspace && aiEnabled && aiOpen && (
            <Suspense fallback={null}>
              <AiOrbOverlay
                open={aiOpen}
                mode={aiMode}
                assistantName={aiName || undefined}
                voiceName={aiVoice}
                language={aiLanguage}
                tone={aiTone}
                onSwitchMode={(next) => setAiMode(next)}
                onClose={closeAi}
                orgId={branchWorkspace.org.id}
                orgOid={branchWorkspace.org.oid}
                orgName={branchWorkspace.org.name}
                branchId={branchWorkspace.branch.id}
                branchBid={branchWorkspace.branch.bid}
                branchName={branchWorkspace.branch.name}
                currency={branchWorkspace.org.currency}
              />
            </Suspense>
          )}
        </div>

        {branchWorkspace && branchWorkspace.org.isOwner && (
          <CreateBranchDialog
            userId={user.id}
            organizationId={branchWorkspace.org.id}
            organizationName={branchWorkspace.org.name}
            open={createBranchOpen}
            onOpenChange={setCreateBranchOpen}
            onCreated={(created) => {
              setWorkspace((prev) => {
                if (!prev) return prev;
                const newBranch: WorkspaceBranch = {
                  id: created.branchId,
                  name: created.branchName,
                  bid: created.branchBid,
                  isMain: false,
                  address: created.address,
                  state: created.state,
                  phone: created.phone,
                  timezone: prev.org.timezone,
                };
                const nextBranches = [...prev.branches, newBranch];
                return {
                  ...prev,
                  branches: nextBranches,
                  org: { ...prev.org, branchCount: nextBranches.length },
                };
              });
              navigate(
                orgBranchHref(branchWorkspace.org.oid, created.branchBid),
              );
            }}
          />
        )}
      </div>
  );

  return (
    <Toaster>
      {content}
      <DrawerHost
        installedApps={branchWorkspace?.org.installedApps}
        permissions={branchWorkspace?.org.permissions}
        isOwner={branchWorkspace?.org.isOwner}
      />
      <ConfirmHost />
      <ContextMenuHost branchWorkspace={branchWorkspace} />
      <SocketHost />
    </Toaster>
  );
}
