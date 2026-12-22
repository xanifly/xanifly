import { useMemo, useState } from "react";
import {
  AlertCircleIcon,
  ArrowLeft,
  ArrowUpRight,
  Check,
  Clock,
  Layers,
  Loader2,
  Lock,
  Trash2,
} from "lucide-react";
import { navigate, pathname } from "xanix";
import { useSync } from "xansync";
import { Confirm } from "xanos";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { Auth } from "@/auth/session";
import {
  computeSolutionUninstallPlan,
  getSolutionDefinition,
  getSolutionsByApp,
} from "@/config/solutions";
import { useUserBranchWorkspace } from "@/hooks";
import { getAppCategoryLabel, getRegisteredApps } from "@/lib/appRegistry";
import { orgBranchHref } from "@/lib/utils";
import { OrganizationAppModel, OrganizationSolutionModel } from "xanos/db";

export default function SolutionDetailPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const currentPath = pathname();
  const solutionKey = decodeURIComponent(
    currentPath.segments[currentPath.segments.length - 1] ?? "",
  );
  const sol = getSolutionDefinition(solutionKey);
  const registeredApps = useMemo(() => getRegisteredApps("organization"), []);
  const appMap = useMemo(
    () => new Map(registeredApps.map((a) => [a.id, a])),
    [registeredApps],
  );

  const [tab, setTab] = useState<"overview" | "apps">("overview");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const orgId = workspace?.org.id ?? 0;

  const solState = useSync(async () => {
    if (!orgId) return [] as any[];
    return OrganizationSolutionModel.find({
      where: { organization: orgId },
    });
  }, [orgId]);

  const installedRows = solState.data ?? [];
  const installedKeys = useMemo(
    () =>
      Array.from(
        new Set(installedRows.map((r: any) => String(r.solution))),
      ),
    [installedRows],
  );
  const isInstalled = sol ? installedKeys.includes(sol.key) : false;
  const isPrimary = Boolean(
    sol &&
      (installedRows.some(
        (r: any) => String(r.solution) === sol.key && r.isPrimary,
      ) ||
        workspace?.org.businessType === sol.key),
  );
  const isLastInstalled = isInstalled && installedKeys.length <= 1;
  const isLocked = isPrimary || isLastInstalled;

  const solutionsByApp = useMemo(
    () => getSolutionsByApp(installedKeys),
    [installedKeys],
  );

  if (!workspace) return null;
  const { org, branch, setWorkspace } = workspace;
  const branchBaseHref = orgBranchHref(org.oid, branch.bid);
  const solutionsHref = `${branchBaseHref}/settings/solutions`;
  const appsHref = `${branchBaseHref}/settings/apps`;

  if (!org.isOwner) {
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertDescription>
          Only the organization owner can manage solutions.
        </AlertDescription>
      </Alert>
    );
  }

  if (!sol) {
    return (
      <Empty className="border bg-card py-12">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Layers />
          </EmptyMedia>
          <EmptyTitle>Solution not found</EmptyTitle>
          <EmptyDescription>
            The requested solution could not be found.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(solutionsHref)}
          >
            <ArrowLeft data-icon="inline-start" />
            Back to Solutions
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  const Icon = sol.icon;
  const uninstallPlan = computeSolutionUninstallPlan(sol.key, installedKeys);

  const handleInstall = () => {
    const newApps = sol.apps.filter((id) => !org.installedApps.includes(id));
    const description =
      newApps.length > 0
        ? `This will install ${sol.label} and enable: ${newApps.join(", ")}.`
        : `This will install ${sol.label}. All bundled apps are already installed.`;

    void Confirm.open({
      title: `Install ${sol.label}?`,
      description,
      confirmText: "Install Solution",
      onConfirm: async () => {
        setBusy(true);
        setError(null);
        try {
          const existingSol = installedRows.find(
            (r: any) => String(r.solution) === sol.key,
          );
          if (!existingSol) {
            await OrganizationSolutionModel.create({
              data: {
                organization: org.id,
                solution: sol.key,
                isPrimary: false,
                installedBy: user.id,
              },
            });
          }

          const existingAppRows = await OrganizationAppModel.find({
            where: { organization: org.id },
          });
          const existingAppSet = new Set(
            existingAppRows.map((r: any) => String(r.app)),
          );

          for (const appId of sol.apps) {
            if (!existingAppSet.has(appId)) {
              await OrganizationAppModel.create({
                data: {
                  organization: org.id,
                  app: appId,
                  installedBy: user.id,
                },
              });
            }
          }

          const nextInstalledApps = Array.from(
            new Set([...org.installedApps, ...sol.apps]),
          );
          setWorkspace((prev) =>
            prev
              ? { ...prev, org: { ...prev.org, installedApps: nextInstalledApps } }
              : prev,
          );
          await solState.reload();
          toast.add({ title: `${sol.label} installed.`, type: "success" });
        } catch (err) {
          setError(
            err instanceof Error
              ? err.message
              : `Failed to install ${sol.label}`,
          );
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const handleUninstall = () => {
    if (isLocked) return;
    const removeText =
      uninstallPlan.removeApps.length > 0
        ? `Will uninstall: ${uninstallPlan.removeApps.join(", ")}.`
        : "No apps will be removed because all are shared with other installed solutions.";
    const keepText =
      uninstallPlan.keepApps.length > 0
        ? ` Shared apps kept: ${uninstallPlan.keepApps.join(", ")}.`
        : "";

    void Confirm.danger({
      title: `Uninstall ${sol.label}?`,
      description: `${removeText}${keepText}`,
      confirmText: "Uninstall Solution",
      onConfirm: async () => {
        setBusy(true);
        setError(null);
        try {
          const rowsToDelete = installedRows.filter(
            (r: any) => String(r.solution) === sol.key,
          );
          for (const row of rowsToDelete) {
            await OrganizationSolutionModel.delete({
              where: { id: Number(row.id) },
            });
          }

          if (uninstallPlan.removeApps.length > 0) {
            const appRows = await OrganizationAppModel.find({
              where: { organization: org.id },
            });
            const removeSet = new Set(uninstallPlan.removeApps);
            for (const row of appRows) {
              if (removeSet.has(String(row.app))) {
                await OrganizationAppModel.delete({
                  where: { id: Number(row.id) },
                });
              }
            }
          }

          const removeSet = new Set(uninstallPlan.removeApps);
          const nextApps = org.installedApps.filter((id) => !removeSet.has(id));
          setWorkspace((prev) =>
            prev
              ? { ...prev, org: { ...prev.org, installedApps: nextApps } }
              : prev,
          );
          await solState.reload();
          toast.add({ title: `${sol.label} uninstalled.`, type: "success" });
        } catch (err) {
          setError(
            err instanceof Error
              ? err.message
              : `Failed to uninstall ${sol.label}`,
          );
        } finally {
          setBusy(false);
        }
      },
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => navigate(solutionsHref)}
        >
          <ArrowLeft data-icon="inline-start" />
          Back to Solutions
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Hero Overview Card */}
      <Card
        className="overflow-hidden shadow-none"
        style={{
          backgroundImage: `radial-gradient(80% 100% at 100% 0%, color-mix(in srgb, ${sol.color} 20%, transparent) 0%, transparent 65%)`,
        }}
      >
        <CardContent className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
          <div className="flex items-start gap-4">
            <div
              className="flex size-14 shrink-0 items-center justify-center rounded-2xl border bg-background/80"
              style={{ color: sol.color }}
            >
              <Icon className="size-7" />
            </div>
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-semibold tracking-tight">
                  {sol.label}
                </h2>
                {isInstalled && (
                  <Badge
                    variant="secondary"
                    className="gap-1 text-[11px] text-emerald-700 dark:text-emerald-400"
                  >
                    <Check className="size-3" />
                    Installed
                  </Badge>
                )}
              </div>
              <p className="max-w-xl text-sm text-muted-foreground">
                {sol.description}
              </p>
              <div className="pt-1 text-xs text-muted-foreground">
                {sol.apps.length} included app{sol.apps.length === 1 ? "" : "s"}
                {sol.plannedApps?.length
                  ? ` · ${sol.plannedApps.length} upcoming module${sol.plannedApps.length === 1 ? "" : "s"}`
                  : ""}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {isLocked ? (
              <Badge
                variant="secondary"
                className="h-9 gap-1.5 px-3 text-xs font-medium"
                title={
                  isPrimary
                    ? "Primary solution selected during organization creation"
                    : "At least one solution must remain installed"
                }
              >
                <Lock className="size-3.5" />
                {isPrimary ? "Primary Solution" : "Required Solution"}
              </Badge>
            ) : isInstalled ? (
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={handleUninstall}
              >
                {busy ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Trash2 className="size-4" />
                )}
                Uninstall Solution
              </Button>
            ) : (
              <Button
                type="button"
                disabled={busy}
                onClick={handleInstall}
              >
                {busy && <Loader2 className="mr-1.5 size-4 animate-spin" />}
                Install Solution
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Tabs: Overview (MD-style text) & Apps */}
      <Tabs
        value={tab}
        onValueChange={(v) => setTab((v as "overview" | "apps") || "overview")}
      >
        <TabsList variant="line">
          <TabsTrigger value="overview" className="px-3">
            Overview
          </TabsTrigger>
          <TabsTrigger value="apps" className="px-3">
            Apps ({sol.apps.length})
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === "overview" ? (
        <article className="max-w-3xl space-y-5 text-sm leading-relaxed text-muted-foreground">
          <div className="space-y-2">
            <h3 className="text-base font-semibold text-foreground">
              About {sol.label}
            </h3>
            <p>{sol.description}</p>
            {sol.idealFor && (
              <p>
                <strong className="font-medium text-foreground">
                  Best for:
                </strong>{" "}
                {sol.idealFor}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-foreground">
              What you get
            </h4>
            <ul className="list-disc space-y-1.5 pl-5">
              {(sol.highlights && sol.highlights.length > 0
                ? sol.highlights
                : sol.apps.map((appId) => {
                    const app = appMap.get(appId);
                    return app
                      ? `${app.name} — ${app.description}`
                      : appId;
                  })
              ).map((point, idx) => (
                <li key={idx}>{point}</li>
              ))}
            </ul>
          </div>

          {sol.plannedApps && sol.plannedApps.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-sm font-semibold text-foreground">
                Upcoming modules
              </h4>
              <p>
                Additional modules planned for this solution:{" "}
                <span className="text-foreground">
                  {sol.plannedApps.join(", ")}
                </span>
                .
              </p>
            </div>
          )}

          <p className="border-t pt-4 text-xs">
            Installing this solution automatically enables all{" "}
            <strong className="font-medium text-foreground">
              {sol.apps.length} included app{sol.apps.length === 1 ? "" : "s"}
            </strong>
            . If you uninstall it later, any app shared with another installed
            solution will be kept safely.
          </p>
        </article>
      ) : (
        <div className="flex flex-col gap-5">
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {sol.apps.map((appId) => {
              const app = appMap.get(appId);
              const AppIcon = app?.icon ?? Layers;
              const color = app?.color ?? "#64748b";
              const otherOwners = (solutionsByApp.get(appId) ?? []).filter(
                (o) => o.key !== sol.key,
              );
              const isAppInstalled = org.installedApps.includes(appId);

              return (
                <Card
                  key={appId}
                  size="sm"
                  onClick={() =>
                    app && navigate(`${appsHref}/${encodeURIComponent(app.id)}`)
                  }
                  className={`flex h-full flex-col justify-between shadow-none transition-colors ${
                    app ? "cursor-pointer hover:border-foreground/25" : ""
                  }`}
                >
                  <CardHeader className="flex flex-row items-start justify-between gap-3 pb-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-muted/40"
                        style={{ color }}
                      >
                        <AppIcon className="size-4.5" />
                      </span>
                      <div className="min-w-0">
                        <CardTitle className="truncate text-sm">
                          {app?.name ?? appId}
                        </CardTitle>
                        {app && (
                          <div className="text-[11px] text-muted-foreground">
                            {getAppCategoryLabel(app.category)}
                          </div>
                        )}
                      </div>
                    </div>
                    {app && (
                      <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" />
                    )}
                  </CardHeader>
                  <CardContent className="flex flex-col gap-2 pt-0">
                    <CardDescription className="line-clamp-2 text-xs">
                      {app?.description ??
                        "Included module for this business solution."}
                    </CardDescription>
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {isAppInstalled && (
                        <Badge
                          variant="secondary"
                          className="h-4 px-1.5 text-[10px]"
                        >
                          Installed
                        </Badge>
                      )}
                      {otherOwners.length > 0 && (
                        <Badge
                          variant="outline"
                          className="h-4 px-1.5 text-[10px]"
                          title={`Also used by: ${otherOwners.map((o) => o.label).join(", ")}`}
                        >
                          Shared ({otherOwners.length + 1})
                        </Badge>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {sol.plannedApps && sol.plannedApps.length > 0 && (
            <Card className="shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-1.5 text-sm font-semibold">
                  <Clock className="size-4 text-muted-foreground" />
                  Upcoming Modules
                </CardTitle>
                <CardDescription className="text-xs">
                  Additional specialized apps planned for {sol.label}.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {sol.plannedApps.map((mod) => (
                  <Badge
                    key={mod}
                    variant="outline"
                    className="px-2.5 py-1 text-xs"
                  >
                    {mod}
                  </Badge>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
