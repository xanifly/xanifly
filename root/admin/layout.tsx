import { useMemo, type ReactNode } from "react";
import { GearSix, SquaresFour } from "@phosphor-icons/react";
import { Shield } from "lucide-react";
import { navigate, pathname } from "xanix";
import { cn } from "cn";
import "@/styles/globals.css";
import { XaniflyLogo } from "@/components/brand/XaniflyLogo";
import { NotificationMenu } from "@/components/layout/NotificationMenu";
import { UserMenu } from "@/components/layout/UserMenu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Auth } from "@/auth/session";
import { getRegisteredApps, resolveAppIcon } from "@/lib/appRegistry";
import { perm } from "@/lib/permissions";

function dockButtonClass(active: boolean, extra?: string) {
  return cn(
    "rounded-md bg-transparent! hover:bg-transparent! dark:hover:bg-transparent! transition-colors duration-150",
    active
      ? "text-blue-600 hover:text-blue-600 dark:text-blue-400 dark:hover:text-blue-400"
      : "text-foreground/55 hover:text-foreground",
    extra,
  );
}

export default function AdminLayout({
  children,
  notFound,
}: {
  children: ReactNode;
  notFound?: boolean;
}) {
  const user = Auth.data()!;
  const currentPath = pathname();

  const visibleApps = useMemo(
    () =>
      getRegisteredApps("admin").filter((app) =>
        perm.has(app.requiredPermission),
      ),
    [user],
  );

  const activeNavTitle = useMemo(() => {
    if (notFound) return "Page Not Found";
    if (currentPath.is("/settings", { exact: false })) return "System Settings";
    const matched = visibleApps.find((app) =>
      currentPath.is(app.href, { exact: false }),
    );
    return matched ? matched.name : "Admin Console";
  }, [notFound, currentPath, visibleApps]);

  const isDashboardActive = currentPath.is("/");
  const isSettingsActive = currentPath.is("/settings", { exact: false });

  return (
    <TooltipProvider delay={150}>
      <div className="flex h-dvh w-full flex-col overflow-hidden bg-background text-foreground">
        <header className="z-30 flex h-[50px] w-full shrink-0 items-center justify-between gap-3 border-b bg-card px-3 md:px-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/")}
              className="flex shrink-0 items-center rounded-md"
              aria-label="Xanifly Admin"
            >
              <XaniflyLogo size="sm" showText />
            </button>

            <Separator
              orientation="vertical"
              className="hidden h-4 data-vertical:self-center sm:block"
            />

            <h1 className="hidden truncate text-sm font-semibold tracking-tight sm:block">
              {activeNavTitle}
            </h1>

            <Badge variant="secondary" className="hidden gap-1 sm:inline-flex">
              <Shield className="size-3" />
              Root Admin
            </Badge>
          </div>

          <div className="flex items-center gap-1.5">
            <NotificationMenu userId={user.id} />
            <UserMenu user={user} settingsHref="/settings" />
          </div>
        </header>

        <div className="flex min-h-0 min-w-0 flex-1 pb-[50px] md:pb-0">
          {/* Desktop Admin Left Dock */}
          <aside className="hidden md:flex h-full w-[50px] shrink-0 flex-col items-center justify-between border-r bg-card py-2">
            <ScrollArea className="min-h-0 flex-1 w-full">
              <nav className="flex flex-col items-center gap-1.5 px-1.5 py-0.5">
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-lg"
                        onClick={() => navigate("/")}
                        className={dockButtonClass(isDashboardActive)}
                        aria-label="Admin Dashboard"
                      />
                    }
                  >
                    <SquaresFour weight="fill" className="size-5" />
                  </TooltipTrigger>
                  <TooltipContent side="right">Admin Dashboard</TooltipContent>
                </Tooltip>

                {visibleApps.map((app) => {
                  const Icon = resolveAppIcon(app.icon);
                  const active = currentPath.is(app.href, { exact: false });
                  return (
                    <Tooltip key={app.id}>
                      <TooltipTrigger
                        render={
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-lg"
                            onClick={() => navigate(app.href)}
                            className={dockButtonClass(active)}
                            aria-label={app.name}
                          />
                        }
                      >
                        <Icon weight="fill" className="size-5" />
                      </TooltipTrigger>
                      <TooltipContent side="right">{app.name}</TooltipContent>
                    </Tooltip>
                  );
                })}
              </nav>
            </ScrollArea>

            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    onClick={() => navigate("/settings")}
                    className={dockButtonClass(isSettingsActive)}
                    aria-label="System Settings"
                  />
                }
              >
                <GearSix weight="fill" className="size-5" />
              </TooltipTrigger>
              <TooltipContent side="right">System Settings</TooltipContent>
            </Tooltip>
          </aside>

          {/* Mobile Admin Bottom Dock */}
          <nav className="md:hidden fixed inset-x-0 bottom-0 z-40 flex h-[50px] items-center justify-between gap-1 border-t bg-card px-2">
            <div className="flex flex-1 items-center gap-1 overflow-x-auto px-1 no-scrollbar">
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                onClick={() => navigate("/")}
                className={dockButtonClass(isDashboardActive, "shrink-0")}
                aria-label="Admin Dashboard"
              >
                <SquaresFour weight="fill" className="size-5" />
              </Button>

              {visibleApps.map((app) => {
                const Icon = resolveAppIcon(app.icon);
                const active = currentPath.is(app.href, { exact: false });
                return (
                  <Button
                    key={app.id}
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    onClick={() => navigate(app.href)}
                    className={dockButtonClass(active, "shrink-0")}
                    aria-label={app.name}
                  >
                    <Icon weight="fill" className="size-5" />
                  </Button>
                );
              })}
            </div>

            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              onClick={() => navigate("/settings")}
              className={dockButtonClass(isSettingsActive, "shrink-0")}
              aria-label="System Settings"
            >
              <GearSix weight="fill" className="size-5" />
            </Button>
          </nav>

          <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            <ScrollArea className="min-h-0 flex-1">
              <div className="p-4 md:p-6">
                <div className="mx-auto flex w-full max-w-7xl flex-col gap-5">
                  {notFound ? (
                    <Card className="mx-auto max-w-md text-center shadow-none">
                      <CardHeader>
                        <CardTitle className="text-lg">
                          404 — Page Not Found
                        </CardTitle>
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
              </div>
            </ScrollArea>
          </main>
        </div>
      </div>
    </TooltipProvider>
  );
}
