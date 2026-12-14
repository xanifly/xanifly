import { useEffect, useMemo, useState } from "react";
import {
  AlertCircleIcon,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  LayoutGrid,
  Loader2,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { Auth } from "@/auth/session";
import { getRegisteredApps } from "@/lib/appRegistry";
import {
  updateOrganizationApps,
  useUserBranchWorkspace,
} from "@/lib/workspace";

export default function OrganizationAppsSettingsPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const registeredApps = useMemo(() => getRegisteredApps("organization"), []);

  const [apps, setApps] = useState<string[]>(
    workspace?.org.installedApps ?? [],
  );
  const [showMoreApps, setShowMoreApps] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (workspace) {
      setApps(workspace.org.installedApps);
    }
  }, [workspace?.org.id, workspace?.org.installedApps]);

  const allAppIds = useMemo(() => {
    const dynamic = registeredApps.map((a) => a.id);
    return Array.from(
      new Set([
        ...apps,
        ...dynamic,
        "products",
        "inventory",
        "pos",
        "orders",
        "services",
        "bookings",
        "projects",
        "crm",
        "customers",
        "suppliers",
        "purchases",
        "invoices",
        "expenses",
        "accounting",
        "hrm",
        "reports",
      ]),
    );
  }, [apps, registeredApps]);

  const labelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const app of registeredApps) map.set(app.id, app.name);
    return map;
  }, [registeredApps]);

  if (!workspace) return null;
  const { org, reloadWorkspace } = workspace;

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

  const toggleApp = (appId: string) => {
    setApps((prev) =>
      prev.includes(appId) ? prev.filter((x) => x !== appId) : [...prev, appId],
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      await updateOrganizationApps(user.id, org.id, apps);
      await reloadWorkspace();
      setSavedMsg("Installed apps updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update apps");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="flex flex-col gap-5">
      {error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {savedMsg && (
        <Alert>
          <CheckCircle2 />
          <AlertDescription>{savedMsg}</AlertDescription>
        </Alert>
      )}

      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LayoutGrid className="size-4 text-muted-foreground" />
            Installed Apps
          </CardTitle>
          <CardDescription>
            Enable or remove modular apps shown in the workspace dock.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            {(showMoreApps ? allAppIds : apps).map((appId) => {
              const checked = apps.includes(appId);
              const label =
                labelMap.get(appId) ??
                appId
                  .split(/[_-]+/)
                  .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
                  .join(" ");
              return (
                <label
                  key={appId}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm"
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={() => toggleApp(appId)}
                  />
                  <span>{label}</span>
                </label>
              );
            })}
          </div>

          <Separator />

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-full justify-between text-muted-foreground"
            onClick={() => setShowMoreApps((v) => !v)}
          >
            <span>{showMoreApps ? "Show installed only" : "See more apps"}</span>
            {showMoreApps ? <ChevronUp /> : <ChevronDown />}
          </Button>
        </CardContent>
        <CardFooter className="justify-end border-t py-3">
          <Button type="submit" disabled={saving}>
            {saving && (
              <Loader2 data-icon="inline-start" className="animate-spin" />
            )}
            Save Apps
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
