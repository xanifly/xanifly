import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getRegisteredApps } from "@/lib/appRegistry";
import { perm } from "@/lib/permissions";

export function DummyAppPage({ appId }: { appId: string }) {
  const app = getRegisteredApps().find((item) => item.id === appId);
  if (!app) return null;

  const Icon = app.icon;
  const canCreate = perm.has(`${appId}:create`);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{app.name}</h1>
          <p className="text-sm text-muted-foreground">{app.description}</p>
        </div>
        {canCreate && (
          <Button type="button" size="sm" className="gap-1.5">
            <Plus className="size-4" />
            New {app.name.replace(/s$/, "")}
          </Button>
        )}
      </div>

      <Card className="shadow-none">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div
              className="flex size-9 items-center justify-center rounded-md border bg-muted"
              style={app.color ? { color: app.color } : undefined}
            >
              <Icon className="size-4" />
            </div>
            <div>
              <CardTitle>{app.name} Workspace</CardTitle>
              <CardDescription>
                Dummy module page for testing navigation, dock, and permissions.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
          {app.permissions.map((p) =>
            perm.has(p.key) ? (
              <Badge key={p.key} variant="secondary">
                {p.key}
              </Badge>
            ) : null,
          )}
        </CardContent>
      </Card>
    </div>
  );
}
