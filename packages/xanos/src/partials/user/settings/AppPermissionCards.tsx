import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { RegisteredAppEntry } from "@/lib/appRegistry";

type AppPermissionCardsProps = {
  apps: RegisteredAppEntry[];
  value: string[];
  onChange: (next: string[]) => void;
};

export function AppPermissionCards({
  apps,
  value,
  onChange,
}: AppPermissionCardsProps) {
  const selectedSet = new Set(value);

  const toggleAppAccess = (app: RegisteredAppEntry, enable: boolean) => {
    const appKeys = new Set(app.permissions.map((p) => p.key));
    if (enable) {
      const viewKey = `${app.id}:view`;
      const defaultKey = app.permissions.some((p) => p.key === viewKey)
        ? viewKey
        : app.permissions[0]?.key;
      const merged = new Set(value);
      if (defaultKey) merged.add(defaultKey);
      onChange(Array.from(merged));
      return;
    }
    onChange(value.filter((k) => !appKeys.has(k)));
  };

  const togglePermission = (app: RegisteredAppEntry, permKey: string) => {
    const viewKey = `${app.id}:view`;
    const hasViewDef = app.permissions.some((p) => p.key === viewKey);
    const appKeys = new Set(app.permissions.map((p) => p.key));

    if (selectedSet.has(permKey)) {
      if (permKey === viewKey) {
        onChange(value.filter((k) => !appKeys.has(k)));
        return;
      }
      onChange(value.filter((k) => k !== permKey));
      return;
    }

    const next = new Set(value);
    next.add(permKey);
    if (hasViewDef && permKey !== viewKey) {
      next.add(viewKey);
    }
    onChange(Array.from(next));
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <Label>Module permissions</Label>
        <Badge variant="secondary">{value.length} selected</Badge>
      </div>

      {apps.length === 0 ? (
        <div className="rounded-xl border bg-muted/20 p-4 text-center text-xs text-muted-foreground">
          No apps with configurable permissions are installed in this
          organization.
        </div>
      ) : (
        <div className="flex flex-col gap-3.5">
          {apps.map((app) => {
            const Icon = app.icon;
            const appKeys = app.permissions.map((p) => p.key);
            const selectedCount = appKeys.filter((k) =>
              selectedSet.has(k),
            ).length;
            const isEnabled = selectedCount > 0;

            return (
              <div
                key={app.id}
                className={cn(
                  "overflow-hidden rounded-xl border bg-card transition-colors",
                  isEnabled && "border-ring/40",
                )}
              >
                <div
                  className={cn(
                    "flex items-center justify-between gap-3 bg-muted/20 px-4 py-3",
                    isEnabled && "border-b",
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div
                      className="flex size-7 shrink-0 items-center justify-center rounded-lg"
                      style={{
                        color: app.color,
                        backgroundColor: `${app.color}18`,
                      }}
                    >
                      <Icon className="size-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium leading-tight">
                        {app.name}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    <span className="text-[11px] tabular-nums text-muted-foreground">
                      {selectedCount}/{appKeys.length}
                    </span>
                    <Switch
                      size="sm"
                      checked={isEnabled}
                      onCheckedChange={(checked) =>
                        toggleAppAccess(app, checked)
                      }
                      aria-label={`Enable ${app.name} permissions`}
                    />
                  </div>
                </div>

                {isEnabled && (
                  <div className="grid gap-3 p-3.5 sm:grid-cols-2">
                    {app.permissions.map((p) => {
                      const checked = selectedSet.has(p.key);
                      return (
                        <label
                          key={p.key}
                          className={cn(
                            "flex cursor-pointer items-start gap-3 rounded-lg p-3 transition-colors",
                            checked
                              ? "bg-accent/70"
                              : "bg-muted/35 hover:bg-muted/60",
                          )}
                        >
                          <Checkbox
                            className="mt-0.5"
                            checked={checked}
                            onCheckedChange={() => togglePermission(app, p.key)}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-medium leading-snug text-foreground">
                              {p.label}
                            </div>
                            {p.description && (
                              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                                {p.description}
                              </p>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
