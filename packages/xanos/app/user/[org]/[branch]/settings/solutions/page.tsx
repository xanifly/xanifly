import { useMemo, useState } from "react";
import {
  AlertCircleIcon,
  Layers,
  Loader2,
  Lock,
  Search,
  Trash2,
} from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
import { Confirm } from "xanos";
import { SectionPageHeader } from "@/components/layout/SectionSidebarLayout";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { Auth } from "@/auth/session";
import {
  computeSolutionUninstallPlan,
  getSolutionsByApp,
  SOLUTIONS,
  type SolutionDefinition,
} from "@/config/solutions";
import { useUserBranchWorkspace } from "@/hooks";
import { orgBranchHref } from "@/lib/utils";
import { OrganizationAppModel, OrganizationSolutionModel } from "xanos/db";

type TabFilter = "all" | "installed";

export default function OrganizationSolutionsSettingsPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const [tab, setTab] = useState<TabFilter>("all");
  const [query, setQuery] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const solState = useSync(async () => {
    if (!orgId) return [] as any[];
    return OrganizationSolutionModel.find({
      where: { organization: orgId },
      order: { createdAt: "asc" },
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
  const installedSet = useMemo(() => new Set(installedKeys), [installedKeys]);
  const primarySet = useMemo(() => {
    const set = new Set<string>();
    for (const r of installedRows) {
      if (r.isPrimary) set.add(String(r.solution));
    }
    if (workspace?.org.businessType) {
      set.add(String(workspace.org.businessType));
    }
    return set;
  }, [installedRows, workspace?.org.businessType]);

  const solutionsByApp = useMemo(
    () => getSolutionsByApp(installedKeys),
    [installedKeys],
  );

  const filteredSolutions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SOLUTIONS.filter((sol) => {
      if (tab === "installed" && !installedSet.has(sol.key)) return false;
      if (!q) return true;
      return (
        sol.label.toLowerCase().includes(q) ||
        sol.description.toLowerCase().includes(q) ||
        sol.apps.some((a) => a.toLowerCase().includes(q)) ||
        sol.keywords.some((kw) => kw.toLowerCase().includes(q))
      );
    });
  }, [tab, query, installedSet]);

  if (!workspace) return null;
  const { org, branch, setWorkspace } = workspace;
  const solutionsBaseHref = `${orgBranchHref(org.oid, branch.bid)}/settings/solutions`;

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

  const handleInstall = (sol: SolutionDefinition) => {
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
        setBusyKey(sol.key);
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

          const addedApps: string[] = [];
          for (const appId of sol.apps) {
            if (!existingAppSet.has(appId)) {
              await OrganizationAppModel.create({
                data: {
                  organization: org.id,
                  app: appId,
                  installedBy: user.id,
                },
              });
              addedApps.push(appId);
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
          toast.add({
            title:
              addedApps.length > 0
                ? `${sol.label} installed (${addedApps.length} new app${addedApps.length === 1 ? "" : "s"}).`
                : `${sol.label} installed.`,
            type: "success",
          });
        } catch (err) {
          setError(
            err instanceof Error
              ? err.message
              : `Failed to install ${sol.label}`,
          );
        } finally {
          setBusyKey(null);
        }
      },
    });
  };

  const handleUninstall = (sol: SolutionDefinition) => {
    if (primarySet.has(sol.key)) return;
    if (installedKeys.length <= 1) {
      toast.add({
        title: "At least one solution must remain installed.",
        type: "error",
      });
      return;
    }
    const plan = computeSolutionUninstallPlan(sol.key, installedKeys);

    const removeText =
      plan.removeApps.length > 0
        ? `Will uninstall: ${plan.removeApps.join(", ")}.`
        : "No apps will be removed because all are shared with other installed solutions.";
    const keepText =
      plan.keepApps.length > 0
        ? ` Shared apps kept: ${plan.keepApps.join(", ")}.`
        : "";

    void Confirm.danger({
      title: `Uninstall ${sol.label}?`,
      description: `${removeText}${keepText}`,
      confirmText: "Uninstall Solution",
      onConfirm: async () => {
        setBusyKey(sol.key);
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

          if (plan.removeApps.length > 0) {
            const appRows = await OrganizationAppModel.find({
              where: { organization: org.id },
            });
            const removeSet = new Set(plan.removeApps);
            for (const row of appRows) {
              if (removeSet.has(String(row.app))) {
                await OrganizationAppModel.delete({
                  where: { id: Number(row.id) },
                });
              }
            }
          }

          const removeSet = new Set(plan.removeApps);
          const nextApps = org.installedApps.filter((id) => !removeSet.has(id));
          setWorkspace((prev) =>
            prev
              ? { ...prev, org: { ...prev.org, installedApps: nextApps } }
              : prev,
          );

          await solState.reload();
          toast.add({
            title: `${sol.label} uninstalled.`,
            type: "success",
          });
        } catch (err) {
          setError(
            err instanceof Error
              ? err.message
              : `Failed to uninstall ${sol.label}`,
          );
        } finally {
          setBusyKey(null);
        }
      },
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Solutions"
        headingAs="h2"
        description={
          <>
            Manage installed business suites for {org.name}. Shared apps are
            automatically kept when uninstalling a solution.
          </>
        }
        actions={
          <Badge variant="secondary">
            {installedKeys.length} / {SOLUTIONS.length} installed
          </Badge>
        }
      />

      {error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={tab}
          onValueChange={(v) => setTab((v as TabFilter) || "all")}
        >
          <TabsList variant="line" className="flex-wrap">
            <TabsTrigger value="all" className="px-3">
              All ({SOLUTIONS.length})
            </TabsTrigger>
            <TabsTrigger value="installed" className="px-3">
              Installed ({installedKeys.length})
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search solutions..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-8"
          />
        </div>
      </div>

      {filteredSolutions.length === 0 ? (
        <Empty className="border bg-card py-12">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Layers />
            </EmptyMedia>
            <EmptyTitle>No matching solutions</EmptyTitle>
            <EmptyDescription>
              Try switching tabs or clearing your search filter.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredSolutions.map((sol) => {
            const Icon = sol.icon;
            const isInstalled = installedSet.has(sol.key);
            const isPrimary = primarySet.has(sol.key);
            const isLastInstalled = isInstalled && installedKeys.length <= 1;
            const isLocked = isPrimary || isLastInstalled;
            const isBusy = busyKey === sol.key;
            const detailHref = `${solutionsBaseHref}/${encodeURIComponent(sol.key)}`;
            const sharedCount = isInstalled
              ? sol.apps.filter(
                  (app) => (solutionsByApp.get(app)?.length ?? 0) > 1,
                ).length
              : 0;

            return (
              <Card
                key={sol.key}
                size="sm"
                onClick={() => navigate(detailHref)}
                className="flex h-full cursor-pointer flex-col justify-between shadow-none transition-colors hover:border-foreground/25"
                style={{
                  backgroundImage: `radial-gradient(100% 85% at 100% 0%, color-mix(in srgb, ${sol.color} 18%, transparent) 0%, transparent 65%)`,
                }}
              >
                <CardHeader className="flex flex-row items-start justify-between gap-4">
                  <div className="flex min-w-0 flex-col gap-1">
                    <CardTitle className="text-base">{sol.label}</CardTitle>
                    <CardDescription className="line-clamp-3 text-xs leading-relaxed">
                      {sol.description}
                    </CardDescription>
                  </div>
                  <div
                    className="flex size-10 shrink-0 items-center justify-center"
                    style={{ color: sol.color }}
                  >
                    <Icon className="size-9" />
                  </div>
                </CardHeader>

                <CardFooter className="justify-between border-t">
                  <div className="flex items-center gap-1.5">
                    <Badge variant="outline" className="text-[11px] font-normal">
                      {sol.apps.length} app{sol.apps.length === 1 ? "" : "s"}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {isInstalled
                        ? sharedCount > 0
                          ? `Installed · ${sharedCount} shared`
                          : "Installed"
                        : "Available"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {isLocked ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled
                        className="h-7 gap-1 px-2.5 text-xs"
                        title={
                          isPrimary
                            ? "Primary solution selected during organization creation"
                            : "At least one solution must remain installed"
                        }
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Lock className="size-3" />
                        {isPrimary ? "Primary" : "Required"}
                      </Button>
                    ) : isInstalled ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={isBusy}
                        className="h-7 gap-1 px-2.5 text-xs"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleUninstall(sol);
                        }}
                      >
                        {isBusy ? (
                          <Loader2 className="size-3 animate-spin" />
                        ) : (
                          <Trash2 className="size-3" />
                        )}
                        Uninstall
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        className="h-7 px-2.5 text-xs"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleInstall(sol);
                        }}
                      >
                        {isBusy && (
                          <Loader2 className="mr-1 size-3 animate-spin" />
                        )}
                        Install
                      </Button>
                    )}
                  </div>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
