import { useMemo, useState } from "react";
import {
  AlertCircleIcon,
  ArrowLeft,
  ArrowUpRight,
  LayoutGrid,
  Lock,
} from "lucide-react";
import { navigate, pathname } from "xanix";
import { useSync } from "xansync";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Auth } from "@/auth/session";
import { useUserBranchWorkspace } from "@/hooks";
import { getAppCategoryLabel, getRegisteredApps } from "@/lib/appRegistry";
import { orgBranchHref } from "@/lib/utils";
import {
  AppActionDialogs,
  type PendingAppAction,
} from "@/partials/user/settings/AppActionDialogs";
import {
  buildOrgAppCatalog,
} from "@/partials/user/settings/appsCatalog";
import {
  getRequiredAppsForSolutions,
  getSolutionsByApp,
} from "@/config/solutions";
import { OrganizationAppModel, OrganizationSolutionModel } from "xanos/db";

export default function AppDetailPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const currentPath = pathname();
  const appId = currentPath.segments[currentPath.segments.length - 1] ?? "";
  const registeredApps = useMemo(() => getRegisteredApps("organization"), []);

  const [pendingAction, setPendingAction] = useState<PendingAppAction | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const orgBusinessType = workspace?.org.businessType ?? "";
  const orgId = workspace?.org.id ?? 0;
  const installedApps = workspace?.org.installedApps ?? [];

  const solutionsState = useSync(async () => {
    if (!orgId) return [] as any[];
    return OrganizationSolutionModel.find({ where: { organization: orgId } });
  }, [orgId]);

  const installedSolutionKeys = useMemo(
    () =>
      Array.from(
        new Set((solutionsState.data ?? []).map((r: any) => String(r.solution))),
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

  const item = useMemo(() => {
    const catalog = buildOrgAppCatalog({
      registeredApps,
      businessType: orgBusinessType,
      installedApps,
      requiredSet,
    });
    return catalog.find((entry) => entry.id === appId) ?? null;
  }, [registeredApps, orgBusinessType, installedApps, requiredSet, appId]);

  if (!workspace) return null;
  const { org, branch, setWorkspace } = workspace;
  const branchBaseHref = orgBranchHref(org.oid, branch.bid);
  const appsHref = `${branchBaseHref}/settings/apps`;

  if (!org.isOwner) {
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertDescription>
          Only the organization owner can install or manage workspace apps.
        </AlertDescription>
      </Alert>
    );
  }

  if (!item) {
    return (
      <Empty className="border bg-card py-12">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <LayoutGrid />
          </EmptyMedia>
          <EmptyTitle>App not found</EmptyTitle>
          <EmptyDescription>
            The requested app could not be found for this business type.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(appsHref)}
          >
            <ArrowLeft data-icon="inline-start" />
            Back to apps
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  const Icon = item.icon;
  const AppDocs = item.appdocs;
  const isRequired = requiredSet.has(item.id);
  const isInstalled = isRequired || installedApps.includes(item.id);

  const handleConfirmAction = async () => {
    if (!pendingAction) return;
    const { mode } = pendingAction;
    if (mode === "uninstall" && isRequired) return;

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
        const nextApps = installedApps.includes(item.id)
          ? installedApps
          : [...installedApps, item.id];
        setWorkspace((prev) =>
          prev
            ? { ...prev, org: { ...prev.org, installedApps: nextApps } }
            : prev,
        );
        toast.add({
          title: `${item.name} installed and added to the dock.`,
          type: "success",
        });
      } else {
        await item.onUninstall?.callback();
        for (const row of existingRows) {
          await OrganizationAppModel.delete({ where: { id: row.id } });
        }
        const nextApps = installedApps.filter((id) => id !== item.id);
        setWorkspace((prev) =>
          prev
            ? { ...prev, org: { ...prev.org, installedApps: nextApps } }
            : prev,
        );
        toast.add({
          title: `${item.name} uninstalled from ${org.name}.`,
          type: "success",
        });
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
    <div className="flex flex-col gap-6">
      <div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-2 text-muted-foreground hover:text-foreground"
          onClick={() => navigate(appsHref)}
        >
          <ArrowLeft data-icon="inline-start" />
          Back to apps
        </Button>
      </div>

      {/* Hero header */}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <div
          className="flex size-20 shrink-0 items-center justify-center rounded-2xl border bg-card"
          style={{
            backgroundImage: `radial-gradient(110% 110% at 100% 0%, color-mix(in srgb, ${item.color} 20%, transparent) 0%, transparent 70%)`,
          }}
        >
          <span style={{ color: item.color }}>
            <Icon className="size-11 shrink-0" />
          </span>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight">
                {item.name}
              </h1>
              {isRequired ? (
                <Badge variant="secondary">Required</Badge>
              ) : (
                isInstalled && <Badge variant="secondary">Installed</Badge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>{getAppCategoryLabel(item.category)}</span>
              <span>·</span>
              <span>
                {isRequired
                  ? "Core app for this business"
                  : isInstalled
                    ? "Installed in dock"
                    : "Not installed"}
              </span>
            </div>
          </div>

          <p className="max-w-2xl text-sm text-muted-foreground">
            {item.description}
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {isRequired ? (
              <>
                <Button type="button" size="sm" variant="outline" disabled>
                  <Lock data-icon="inline-start" className="size-3.5" />
                  Required
                </Button>
                {item.live && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => navigate(`${branchBaseHref}/${item.id}`)}
                  >
                    Open App
                    <ArrowUpRight data-icon="inline-end" />
                  </Button>
                )}
              </>
            ) : isInstalled ? (
              <>
                {item.live && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => navigate(`${branchBaseHref}/${item.id}`)}
                  >
                    Open App
                    <ArrowUpRight data-icon="inline-end" />
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setError(null);
                    setPendingAction({ mode: "uninstall", item });
                  }}
                >
                  Uninstall
                </Button>
              </>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setError(null);
                  setPendingAction({ mode: "install", item });
                }}
              >
                Install
              </Button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {AppDocs && (
        <Card className="shadow-none">
          <CardContent className="pt-6">
            <AppDocs />
          </CardContent>
        </Card>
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
