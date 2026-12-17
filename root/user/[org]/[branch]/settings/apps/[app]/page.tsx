import { useMemo, useState } from "react";
import {
  AlertCircleIcon,
  ArrowLeft,
  ArrowUpRight,
  Database,
  LayoutGrid,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { navigate, pathname } from "xanix";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "@/components/ui/toast";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Auth } from "@/auth/session";
import { getBusinessTypeDefinition } from "@/config/businessApps";
import { useUserBranchWorkspace } from "@/hooks";
import { getRegisteredApps } from "@/lib/appRegistry";
import { orgBranchHref } from "@/lib/utils";
import {
  AppActionDialogs,
  type PendingAppAction,
} from "@/partials/user/settings/AppActionDialogs";
import {
  buildOrgAppCatalog,
  getRequiredAppSet,
  resolveUninstallInfo,
} from "@/partials/user/settings/appsCatalog";
import { OrganizationAppModel } from "../../../../../../../xansql/main";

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
  const installedApps = workspace?.org.installedApps ?? [];

  const requiredSet = useMemo(
    () => getRequiredAppSet(orgBusinessType, registeredApps),
    [orgBusinessType, registeredApps],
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
  const isRequired = requiredSet.has(item.id);
  const isInstalled = isRequired || installedApps.includes(item.id);
  const uninstallInfo = resolveUninstallInfo(item);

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
        err instanceof Error
          ? err.message
          : `Failed to ${mode} ${item.name}`,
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
              <span>Business module</span>
              <span>·</span>
              <span>{item.permissions.length} permissions</span>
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

      <Tabs defaultValue="overview" className="flex flex-col gap-5">
        <div className="border-b">
          <TabsList variant="line">
            <TabsTrigger value="overview" className="px-3">
              Overview
            </TabsTrigger>
            <TabsTrigger value="permissions" className="px-3">
              Permissions ({item.permissions.length})
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="overview" className="flex flex-col gap-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card size="sm" className="shadow-none">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ShieldCheck className="size-4 text-muted-foreground" />
                  Compatible Business Types
                </CardTitle>
                <CardDescription>
                  Organizations that include or support {item.name}.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-1.5">
                {item.businessTypes && item.businessTypes.length > 0 ? (
                  item.businessTypes.map((bt) => (
                    <Badge key={bt} variant="outline">
                      {getBusinessTypeDefinition(bt)?.label ?? bt}
                    </Badge>
                  ))
                ) : (
                  <span className="text-sm text-muted-foreground">
                    Available across all business types.
                  </span>
                )}
              </CardContent>
            </Card>

            <Card size="sm" className="shadow-none">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Database className="size-4 text-muted-foreground" />
                  Data &amp; Uninstall Impact
                </CardTitle>
                <CardDescription>{uninstallInfo.message}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-1.5">
                {uninstallInfo.tables.map((tbl) => (
                  <Badge key={tbl} variant="outline" className="font-mono">
                    {tbl}
                  </Badge>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="permissions">
          <Card size="sm" className="shadow-none">
            <CardHeader>
              <CardTitle className="text-base">Module Permissions</CardTitle>
              <CardDescription>
                Granular permissions you can assign per team member after
                installing {item.name}.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2.5">
              {item.permissions.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Permissions will be available once this module is enabled.
                </p>
              ) : (
                item.permissions.map((permDef) => (
                  <div
                    key={permDef.key}
                    className="flex flex-col gap-0.5 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="text-sm font-medium">{permDef.label}</div>
                      <div className="text-xs text-muted-foreground">
                        {permDef.description}
                      </div>
                    </div>
                    <Badge variant="secondary" className="w-fit font-mono">
                      {permDef.key}
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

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
