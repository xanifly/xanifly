import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Info,
  LayoutDashboard,
  Minus,
  MoveVertical,
  RefreshCw,
  RotateCcw,
  Settings,
} from "lucide-react";
import { navigate, pathname } from "xanix";
import { toast } from "@/components/ui/toast";
import { Drawer } from "@/components/layout/DrawerHost";
import type { BranchWorkspaceData } from "@/hooks";
import { getRegisteredApps } from "@/lib/appRegistry";
import { createPermissionChecker } from "@/lib/permissions";
import { orgBranchHref } from "@/lib/utils";
import { dispatchDockAction } from "@/partials/user/layout/dockEvents";
import type { AppContextMenuItem } from "@/types";

type MenuActionItem = {
  kind: "item";
  label: string;
  icon?: ComponentType<{ className?: string }>;
  onSelect: () => void;
};

type MenuSeparator = { kind: "separator" };
type MenuEntry = MenuActionItem | MenuSeparator;

function shouldAllowBrowserDefaultMenu(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (
    target.closest(
      'input, textarea, [contenteditable="true"], [contenteditable=""]',
    )
  ) {
    return true;
  }
  const selection = window.getSelection?.();
  if (selection && selection.toString().trim().length > 0) {
    return true;
  }
  return false;
}

function buildAppConfigItems({
  items,
  appId,
  branchBaseHref,
  checker,
}: {
  items: readonly AppContextMenuItem[] | undefined;
  appId: string;
  branchBaseHref: string;
  checker: ReturnType<typeof createPermissionChecker>;
}): MenuEntry[] {
  if (!items || items.length === 0) return [];
  const entries: MenuEntry[] = [];
  for (const item of items) {
    if (item.permission && !checker.has(`${appId}:${item.permission}`)) {
      continue;
    }
    if (item.separatorBefore && entries.length > 0) {
      entries.push({ kind: "separator" });
    }
    entries.push({
      kind: "item",
      label: item.label,
      icon: item.icon,
      onSelect: () => {
        if (item.drawer) {
          Drawer.open(item.drawer, {});
          return;
        }
        if (item.href) {
          const rel = item.href.startsWith("/") ? item.href : `/${item.href}`;
          navigate(`${branchBaseHref}/${appId}${rel}`);
        }
      },
    });
  }
  return entries;
}

/**
 * Internal global context menu host for XanOS.
 * Intentionally NOT exported from `xanos` — apps declare items via `config.contextMenu`.
 */
export function ContextMenuHost({
  branchWorkspace,
}: {
  branchWorkspace: BranchWorkspaceData | null;
}) {
  const currentPath = pathname();
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [menuState, setMenuState] = useState<{
    x: number;
    y: number;
    entries: MenuEntry[];
  } | null>(null);

  const registeredApps = useMemo(() => getRegisteredApps("organization"), []);
  const appMap = useMemo(
    () => new Map(registeredApps.map((a) => [a.id, a])),
    [registeredApps],
  );

  const branchBaseHref = branchWorkspace
    ? orgBranchHref(branchWorkspace.org.oid, branchWorkspace.branch.bid)
    : "";

  const checker = useMemo(() => {
    if (!branchWorkspace) return null;
    return createPermissionChecker(branchWorkspace.org.permissions, {
      isOwner: branchWorkspace.org.isOwner,
      installedApps: branchWorkspace.org.installedApps,
    });
  }, [branchWorkspace]);

  useEffect(() => {
    const close = () => setMenuState(null);

    const onContextMenu = (e: MouseEvent) => {
      if (e.defaultPrevented) return;
      if (shouldAllowBrowserDefaultMenu(e.target)) return;

      const el = e.target instanceof Element ? e.target : null;
      if (el?.closest('[data-custom-contextmenu="true"]')) return;

      if (!branchWorkspace || !checker) return;

      const entries: MenuEntry[] = [];
      const dockAppEl = el?.closest("[data-dock-app]");
      const dockEl = el?.closest("[data-dock-context]");

      // 1. Right-click on a Dock App Icon
      if (dockAppEl) {
        const appId = dockAppEl.getAttribute("data-dock-app") ?? "";
        const app = appMap.get(appId);
        if (app) {
          const appHref = `${branchBaseHref}/${app.id}`;
          entries.push(
            {
              kind: "item",
              label: `Open ${app.name}`,
              icon: app.icon,
              onSelect: () => navigate(appHref),
            },
            {
              kind: "item",
              label: "Open in New Tab",
              icon: ExternalLink,
              onSelect: () => window.open(appHref, "_blank", "noopener"),
            },
          );

          const cfgItems = buildAppConfigItems({
            items: app.contextMenu,
            appId: app.id,
            branchBaseHref,
            checker,
          });
          if (cfgItems.length > 0) {
            entries.push({ kind: "separator" }, ...cfgItems);
          }

          entries.push(
            { kind: "separator" },
            {
              kind: "item",
              label: "Toggle Divider Below",
              icon: Minus,
              onSelect: () =>
                dispatchDockAction({ type: "toggle_divider", appId }),
            },
            {
              kind: "item",
              label: "Hide from Dock",
              icon: EyeOff,
              onSelect: () => dispatchDockAction({ type: "hide_app", appId }),
            },
            {
              kind: "item",
              label: "Edit Dock",
              icon: MoveVertical,
              onSelect: () => dispatchDockAction({ type: "toggle_edit" }),
            },
            {
              kind: "item",
              label: "Dock Settings",
              icon: Settings,
              onSelect: () => navigate(`${branchBaseHref}/settings/dock`),
            },
          );

          if (branchWorkspace.org.isOwner) {
            entries.push(
              { kind: "separator" },
              {
                kind: "item",
                label: "App Details",
                icon: Info,
                onSelect: () =>
                  navigate(
                    `${branchBaseHref}/settings/apps/${encodeURIComponent(app.id)}`,
                  ),
              },
            );
          }
        }
      } else if (dockEl) {
        // 2. Right-click on empty Dock space
        entries.push(
          {
            kind: "item",
            label: "Edit Dock",
            icon: MoveVertical,
            onSelect: () => dispatchDockAction({ type: "toggle_edit" }),
          },
          {
            kind: "item",
            label: "Show Hidden Apps",
            icon: Eye,
            onSelect: () => dispatchDockAction({ type: "show_all" }),
          },
          { kind: "separator" },
          {
            kind: "item",
            label: "Reset Dock",
            icon: RotateCcw,
            onSelect: () => dispatchDockAction({ type: "reset" }),
          },
          {
            kind: "item",
            label: "Dock Settings",
            icon: Settings,
            onSelect: () => navigate(`${branchBaseHref}/settings/dock`),
          },
        );
      } else {
        // 3. Inside an active app (or anywhere else inside the workspace)
        const activeApp = registeredApps.find((app) =>
          currentPath.is(`${branchBaseHref}/${app.id}`, { exact: false }),
        );

        if (activeApp) {
          const cfgItems = buildAppConfigItems({
            items: activeApp.contextMenu,
            appId: activeApp.id,
            branchBaseHref,
            checker,
          });
          if (cfgItems.length > 0) {
            entries.push(...cfgItems, { kind: "separator" });
          }
        }

        entries.push(
          {
            kind: "item",
            label: "Back",
            icon: ArrowLeft,
            onSelect: () => window.history.back(),
          },
          {
            kind: "item",
            label: "Forward",
            icon: ArrowRight,
            onSelect: () => window.history.forward(),
          },
          {
            kind: "item",
            label: "Reload Page",
            icon: RefreshCw,
            onSelect: () => window.location.reload(),
          },
          {
            kind: "item",
            label: "Copy Link",
            icon: Copy,
            onSelect: () => {
              void navigator.clipboard?.writeText(window.location.href);
              toast.add({ title: "Link copied.", type: "success" });
            },
          },
          { kind: "separator" },
          {
            kind: "item",
            label: "Dashboard",
            icon: LayoutDashboard,
            onSelect: () => navigate(branchBaseHref),
          },
        );
      }

      if (entries.length === 0) return;

      e.preventDefault();

      // Clamp position within viewport
      const menuWidth = 220;
      const estimatedHeight = entries.length * 34 + 16;
      const x = Math.min(e.clientX, window.innerWidth - menuWidth - 8);
      const y = Math.min(e.clientY, window.innerHeight - estimatedHeight - 8);

      setMenuState({
        x: Math.max(8, x),
        y: Math.max(8, y),
        entries,
      });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && menuRef.current.contains(e.target as Node)) return;
      close();
    };

    window.addEventListener("contextmenu", onContextMenu);
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);

    return () => {
      window.removeEventListener("contextmenu", onContextMenu);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [branchWorkspace, branchBaseHref, checker, appMap, registeredApps, currentPath]);

  if (!menuState) return null;

  return (
    <div
      ref={menuRef}
      role="menu"
      style={{ left: menuState.x, top: menuState.y }}
      className="fixed z-[120] min-w-[210px] overflow-hidden rounded-xl border bg-popover p-1.5 text-popover-foreground shadow-xl ring-1 ring-foreground/5 dark:ring-foreground/10"
    >
      {menuState.entries.map((entry, idx) => {
        if (entry.kind === "separator") {
          return (
            <div key={`sep-${idx}`} className="my-1 h-px bg-border" />
          );
        }
        const Icon = entry.icon;
        return (
          <button
            key={`${entry.label}-${idx}`}
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuState(null);
              entry.onSelect();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            {Icon && (
              <Icon className="size-3.5 shrink-0 text-muted-foreground" />
            )}
            <span className="truncate">{entry.label}</span>
          </button>
        );
      })}
    </div>
  );
}
