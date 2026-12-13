import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { navigate, pathname } from "xanix";
import { useSync } from "xansync";
import { useStore } from "react-rock";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CreateOrganizationDialog } from "../organization/CreateOrganizationDialog";
import type { AuthUser } from "@/auth/session";
import { getRegisteredApps } from "@/lib/appRegistry";
import { perm } from "@/lib/permissions";
import {
  getActiveWorkspaceOrg,
  loadWorkspace,
  workspaceStore,
} from "@/stores/workspaceStore";
import { DockBar } from "./DockBar";
import { TopNav } from "./TopNav";

type AppShellProps = {
  user: AuthUser;
  notFound?: boolean;
  children: React.ReactNode;
};

export function AppShell({ user, notFound, children }: AppShellProps) {
  const store = useStore(workspaceStore);
  const [createOrgOpen, setCreateOrgOpen] = useState(false);

  useSync(
    () => loadWorkspace(user.id, user.type),
    [user.id, user.type],
  );

  const currentPath = pathname();
  const activeOrg = getActiveWorkspaceOrg();
  const isLoaded = Boolean(store.getMeta("loaded"));

  const visibleApps = useMemo(() => {
    if (user.type === "admin") {
      return getRegisteredApps("admin").filter((app) =>
        perm.has(app.requiredPermission),
      );
    }

    if (!activeOrg) return [];
    const installedSet = new Set(activeOrg.installedApps);
    return getRegisteredApps("organization").filter(
      (app) => installedSet.has(app.id) && perm.has(app.requiredPermission),
    );
  }, [user, activeOrg, store.rows]);

  const settingsLabel =
    user.type === "admin"
      ? "System Settings"
      : activeOrg?.isOwner
        ? "Organization Settings"
        : "Organization Info";

  const activeNavTitle = useMemo(() => {
    if (notFound) return "Page Not Found";
    if (currentPath.is("/settings", { exact: false })) return settingsLabel;
    const matched = visibleApps.find((app) =>
      currentPath.is(app.href, { exact: false }),
    );
    if (matched) return matched.name;
    return user.type === "admin" ? "Admin Console" : "Dashboard";
  }, [notFound, currentPath, settingsLabel, visibleApps, user.type]);

  return (
    <TooltipProvider delay={150}>
      <div className="flex min-h-screen w-full bg-background text-foreground">
        <DockBar
          user={user}
          apps={visibleApps}
          settingsLabel={settingsLabel}
          onCreateOrg={() => setCreateOrgOpen(true)}
        />

        <div className="flex min-w-0 flex-1 flex-col pb-[50px] md:pb-0">
          <TopNav
            user={user}
            title={activeNavTitle}
            onCreateOrg={() => setCreateOrgOpen(true)}
          />

          <main className="flex-1 p-4 md:p-6">
            <div className="mx-auto flex w-full max-w-7xl flex-col gap-5">
              {user.type === "user" &&
                isLoaded &&
                store.rows.length === 0 &&
                !notFound && (
                  <Card className="shadow-none">
                    <CardHeader className="flex flex-row items-center justify-between gap-4">
                      <div className="flex flex-col gap-1">
                        <CardTitle className="text-base">
                          Create your first organization
                        </CardTitle>
                        <CardDescription>
                          Pick your business type to unlock your workspace apps
                          and main branch.
                        </CardDescription>
                      </div>
                      <Button
                        type="button"
                        onClick={() => setCreateOrgOpen(true)}
                        className="shrink-0 gap-1.5"
                      >
                        <Plus className="size-4" />
                        Create Organization
                      </Button>
                    </CardHeader>
                  </Card>
                )}

              {notFound ? (
                <Card className="mx-auto max-w-md text-center shadow-none">
                  <CardHeader>
                    <CardTitle className="text-lg">404 — Page Not Found</CardTitle>
                    <CardDescription>
                      The route you requested does not exist.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button type="button" onClick={() => navigate("/")}>
                      Return to Dashboard
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                children
              )}
            </div>
          </main>
        </div>

        {user.type === "user" && (
          <CreateOrganizationDialog
            userId={user.id}
            open={createOrgOpen}
            onOpenChange={setCreateOrgOpen}
          />
        )}
      </div>
    </TooltipProvider>
  );
}
