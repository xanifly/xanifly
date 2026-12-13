import { GearSix, SquaresFour } from "@phosphor-icons/react";
import { navigate, pathname } from "xanix";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { AuthUser } from "@/auth/session";
import { resolveAppIcon, type RegisteredAppEntry } from "@/lib/appRegistry";
import { XaniflyLogo } from "../brand/XaniflyLogo";
import { OrgSwitcher } from "./OrgSwitcher";

type DockBarProps = {
  user: AuthUser;
  apps: RegisteredAppEntry[];
  settingsLabel: string;
  onCreateOrg: () => void;
};

function dockButtonClass(active: boolean, extra?: string) {
  return cn(
    "rounded-md bg-transparent! hover:bg-transparent! dark:hover:bg-transparent! transition-colors duration-150",
    active
      ? "text-blue-600 hover:text-blue-600 dark:text-blue-400 dark:hover:text-blue-400"
      : "text-foreground/55 hover:text-foreground",
    extra,
  );
}

export function DockBar({
  user,
  apps,
  settingsLabel,
  onCreateOrg,
}: DockBarProps) {
  const currentPath = pathname();
  const isDashboardActive = currentPath.is("/");
  const isSettingsActive = currentPath.is("/settings", { exact: false });

  return (
    <>
      {/* Desktop Full-Height 50px Left Dock */}
      <aside className="hidden md:flex sticky top-0 h-screen w-[50px] shrink-0 flex-col items-center justify-between border-r bg-card py-2">
        <div className="flex w-full flex-col items-center gap-2">
          <div className="flex h-[34px] items-center justify-center">
            <button
              type="button"
              onClick={() => navigate("/")}
              className="flex size-8 items-center justify-center rounded-md"
              aria-label={user.type === "admin" ? "Xanifly Admin" : "Xanifly"}
            >
              <XaniflyLogo size="sm" />
            </button>
          </div>

          <ScrollArea className="max-h-[calc(100vh-130px)] w-full">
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
                      aria-label="Dashboard"
                    />
                  }
                >
                  <SquaresFour weight="fill" className="size-5" />
                </TooltipTrigger>
                <TooltipContent side="right">
                  {user.type === "admin" ? "Admin Dashboard" : "Dashboard"}
                </TooltipContent>
              </Tooltip>

              {apps.map((app) => {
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
        </div>

        <div className="flex flex-col items-center gap-1.5">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  onClick={() => navigate("/settings")}
                  className={dockButtonClass(isSettingsActive)}
                  aria-label="Settings"
                />
              }
            >
              <GearSix weight="fill" className="size-5" />
            </TooltipTrigger>
            <TooltipContent side="right">{settingsLabel}</TooltipContent>
          </Tooltip>
          {user.type === "user" && (
            <OrgSwitcher user={user} side="right" onCreateOrg={onCreateOrg} />
          )}
        </div>
      </aside>

      {/* Mobile 50px Bottom Dock */}
      <nav className="md:hidden fixed inset-x-0 bottom-0 z-40 flex h-[50px] items-center justify-between gap-1 border-t bg-card px-2">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="flex size-8 shrink-0 items-center justify-center rounded-md"
          aria-label="Xanifly"
        >
          <XaniflyLogo size="sm" />
        </button>

        <div className="flex flex-1 items-center justify-center gap-1 overflow-x-auto px-2 no-scrollbar">
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            onClick={() => navigate("/")}
            className={dockButtonClass(isDashboardActive, "shrink-0")}
            aria-label="Dashboard"
          >
            <SquaresFour weight="fill" className="size-5" />
          </Button>

          {apps.map((app) => {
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

        <div className="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            onClick={() => navigate("/settings")}
            className={dockButtonClass(isSettingsActive, "shrink-0")}
            aria-label="Settings"
          >
            <GearSix weight="fill" className="size-5" />
          </Button>
          {user.type === "user" && (
            <OrgSwitcher user={user} side="top" onCreateOrg={onCreateOrg} />
          )}
        </div>
      </nav>
    </>
  );
}
