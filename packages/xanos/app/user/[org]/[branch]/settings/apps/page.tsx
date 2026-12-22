import { useEffect, useMemo, useState } from "react";
import { AlertCircleIcon, LayoutGrid, Lock, Search } from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
import { SectionPageHeader } from "@/components/layout/SectionSidebarLayout";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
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
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Auth } from "@/auth/session";
import { useUserBranchWorkspace } from "@/hooks";
import {
  getAppCategoryLabel,
  getAppCategoryTabs,
  getRegisteredApps,
} from "@/lib/appRegistry";
import { normalizeCategoryKey, orgBranchHref } from "@/lib/utils";
import {
  AppActionDialogs,
  type PendingAppAction,
} from "@/partials/user/settings/AppActionDialogs";
import {
  buildOrgAppCatalog,
  getRequiredAppSet,
} from "@/partials/user/settings/appsCatalog";
import {
  getRequiredAppsForSolutions,
  getSolutionsByApp,
} from "@/config/solutions";
import { OrganizationAppModel, OrganizationSolutionModel } from "xanos/db";

export default function OrganizationAppsSettingsPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const registeredApps = useMemo(() => getRegisteredApps("organization"), []);

  const [apps, setApps] = useState<string[]>(
    workspace?.org.installedApps ?? [],
  );
  const [tab, setTab] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [pendingAction, setPendingAction] = useState<PendingAppAction | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const orgBusinessType = workspace?.org.businessType ?? "";
  const orgId = workspace?.org.id ?? 0;

  const solutionsState = useSync(async () => {
    if (!orgId) return [] as any[];
    return OrganizationSolutionModel.find({
      where: { organization: orgId },
    });
  }, [orgId]);

  const installedSolutionKeys = useMemo(
    () =>
      Array.from(
        new Set(
          (solutionsState.data ?? []).map((r: any) => String(r.solution)),
        ),
      ),
    [solutionsState.data],
  );

  const solutionsByApp = useMemo(
    () => getSolutionsByApp(installedSolutionKeys),
    [installedSolutionKeys],
  );

  const requiredSet = useMemo(
    () => new Set(getRequiredAppsForSolutions(installedSolutionKeys)),
    [installedSolutionKeys],
  );

  useEffect(() => {
    if (workspace) {
      setApps(
        Array.from(new Set([...requiredSet, ...workspace.org.installedApps])),
      );
    }
  }, [workspace?.org.id, workspace?.org.installedApps, requiredSet]);

  const fullCatalog = useMemo(
    () =>
      buildOrgAppCatalog({
        registeredApps,
        businessType: orgBusinessType,
        installedApps: apps,
        requiredSet,
      }),
    [registeredApps, orgBusinessType, apps, requiredSet],
  );

  const installedCount = useMemo(
    () =>
      fullCatalog.filter(
        (item) => requiredSet.has(item.id) || apps.includes(item.id),
      ).length,
    [fullCatalog, apps, requiredSet],
  );

  const hasInstalled = installedCount > 0;

  useEffect(() => {
    if (!hasInstalled && tab === "installed") {
      setTab("all");
    }
  }, [hasInstalled, tab]);

  const categoryTabs = useMemo(
    () => getAppCategoryTabs(fullCatalog),
    [fullCatalog],
  );

  const catalog = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return fullCatalog.filter((item) => {
      const isEnabled = requiredSet.has(item.id) || apps.includes(item.id);
      if (tab === "installed") {
        if (!isEnabled) return false;
      } else if (tab !== "all") {
        if (normalizeCategoryKey(item.category) !== tab) return false;
      }
      if (!needle) return true;
      return (
        item.name.toLowerCase().includes(needle) ||
        item.description.toLowerCase().includes(needle) ||
        getAppCategoryLabel(item.category).toLowerCase().includes(needle)
      );
    });
  }, [fullCatalog, apps, requiredSet, tab, query]);

  if (!workspace) return null;
  const { org, branch, setWorkspace } = workspace;

  if (!org.isOwner) {
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertDescription>
          Only the organization owner can manage installed apps.
        </AlertDescription>
      </Alert>
    );
  }

  const appsBaseHref = `${orgBranchHref(org.oid, branch.bid)}/settings/apps`;

  const handleConfirmAction = async () => {
    if (!pendingAction) return;
    const { mode, item } = pendingAction;
    if (mode === "uninstall" && requiredSet.has(item.id)) return;

    setBusy(true);
    setError(null);
    try {
      const existingRows = await OrganizationAppModel.find({
        where: { organization: org.id, app: item.id },
      });

      if (mode === "install") {
        if (existingRows.length === 0) {
          await OrganizationAppModel.create({
            data: {
              organization: org.id,
              app: item.id,
              installedBy: user.id,
            },
          });
        }
        const nextApps = apps.includes(item.id) ? apps : [...apps, item.id];
        setApps(nextApps);
        setWorkspace((prev) =>
          prev
            ? { ...prev, org: { ...prev.org, installedApps: nextApps } }
            : prev,
        );
        toast.add({ title: `${item.name} installed.`, type: "success" });
      } else {
        await item.onUninstall?.callback();
        for (const row of existingRows) {
          await OrganizationAppModel.delete({ where: { id: row.id } });
        }
        const nextApps = apps.filter((id) => id !== item.id);
        setApps(nextApps);
        setWorkspace((prev) =>
          prev
            ? { ...prev, org: { ...prev.org, installedApps: nextApps } }
            : prev,
        );
        toast.add({ title: `${item.name} uninstalled.`, type: "success" });
      }

      setPendingAction(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : `Failed to ${mode} ${item.name}`,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Apps"
        headingAs="h2"
        description={
          <>Browse, install, or manage business modules for {org.name}.</>
        }
        actions={<Badge variant="secondary">{installedCount} installed</Badge>}
      />

      {error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList variant="line" className="flex-wrap">
            {hasInstalled && (
              <TabsTrigger value="installed" className="px-3">
                Installed Apps
              </TabsTrigger>
            )}
            <TabsTrigger value="all" className="px-3">
              All
            </TabsTrigger>
            {categoryTabs.map((cat) => (
              <TabsTrigger key={cat.key} value={cat.key} className="px-3">
                {cat.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search apps..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-8"
          />
        </div>
      </div>

      {catalog.length === 0 ? (
        <Empty className="border bg-card py-12">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <LayoutGrid />
            </EmptyMedia>
            <EmptyTitle>No matching apps</EmptyTitle>
            <EmptyDescription>
              No workspace modules matched your current filter.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setTab("all");
                setQuery("");
              }}
            >
              Reset filters
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {catalog.map((item) => {
            const Icon = item.icon;
            const isRequired = requiredSet.has(item.id);
            const enabled = isRequired || apps.includes(item.id);
            const color = item.color;
            const detailHref = `${appsBaseHref}/${encodeURIComponent(item.id)}`;

            return (
              <Card
                key={item.id}
                size="sm"
                onClick={() => navigate(detailHref)}
                className="flex cursor-pointer flex-col justify-between shadow-none transition-colors hover:border-foreground/25"
                style={{
                  backgroundImage: `radial-gradient(100% 85% at 100% 0%, color-mix(in srgb, ${color} 18%, transparent) 0%, transparent 65%)`,
                }}
              >
                <CardHeader className="flex flex-row items-start justify-between gap-4">
                  <div className="flex min-w-0 flex-col gap-1">
                    <CardTitle className="text-base">{item.name}</CardTitle>
                    <CardDescription className="line-clamp-3">
                      {item.description}
                    </CardDescription>
                  </div>
                  <div
                    className="flex size-10 shrink-0 items-center justify-center"
                    style={{ color }}
                  >
                    <Icon className="size-9" />
                  </div>
                </CardHeader>

                <CardFooter className="justify-between border-t">
                  <div className="flex items-center gap-1.5">
                    <Badge
                      variant="outline"
                      className="text-[11px] font-normal"
                    >
                      {getAppCategoryLabel(item.category)}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {isRequired
                        ? "Required"
                        : enabled
                          ? "Installed"
                          : "Available"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {isRequired ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled
                        className="h-7 gap-1 px-2.5 text-xs"
                        title={
                          solutionsByApp.get(item.id)?.length
                            ? `Managed by Solution: ${solutionsByApp
                                .get(item.id)!
                                .map((s) => s.label)
                                .join(", ")}`
                            : "Required for this business"
                        }
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Lock className="size-3" />
                        {solutionsByApp.get(item.id)?.length
                          ? "Solution"
                          : "Required"}
                      </Button>
                    ) : enabled ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        className="h-7 px-2.5 text-xs"
                        onClick={(e) => {
                          e.stopPropagation();
                          setError(null);
                          setPendingAction({ mode: "uninstall", item });
                        }}
                      >
                        Uninstall
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 px-2.5 text-xs"
                        onClick={(e) => {
                          e.stopPropagation();
                          setError(null);
                          setPendingAction({ mode: "install", item });
                        }}
                      >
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

      <AppActionDialogs
        orgName={org.name}
        pendingAction={pendingAction}
        busy={busy}
        onClose={() => setPendingAction(null)}
        onConfirm={handleConfirmAction}
      />
    </div>
  );
}
