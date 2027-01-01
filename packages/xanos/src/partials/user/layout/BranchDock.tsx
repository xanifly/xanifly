import { useEffect, useMemo, useState } from "react";
import {
  BotMessageSquare,
  Check,
  ChevronRight,
  ChevronsUpDown,
  LayoutDashboard,
  LayoutGrid,
  PhoneCall,
  Settings,
} from "lucide-react";
import {
  GridLayout,
  verticalCompactor,
  type Layout,
  type LayoutItem,
} from "react-grid-layout";
import "react-grid-layout/css/styles.css";
import { navigate, pathname } from "xanix";
import { useSync } from "xansync";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { UserProfileModel } from "xanos/db";
import type { BranchWorkspaceData } from "@/hooks";
import { getRegisteredApps, sortOrgApps } from "@/lib/appRegistry";
import { createPermissionChecker } from "@/lib/permissions";
import { UserOrgSwitcher } from "@/partials/user/layout/UserOrgSwitcher";
import { subscribeDockAction } from "@/partials/user/layout/dockEvents";

type DockPreferences = {
  order: string[];
  hidden: string[];
  dividersAfter: string[];
  sectionLabels: Record<string, string>;
  showTooltips: boolean;
  iconSize: "compact" | "default" | "large";
  displayMode: "dock" | "sidebar";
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

function parsePreferencesObject(rawPreferences: unknown): Record<string, any> {
  if (typeof rawPreferences === "string" && rawPreferences.trim()) {
    try {
      return JSON.parse(rawPreferences) as Record<string, any>;
    } catch {
      return {};
    }
  }
  if (rawPreferences && typeof rawPreferences === "object") {
    return { ...(rawPreferences as Record<string, any>) };
  }
  return {};
}

function readDockPrefs(
  rawPreferences: unknown,
  orgId: number,
): DockPreferences {
  const prefsObj = parsePreferencesObject(rawPreferences);
  const dockMap =
    prefsObj.dock && typeof prefsObj.dock === "object" ? prefsObj.dock : {};
  const entry = dockMap[String(orgId)];
  const rawLabels =
    entry?.sectionLabels && typeof entry.sectionLabels === "object"
      ? (entry.sectionLabels as Record<string, unknown>)
      : {};
  const sectionLabels: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawLabels)) {
    if (typeof v === "string" && v.trim()) sectionLabels[k] = v.trim();
  }
  return {
    order: Array.isArray(entry?.order) ? entry.order.map(String) : [],
    hidden: Array.isArray(entry?.hidden) ? entry.hidden.map(String) : [],
    dividersAfter: Array.isArray(entry?.dividersAfter)
      ? entry.dividersAfter.map(String)
      : [],
    sectionLabels,
    showTooltips:
      typeof entry?.showTooltips === "boolean" ? entry.showTooltips : true,
    iconSize:
      entry?.iconSize === "compact" || entry?.iconSize === "large"
        ? entry.iconSize
        : "default",
    displayMode: entry?.displayMode === "sidebar" ? "sidebar" : "dock",
  };
}

export default function BranchDock({
  userId,
  branchWorkspace,
  branchBaseHref,
  isDashboardActive,
  isSettingsActive,
  settingsLabel,
}: {
  userId: number;
  branchWorkspace: BranchWorkspaceData;
  branchBaseHref: string;
  isDashboardActive: boolean;
  isSettingsActive: boolean;
  settingsLabel: string;
}) {
  const currentPath = pathname();
  const orgId = branchWorkspace.org.id;

  const [appsDrawerOpen, setAppsDrawerOpen] = useState(false);
  const [aiOrbOpen, setAiOrbOpen] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(true);
  const [aiDockMode, setAiDockMode] = useState<"call" | "chat">("chat");
  const AiDockIcon = aiDockMode === "chat" ? BotMessageSquare : PhoneCall;
  const aiDockLabel = aiDockMode === "chat" ? "AI Chat" : "AI Call";

  const toggleAi = () => {
    setAiOrbOpen((prev) => {
      const next = !prev;
      if (!IS_SSR) {
        window.dispatchEvent(
          new CustomEvent("xanifly:ai-toggle", { detail: { open: next } }),
        );
      }
      return next;
    });
  };

  useEffect(() => {
    if (IS_SSR) return;
    const onExternalClose = (e: Event) => {
      const detail = (e as CustomEvent<{ open?: boolean }>).detail;
      if (typeof detail?.open === "boolean") {
        setAiOrbOpen(detail.open);
      }
    };
    window.addEventListener("xanifly:ai-toggle", onExternalClose);
    return () => window.removeEventListener("xanifly:ai-toggle", onExternalClose);
  }, []);

  useEffect(() => {
    if (IS_SSR) return;
    const orgId = branchWorkspace.org.id;
    const loadMode = () => {
      try {
        const raw = window.localStorage.getItem(`xanifly_org_ai_${orgId}`);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            enabled?: boolean;
            dockMode?: string;
          };
          setAiEnabled(parsed.enabled !== false);
          setAiDockMode(parsed.dockMode === "call" ? "call" : "chat");
          return;
        }
      } catch {
        // ignore
      }
      setAiEnabled(true);
      setAiDockMode("chat");
    };
    loadMode();
    const onChange = (e: Event) => {
      const detail = (
        e as CustomEvent<{
          orgId?: number;
          enabled?: boolean;
          dockMode?: string;
        }>
      ).detail;
      if (detail?.orgId === orgId) {
        if (typeof detail.enabled === "boolean") {
          setAiEnabled(detail.enabled);
          if (!detail.enabled) setAiOrbOpen(false);
        }
        setAiDockMode(detail.dockMode === "call" ? "call" : "chat");
      }
    };
    window.addEventListener("xanifly:ai-mode-changed", onChange);
    return () => {
      window.removeEventListener("xanifly:ai-mode-changed", onChange);
    };
  }, [branchWorkspace.org.id]);
  const [editMode, setEditMode] = useState(false);
  const [localPrefs, setLocalPrefs] = useState<DockPreferences>(() =>
    readDockPrefs(branchWorkspace.preferences, orgId),
  );
  const [animateWidth, setAnimateWidth] = useState(false);

  const profileState = useSync(async () => {
    if (!userId) return null;
    try {
      return await UserProfileModel.findOne({ where: { user: userId } });
    } catch {
      return null;
    }
  }, [userId]);

  useEffect(() => {
    const next = readDockPrefs(branchWorkspace.preferences, orgId);
    setLocalPrefs(next);
    if (typeof document !== "undefined") {
      document.cookie = `xanos_dock_mode=${next.displayMode}; path=/; max-age=31536000; SameSite=Lax`;
    }
  }, [branchWorkspace.preferences, orgId]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.cookie = `xanos_dock_mode=${localPrefs.displayMode}; path=/; max-age=31536000; SameSite=Lax`;
    }
  }, [localPrefs.displayMode]);

  useEffect(() => {
    if (profileState.isLoading) return;
    if (profileState.data) {
      setLocalPrefs(readDockPrefs(profileState.data.preferences, orgId));
    }
    const id = requestAnimationFrame(() => setAnimateWidth(true));
    return () => cancelAnimationFrame(id);
  }, [profileState.isLoading, profileState.data, orgId]);

  const prefsLoaded = true;

  const persistDockPrefs = async (next: DockPreferences) => {
    setLocalPrefs(next);
    try {
      const existing = profileState.data;
      const rootPrefs = parsePreferencesObject(existing?.preferences);
      const dockMap =
        rootPrefs.dock && typeof rootPrefs.dock === "object"
          ? { ...rootPrefs.dock }
          : {};
      dockMap[String(orgId)] = next;
      const updatedPreferences = { ...rootPrefs, dock: dockMap };

      if (existing?.id) {
        await UserProfileModel.update({
          where: { id: Number(existing.id) },
          data: { preferences: updatedPreferences },
        });
      } else {
        await UserProfileModel.create({
          data: {
            user: userId,
            preferences: updatedPreferences,
          },
        });
      }
      await profileState.reload();
    } catch {
      toast.add({ title: "Could not save dock preferences.", type: "error" });
    }
  };

  // All installed + permitted apps in default org order
  const baseApps = useMemo(() => {
    const { installedApps, permissions, isOwner, businessType } =
      branchWorkspace.org;
    const installedSet = new Set(installedApps);
    const checker = createPermissionChecker(permissions, {
      isOwner,
      installedApps,
    });
    return sortOrgApps(
      getRegisteredApps("organization").filter(
        (app) => installedSet.has(app.id) && checker.canApp(app.id),
      ),
      businessType,
    );
  }, [branchWorkspace]);

  // Apply user's custom dock order
  const orderedApps = useMemo(() => {
    if (localPrefs.order.length === 0) return baseApps;
    const rank = new Map<string, number>();
    localPrefs.order.forEach((id, idx) => rank.set(id, idx));
    return [...baseApps].sort((a, b) => {
      const ra = rank.has(a.id) ? rank.get(a.id)! : 9999;
      const rb = rank.has(b.id) ? rank.get(b.id)! : 9999;
      return ra - rb;
    });
  }, [baseApps, localPrefs.order]);

  const hiddenSet = useMemo(
    () => new Set(localPrefs.hidden),
    [localPrefs.hidden],
  );
  const dividerSet = useMemo(
    () => new Set(localPrefs.dividersAfter),
    [localPrefs.dividersAfter],
  );

  // Apps visible on the desktop dock
  const dockApps = useMemo(
    () => orderedApps.filter((app) => !hiddenSet.has(app.id)),
    [orderedApps, hiddenSet],
  );

  const isSidebar = localPrefs.displayMode === "sidebar";
  const gridWidth = isSidebar ? 204 : 38;
  const rowHeight = isSidebar ? 16 : 18;

  // Build vertical grid items with real breathing-room divider rows
  const dockLayout = useMemo<LayoutItem[]>(() => {
    const items: LayoutItem[] = [];
    let cursorY = 0;
    for (const app of dockApps) {
      items.push({
        i: app.id,
        x: 0,
        y: cursorY,
        w: 1,
        h: 2,
        isResizable: false,
      });
      cursorY += 2;
      if (dividerSet.has(app.id)) {
        const hasTitle =
          isSidebar && Boolean(localPrefs.sectionLabels[app.id]?.trim());
        items.push({
          i: `__div__:${app.id}`,
          x: 0,
          y: cursorY,
          w: 1,
          h: hasTitle ? 2 : 1,
          isResizable: false,
          isDraggable: false,
        });
        cursorY += hasTitle ? 2 : 1;
      }
    }
    return items;
  }, [dockApps, dividerSet, isSidebar, localPrefs.sectionLabels]);

  const handleDockLayoutCommit = (nextLayout: Layout) => {
    const sorted = [...nextLayout].sort((a, b) => a.y - b.y);
    const sortedVisibleIds: string[] = [];
    const nextDividersAfter: string[] = [];
    const nextSectionLabels: Record<string, string> = {};
    let lastAppId: string | null = null;

    for (const item of sorted) {
      if (item.i.startsWith("__div__:")) {
        const oldAnchorId = item.i.slice("__div__:".length);
        if (lastAppId && !nextDividersAfter.includes(lastAppId)) {
          nextDividersAfter.push(lastAppId);
          const lbl = localPrefs.sectionLabels[oldAnchorId];
          if (lbl) {
            nextSectionLabels[lastAppId] = lbl;
          }
        }
      } else {
        sortedVisibleIds.push(item.i);
        lastAppId = item.i;
      }
    }

    // Do not keep a trailing divider after the very last visible app
    const lastVisibleId = sortedVisibleIds[sortedVisibleIds.length - 1];
    const cleanVisibleDividers = nextDividersAfter.filter(
      (id) => id !== lastVisibleId,
    );
    if (lastVisibleId) delete nextSectionLabels[lastVisibleId];

    // Preserve any dividers/labels belonging to hidden apps
    const visibleSet = new Set(sortedVisibleIds);
    const hiddenDividers = localPrefs.dividersAfter.filter(
      (id) => !visibleSet.has(id),
    );
    for (const hid of hiddenDividers) {
      if (localPrefs.sectionLabels[hid]) {
        nextSectionLabels[hid] = localPrefs.sectionLabels[hid]!;
      }
    }
    const mergedDividers = [...cleanVisibleDividers, ...hiddenDividers];

    const currentVisibleIds = dockApps.map((a) => a.id);
    const orderUnchanged =
      currentVisibleIds.length === sortedVisibleIds.length &&
      currentVisibleIds.every((id, idx) => id === sortedVisibleIds[idx]);
    const dividersUnchanged =
      localPrefs.dividersAfter.length === mergedDividers.length &&
      localPrefs.dividersAfter.every((id, idx) => id === mergedDividers[idx]);
    const labelsUnchanged =
      JSON.stringify(localPrefs.sectionLabels) ===
      JSON.stringify(nextSectionLabels);

    if (orderUnchanged && dividersUnchanged && labelsUnchanged) return;

    const hiddenIds = orderedApps
      .map((a) => a.id)
      .filter((id) => !visibleSet.has(id));
    void persistDockPrefs({
      ...localPrefs,
      order: [...sortedVisibleIds, ...hiddenIds],
      dividersAfter: mergedDividers,
      sectionLabels: nextSectionLabels,
    });
  };

  // Listen to internal Dock ContextMenu actions
  useEffect(() => {
    return subscribeDockAction((action) => {
      if (action.type === "toggle_edit") {
        setEditMode((prev) => !prev);
      } else if (action.type === "hide_app") {
        setLocalPrefs((prev) => {
          if (prev.hidden.includes(action.appId)) return prev;
          const next = { ...prev, hidden: [...prev.hidden, action.appId] };
          void persistDockPrefs(next);
          toast.add({
            title: "Hidden from Dock. Right-click Dock to restore.",
            type: "success",
          });
          return next;
        });
      } else if (action.type === "toggle_divider") {
        setLocalPrefs((prev) => {
          const exists = prev.dividersAfter.includes(action.appId);
          const nextDividers = exists
            ? prev.dividersAfter.filter((id) => id !== action.appId)
            : [...prev.dividersAfter, action.appId];
          const next = { ...prev, dividersAfter: nextDividers };
          void persistDockPrefs(next);
          toast.add({
            title: exists ? "Divider removed." : "Divider added.",
            type: "success",
          });
          return next;
        });
      } else if (action.type === "show_all") {
        if (localPrefs.hidden.length === 0) return;
        void persistDockPrefs({ ...localPrefs, hidden: [] });
        toast.add({ title: "All apps restored to Dock.", type: "success" });
      } else if (action.type === "reset") {
        void persistDockPrefs({
          order: [],
          hidden: [],
          dividersAfter: [],
          sectionLabels: {},
          showTooltips: true,
          iconSize: "default",
          displayMode: "dock",
        });
        setEditMode(false);
        toast.add({ title: "Dock reset to default.", type: "success" });
      } else if (action.type === "prefs_updated") {
        void profileState.reload();
      }
    });
  }, [orgId, profileState.data, localPrefs]);

  const iconSizeClass =
    localPrefs.iconSize === "compact"
      ? "size-4"
      : localPrefs.iconSize === "large"
        ? "size-5.5"
        : "size-5";

  const pinnedMobileApps = useMemo(() => orderedApps.slice(0, 2), [orderedApps]);
  const isAnyAppActive = useMemo(
    () =>
      orderedApps.some((app) =>
        currentPath.is(`${branchBaseHref}/${app.id}`, { exact: false }),
      ),
    [orderedApps, currentPath, branchBaseHref],
  );
  const isUnpinnedAppActive = useMemo(() => {
    const pinnedIds = new Set(pinnedMobileApps.map((a) => a.id));
    return orderedApps.some(
      (app) =>
        !pinnedIds.has(app.id) &&
        currentPath.is(`${branchBaseHref}/${app.id}`, { exact: false }),
    );
  }, [orderedApps, pinnedMobileApps, currentPath, branchBaseHref]);

  const handleMobileNavigate = (href: string) => {
    setAppsDrawerOpen(false);
    navigate(href);
  };

  return (
    <TooltipProvider delay={150}>
      {/* Desktop Left Dock / Expanded Sidebar (right-click anywhere for internal Dock Context Menu) */}
      <aside
        data-dock-context="true"
        className={cn(
          "hidden md:flex h-full shrink-0 flex-col justify-between border-r bg-card py-2",
          animateWidth && "transition-[width] duration-200",
          isSidebar ? "w-56 items-stretch" : "w-[50px] items-center",
        )}
      >
        <ScrollArea className="min-h-0 flex-1 w-full">
          <nav
            className={cn(
              "flex flex-col gap-1.5 py-0.5",
              isSidebar ? "items-stretch px-2.5" : "items-center px-1.5",
            )}
          >
            {editMode &&
              (isSidebar ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setEditMode(false)}
                  className="mb-1 w-full justify-center gap-1.5 rounded-lg"
                >
                  <Check className="size-4" />
                  Done Editing
                </Button>
              ) : (
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        type="button"
                        size="icon-sm"
                        onClick={() => setEditMode(false)}
                        className="mb-1 rounded-lg"
                        aria-label="Done editing dock"
                      />
                    }
                  >
                    <Check className="size-4" />
                  </TooltipTrigger>
                  <TooltipContent side="right">Done editing dock</TooltipContent>
                </Tooltip>
              ))}

            {isSidebar ? (
              <button
                type="button"
                onClick={() => navigate(branchBaseHref)}
                className={cn(
                  "flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm font-medium transition-colors",
                  isDashboardActive
                    ? "bg-primary/10 text-primary"
                    : "text-foreground/75 hover:bg-muted hover:text-foreground",
                )}
              >
                <LayoutDashboard className={cn(iconSizeClass, "shrink-0")} />
                <span className="truncate">Dashboard</span>
              </button>
            ) : (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-lg"
                      onClick={() => navigate(branchBaseHref)}
                      className={dockButtonClass(isDashboardActive)}
                      aria-label="Dashboard"
                    />
                  }
                >
                  <LayoutDashboard className="size-5" />
                </TooltipTrigger>
                <TooltipContent side="right">Dashboard</TooltipContent>
              </Tooltip>
            )}

            {!prefsLoaded ? (
              <div
                className={cn(
                  "flex flex-col gap-1.5 py-0.5",
                  isSidebar ? "items-stretch" : "items-center",
                )}
              >
                {baseApps.map((app) => (
                  <div
                    key={app.id}
                    className={cn(
                      "animate-pulse rounded-lg bg-muted/60",
                      isSidebar ? "h-9 w-full" : "size-9",
                    )}
                  />
                ))}
              </div>
            ) : (
              dockApps.length > 0 && (
                <div
                  className={cn(
                    "xanos-dock-rgl",
                    isSidebar ? "w-[204px]" : "w-[38px]",
                  )}
                >
                  <GridLayout
                    width={gridWidth}
                    layout={dockLayout}
                    gridConfig={{
                      cols: 1,
                      rowHeight,
                      margin: [0, 4],
                      containerPadding: [0, 0],
                    }}
                    dragConfig={{
                      enabled: editMode,
                      bounded: true,
                    }}
                    resizeConfig={{
                      enabled: false,
                    }}
                    compactor={verticalCompactor}
                    onDragStop={(nextLayout) =>
                      handleDockLayoutCommit(nextLayout)
                    }
                  >
                    {dockLayout.flatMap((slot) => {
                      if (slot.i.startsWith("__div__:")) {
                        const divAppId = slot.i.slice("__div__:".length);
                        const sectionTitle =
                          localPrefs.sectionLabels[divAppId] ?? "";
                        return [
                          <div
                            key={slot.i}
                            className={cn(
                              "pointer-events-none flex",
                              isSidebar && sectionTitle
                                ? "items-end pb-1.5 pt-3"
                                : "items-center",
                            )}
                          >
                            {isSidebar && sectionTitle ? (
                              <span className="truncate px-2.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                                {sectionTitle}
                              </span>
                            ) : (
                              <span
                                aria-hidden
                                className={cn(
                                  "h-px w-full bg-border",
                                  isSidebar ? "mx-0" : "mx-1",
                                )}
                              />
                            )}
                          </div>,
                        ];
                      }
                      const app = dockApps.find((a) => a.id === slot.i);
                      if (!app) return [];
                      const Icon = app.icon;
                      const appHref = `${branchBaseHref}/${app.id}`;
                      const active = currentPath.is(appHref, { exact: false });

                      return [
                        <div
                          key={app.id}
                          data-dock-app={app.id}
                          className={cn(
                            "relative flex items-center rounded-lg transition-colors",
                            isSidebar ? "justify-start" : "justify-center",
                            editMode &&
                              "cursor-grab border border-dashed border-primary/45 bg-background/80 active:cursor-grabbing",
                          )}
                        >
                          {isSidebar ? (
                            <button
                              type="button"
                              onClick={() => {
                                if (editMode) return;
                                navigate(appHref);
                              }}
                              className={cn(
                                "flex h-full w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm font-medium transition-colors",
                                active
                                  ? "bg-primary/10 text-primary"
                                  : "text-foreground/75 hover:bg-muted hover:text-foreground",
                              )}
                            >
                              <Icon className={cn(iconSizeClass, "shrink-0")} />
                              <span className="truncate">{app.name}</span>
                            </button>
                          ) : (
                            <Tooltip
                              open={localPrefs.showTooltips ? undefined : false}
                            >
                              <TooltipTrigger
                                render={
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-lg"
                                    onClick={() => {
                                      if (editMode) return;
                                      navigate(appHref);
                                    }}
                                    className={dockButtonClass(active)}
                                    aria-label={app.name}
                                  />
                                }
                              >
                                <Icon className={iconSizeClass} />
                              </TooltipTrigger>
                              <TooltipContent side="right">
                                {editMode
                                  ? `Drag to reorder ${app.name}`
                                  : app.name}
                              </TooltipContent>
                            </Tooltip>
                          )}
                        </div>,
                      ];
                    })}
                  </GridLayout>
                </div>
              )
            )}
          </nav>
        </ScrollArea>

        <div
          className={cn(
            "flex flex-col gap-1.5 border-t pt-2",
            isSidebar ? "items-stretch px-2.5" : "items-center border-t-0 pt-0",
          )}
        >
          {isSidebar ? (
            <>
              {aiEnabled && (
                <button
                  type="button"
                  onClick={toggleAi}
                  className={cn(
                    "flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm font-medium transition-colors",
                    aiOrbOpen
                      ? "bg-blue-500/15 text-blue-600 dark:text-blue-400"
                      : "text-foreground/75 hover:bg-muted hover:text-foreground",
                  )}
                >
                  <AiDockIcon
                    className={cn(
                      iconSizeClass,
                      "shrink-0",
                      aiOrbOpen && "text-blue-500",
                    )}
                  />
                  <span className="truncate">Ask AI</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => navigate(`${branchBaseHref}/settings`)}
                className={cn(
                  "flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm font-medium transition-colors",
                  isSettingsActive
                    ? "bg-primary/10 text-primary"
                    : "text-foreground/75 hover:bg-muted hover:text-foreground",
                )}
              >
                <Settings className={cn(iconSizeClass, "shrink-0")} />
                <span className="truncate">{settingsLabel}</span>
              </button>

              <div className="flex items-center gap-2.5 rounded-xl border bg-muted/25 px-2 py-2 transition-colors hover:bg-muted/50">
                <UserOrgSwitcher
                  userId={userId}
                  activeOrg={branchWorkspace.org}
                  side="right"
                  onCreateOrg={() => navigate("/create-org")}
                  triggerClassName="size-8 shrink-0 rounded-full ring-0"
                  avatarClassName="size-8"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold leading-tight text-foreground">
                    {branchWorkspace.org.name}
                  </div>
                  <div className="truncate text-[10px] text-muted-foreground">
                    {branchWorkspace.branch.name}
                  </div>
                </div>
                <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground/60" />
              </div>
            </>
          ) : (
            <>
              {aiEnabled && (
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-lg"
                        onClick={toggleAi}
                        className={dockButtonClass(aiOrbOpen)}
                        aria-label={aiDockLabel}
                      />
                    }
                  >
                    <AiDockIcon className={cn("size-5", aiOrbOpen && "text-blue-500")} />
                  </TooltipTrigger>
                  <TooltipContent side="right">{aiDockLabel}</TooltipContent>
                </Tooltip>
              )}

              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-lg"
                      onClick={() => navigate(`${branchBaseHref}/settings`)}
                      className={dockButtonClass(isSettingsActive)}
                      aria-label="Settings"
                    />
                  }
                >
                  <Settings className="size-5" />
                </TooltipTrigger>
                <TooltipContent side="right">{settingsLabel}</TooltipContent>
              </Tooltip>

              <UserOrgSwitcher
                userId={userId}
                activeOrg={branchWorkspace.org}
                side="right"
                onCreateOrg={() => navigate("/create-org")}
              />
            </>
          )}
        </div>
      </aside>

      {/* Theme-matched placeholder & vertical-axis lock for smooth dock dragging */}
      <style>{`
        .xanos-dock-rgl .react-grid-item {
          left: 0 !important;
          right: 0 !important;
          width: 100% !important;
        }
        .xanos-dock-rgl .react-grid-item.react-grid-placeholder {
          background: color-mix(in oklab, var(--primary) 15%, transparent) !important;
          border: 1.5px dashed color-mix(in oklab, var(--primary) 55%, transparent) !important;
          border-radius: 0.5rem !important;
          opacity: 1 !important;
        }
        .xanos-dock-rgl .react-grid-item.react-draggable-dragging {
          z-index: 40 !important;
          box-shadow: 0 8px 20px -4px rgb(0 0 0 / 0.22) !important;
        }
      `}</style>

      {/* Mobile Bottom Dock (only shown inside /[org]/[branch]) */}
      <nav className="md:hidden fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t bg-card px-2 shadow-sm">
        <Button
          type="button"
          variant="ghost"
          size="icon-lg"
          onClick={() => navigate(branchBaseHref)}
          className={dockButtonClass(
            isDashboardActive,
            "size-11 shrink-0 rounded-xl",
          )}
          aria-label="Dashboard"
        >
          <LayoutDashboard className="size-5" />
        </Button>

        {pinnedMobileApps.map((app) => {
          const Icon = app.icon;
          const appHref = `${branchBaseHref}/${app.id}`;
          const active = currentPath.is(appHref, { exact: false });
          return (
            <Button
              key={app.id}
              type="button"
              variant="ghost"
              size="icon-lg"
              onClick={() => navigate(appHref)}
              className={dockButtonClass(active, "size-11 shrink-0 rounded-xl")}
              aria-label={app.name}
            >
              <Icon className="size-5" />
            </Button>
          );
        })}

        <Button
          type="button"
          variant="ghost"
          size="icon-lg"
          onClick={() => setAppsDrawerOpen(true)}
          className={dockButtonClass(
            appsDrawerOpen || (isAnyAppActive && isUnpinnedAppActive),
            "size-11 shrink-0 rounded-xl",
          )}
          aria-label="All Apps"
        >
          <LayoutGrid className="size-5" />
        </Button>

        {aiEnabled && (
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            onClick={toggleAi}
            className={dockButtonClass(
              aiOrbOpen,
              "size-11 shrink-0 rounded-xl",
            )}
            aria-label={aiDockLabel}
          >
            <AiDockIcon className={cn("size-5", aiOrbOpen && "text-blue-500")} />
          </Button>
        )}

        <Button
          type="button"
          variant="ghost"
          size="icon-lg"
          onClick={() => navigate(`${branchBaseHref}/settings`)}
          className={dockButtonClass(
            isSettingsActive,
            "size-11 shrink-0 rounded-xl",
          )}
          aria-label="Settings"
        >
          <Settings className="size-5" />
        </Button>

        <UserOrgSwitcher
          userId={userId}
          activeOrg={branchWorkspace.org}
          side="top"
          onCreateOrg={() => navigate("/create-org")}
          triggerClassName="size-9"
          avatarClassName="size-9"
        />
      </nav>

      {/* Mobile Left Apps Drawer */}
      <Sheet open={appsDrawerOpen} onOpenChange={setAppsDrawerOpen}>
        <SheetContent
          side="left"
          className="md:hidden flex w-72 max-w-[82vw] flex-col gap-0 p-0"
        >
          <SheetHeader className="border-b px-4 py-4 pr-12 text-left">
            <SheetTitle className="truncate text-base">
              {branchWorkspace.org.name}
            </SheetTitle>
            <SheetDescription className="truncate text-xs">
              {branchWorkspace.branch.name} · All Apps
            </SheetDescription>
          </SheetHeader>

          <ScrollArea className="min-h-0 flex-1">
            <div className="flex flex-col gap-1 p-3">
              <button
                type="button"
                onClick={() => handleMobileNavigate(branchBaseHref)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors",
                  isDashboardActive
                    ? "bg-primary/10 text-primary"
                    : "text-foreground hover:bg-muted",
                )}
              >
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-lg",
                    isDashboardActive
                      ? "bg-primary/15 text-primary"
                      : "bg-muted text-foreground/75",
                  )}
                >
                  <LayoutDashboard className="size-4" />
                </span>
                <span className="flex-1 truncate">Dashboard</span>
                <ChevronRight className="size-4 text-muted-foreground/50" />
              </button>

              {orderedApps.length > 0 && (
                <>
                  <div className="mt-3 mb-1 px-3 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    Apps
                  </div>
                  {orderedApps.map((app) => {
                    const Icon = app.icon;
                    const appHref = `${branchBaseHref}/${app.id}`;
                    const active = currentPath.is(appHref, { exact: false });
                    return (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() => handleMobileNavigate(appHref)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors",
                          active
                            ? "bg-primary/10 text-primary"
                            : "text-foreground hover:bg-muted",
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-8 shrink-0 items-center justify-center rounded-lg",
                            active
                              ? "bg-primary/15 text-primary"
                              : "bg-muted text-foreground/75",
                          )}
                        >
                          <Icon className="size-4" />
                        </span>
                        <span className="flex-1 truncate">{app.name}</span>
                        <ChevronRight className="size-4 text-muted-foreground/50" />
                      </button>
                    );
                  })}
                </>
              )}
            </div>
          </ScrollArea>

          <div className="border-t p-3">
            <button
              type="button"
              onClick={() => handleMobileNavigate(`${branchBaseHref}/settings`)}
              className={cn(
                "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors",
                isSettingsActive
                  ? "bg-primary/10 text-primary"
                  : "text-foreground hover:bg-muted",
              )}
            >
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-lg",
                  isSettingsActive
                    ? "bg-primary/15 text-primary"
                    : "bg-muted text-foreground/75",
                )}
              >
                <Settings className="size-4" />
              </span>
              <span className="flex-1 truncate">{settingsLabel}</span>
              <ChevronRight className="size-4 text-muted-foreground/50" />
            </button>
          </div>
        </SheetContent>
      </Sheet>
    </TooltipProvider>
  );
}
