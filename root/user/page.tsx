import { ArrowUpRight, Building2, Layers, Wallet } from "lucide-react";
import { navigate } from "xanix";
import { useStore } from "react-rock";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Auth } from "@/auth/session";
import { getRegisteredApps, resolveAppIcon } from "@/lib/appRegistry";
import { perm } from "@/lib/permissions";
import {
  getActiveWorkspaceOrg,
  workspaceStore,
} from "@/stores/workspaceStore";

export default function UserDashboardPage() {
  const store = useStore(workspaceStore);
  const user = Auth.data();
  if (!user) return null;

  const activeOrg = getActiveWorkspaceOrg();
  const wallet = store.getMeta("wallet");

  const apps = activeOrg
    ? getRegisteredApps("organization").filter(
        (a) =>
          activeOrg.installedApps.includes(a.id) &&
          perm.has(a.requiredPermission),
      )
    : [];

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Active Organization</CardDescription>
            <Building2 className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-lg font-semibold tracking-tight">
              {activeOrg?.name ?? "No organization"}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {activeOrg
                ? `Branch: ${activeOrg.branchName} (${activeOrg.branchCode})`
                : "Create an organization from the dock"}
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Available Modules</CardDescription>
            <Layers className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-lg font-semibold tracking-tight">
              {apps.length}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Loaded from installed apps and permissions
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Prepaid Wallet</CardDescription>
            <Wallet className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-lg font-semibold tracking-tight">
              {wallet
                ? `${wallet.currency} ${wallet.balance.toFixed(2)}`
                : "USD 0.00"}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Usage billed every 15 minutes for DB &amp; AI
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold tracking-tight text-foreground">
            Your Apps
          </h2>
          <Badge variant="outline">{apps.length} enabled</Badge>
        </div>

        {apps.length === 0 ? (
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle className="text-base">No active apps yet</CardTitle>
              <CardDescription>
                Add apps inside <code>apps/</code> or enable them in Organization
                Settings.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {apps.map((app) => {
              const Icon = resolveAppIcon(app.icon);
              return (
                <Card key={app.id} className="shadow-none">
                  <CardHeader className="flex flex-row items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex size-9 items-center justify-center rounded-md border bg-muted text-foreground">
                        <Icon className="size-4" />
                      </div>
                      <div>
                        <CardTitle className="text-sm">{app.name}</CardTitle>
                        <CardDescription className="line-clamp-1 text-xs">
                          {app.description}
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full justify-between"
                      onClick={() => navigate(app.href)}
                    >
                      <span>Open {app.name}</span>
                      <ArrowUpRight className="size-3.5" />
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
