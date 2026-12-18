import { useEffect, useMemo, useState } from "react";
import {
  AlertCircleIcon,
  LayoutGrid,
  Lock,
  Search,
  Trash2,
} from "lucide-react";
import { navigate } from "xanix";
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
import { getRegisteredApps } from "@/lib/appRegistry";
import { orgBranchHref } from "@/lib/utils";
import {
  AppActionDialogs,
  type PendingAppAction,
} from "@/partials/user/settings/AppActionDialogs";
import {
  buildOrgAppCatalog,
  getRequiredAppSet,
} from "@/partials/user/settings/appsCatalog";
import { OrganizationAppModel } from "xanos/db";

type AppTab = "all" | "installed";

const TAB_LABELS: Record<AppTab, string> = {
  all: "All",
  installed: "Installed Apps",
};

export default function OrganizationAppsSettingsPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const registeredApps = useMemo(() => getRegisteredApps("organization"), []);

  const [apps, setApps] = useState<string[]>(
    workspace?.org.installedApps ?? [],
  );
  const [tab, setTab] = useState<AppTab>("all");
  const [query, setQuery] = useState("");
  const [pendingAction, setPendingAction] = useState<PendingAppAction | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const orgBusinessType = workspace?.org.businessType ?? "";

  const requiredSet = useMemo(
    () => getRequiredAppSet(orgBusinessType, registeredApps),
    [orgBusinessType, registeredApps],
  );

  useEffect(() => {
    if (workspace) {
      setApps(
        Array.from(new Set([...requiredSet, ...workspace.org.installedApps])),
      );
    }
  }, [workspace?.org.id, workspace?.org.installedApps, requiredSet]);

  const catalog = useMemo(() => {
    const items = buildOrgAppCatalog({
      registeredApps,
      businessType: orgBusinessType,
      installedApps: apps,
      requiredSet,
    });
    const needle = query.trim().toLowerCase();
    return items.filter((item) => {
      const isEnabled = requiredSet.has(item.id) || apps.includes(item.id);
      if (tab === "installed" && !isEnabled) return false;
      if (!needle) return true;
      return (
        item.name.toLowerCase().includes(needle) ||
        item.description.toLowerCase().includes(needle)
      );
    });
  }, [registeredApps, orgBusinessType, apps, requiredSet, tab, query]);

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
        err instanceof Error
          ? err.message
          : `Failed to ${mode} ${item.name}`,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-lg font-semibold tracking-tight">Apps</h2>
          <p className="text-sm text-muted-foreground">
            Browse, install, or manage business modules for {org.name}.
          </p>
        </div>

        <Badge variant="secondary">{apps.length} installed</Badge>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={tab} onValueChange={(v) => setTab(v as AppTab)}>
          <TabsList variant="line">
            {(Object.entries(TAB_LABELS) as Array<[AppTab, string]>).map(
              ([key, label]) => (
                <TabsTrigger key={key} value={key} className="px-3">
                  {label}
                </TabsTrigger>
              ),
            )}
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
                className="flex flex-col justify-between shadow-none"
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
                  <span className="text-xs text-muted-foreground">
                    {isRequired
                      ? "Required"
                      : enabled
                        ? "Installed"
                        : "Available"}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {enabled &&
                      (isRequired ? (
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          disabled
                          title="Required for this business"
                          aria-label={`${item.name} is required`}
                        >
                          <Lock className="size-3.5 text-muted-foreground" />
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          title={`Uninstall ${item.name}`}
                          aria-label={`Uninstall ${item.name}`}
                          onClick={() => {
                            setError(null);
                            setPendingAction({ mode: "uninstall", item });
                          }}
                        >
                          <Trash2 className="size-3.5 text-destructive" />
                        </Button>
                      ))}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 px-2.5 text-xs"
                      onClick={() => navigate(detailHref)}
                    >
                      View
                    </Button>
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
