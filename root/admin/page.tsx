import { ArrowUpRight, Building2, Layers, ShieldCheck } from "lucide-react";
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
import { Auth } from "@/auth/session";
import { getRegisteredApps, resolveAppIcon } from "@/lib/appRegistry";
import { perm } from "@/lib/permissions";

export default function AdminDashboardPage() {
  const user = Auth.data();
  if (!user) return null;

  const apps = getRegisteredApps("admin").filter((a) =>
    perm.has(a.requiredPermission),
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Account Mode</CardDescription>
            <Building2 className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-lg font-semibold tracking-tight">
              Platform Admin
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Full system supervision based on admin permissions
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
              Loaded from admin apps and permissions
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Access Level</CardDescription>
            <ShieldCheck className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-lg font-semibold tracking-tight">
              {perm.has("*")
                ? "Root (*)"
                : `${user.permissions.length} permissions`}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Admin permissions verified via perm.has()
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold tracking-tight text-foreground">
            Admin Modules
          </h2>
          <Badge variant="outline">{apps.length} enabled</Badge>
        </div>

        {apps.length === 0 ? (
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle className="text-base">No admin modules yet</CardTitle>
              <CardDescription>
                Add admin modules inside <code>apps/</code> with{" "}
                <code>audience: &quot;admin&quot;</code> to manage organizations,
                users, rates, and platform usage.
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
