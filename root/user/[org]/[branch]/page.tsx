import { ArrowUpRight, Building2, Layers, Wallet } from "lucide-react";
import { navigate } from "xanix";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useUserBranchWorkspace } from "@/hooks";
import { getRegisteredApps, resolveAppIcon } from "@/lib/appRegistry";
import { perm } from "@/lib/permissions";
import { orgBranchHref } from "@/lib/utils";

export default function BranchDashboardPage() {
  const workspace = useUserBranchWorkspace();
  if (!workspace) {
    return (
      <div className="flex flex-col gap-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((idx) => (
            <Card key={idx} className="shadow-none">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="size-4 rounded" />
              </CardHeader>
              <CardContent className="flex flex-col gap-2">
                <Skeleton className="h-7 w-40" />
                <Skeleton className="h-4 w-48" />
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((idx) => (
            <Card key={idx} className="shadow-none">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <Skeleton className="size-9 rounded-md" />
                  <div className="flex flex-col gap-1.5">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-3.5 w-44" />
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-full rounded-md" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  const { org, branch, wallet } = workspace;
  const baseHref = orgBranchHref(org.slug, branch.code);

  const apps = getRegisteredApps("organization").filter(
    (app) =>
      org.installedApps.includes(app.id) && perm.has(app.requiredPermission),
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Active Organization</CardDescription>
            <Building2 className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tracking-tight">
              {org.name}
            </div>
            <p className="mt-1 text-[13px] text-muted-foreground">
              Branch: {branch.name} ({branch.code})
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Available Modules</CardDescription>
            <Layers className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tracking-tight">
              {apps.length}
            </div>
            <p className="mt-1 text-[13px] text-muted-foreground">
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
            <div className="text-2xl font-semibold tracking-tight">
              {wallet
                ? `${wallet.currency} ${wallet.balance.toFixed(2)}`
                : "USD 0.00"}
            </div>
            <p className="mt-1 text-[13px] text-muted-foreground">
              Usage billed every 15 minutes for DB &amp; AI
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            Your Apps
          </h2>
          <Badge variant="outline">{apps.length} enabled</Badge>
        </div>

        {apps.length === 0 ? (
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle>No active apps yet</CardTitle>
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
                      <div className="min-w-0">
                        <CardTitle>{app.name}</CardTitle>
                        <CardDescription className="line-clamp-1">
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
                      onClick={() => navigate(`${baseHref}/${app.id}`)}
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
