import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  LayoutGrid,
  Loader2,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import { Draggable, Droppable, XandripProvider } from "xandrip";
import { useSync } from "xansync";
import { Auth } from "@/auth/session";
import { UserProfileModel } from "xanos/db";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { BranchDashboardSkeleton } from "@/skeleton/user/BranchDashboardSkeleton";
import { useUserBranchWorkspace } from "@/hooks";
import { getRegisteredApps, sortOrgApps } from "@/lib/appRegistry";
import { createPermissionChecker } from "@/lib/permissions";
import type {
  AppConfig,
  AppWidgetConfig,
  AppWidgetContext,
  AppWidgetSize,
} from "@/types/app";

type DashboardPrefs = {
  hidden: string[];
  order: string[];
};

type ResolvedWidget = {
  fullId: string;
  app: AppConfig;
  widget: AppWidgetConfig;
};

function toYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function sizeToColSpan(size?: AppWidgetSize): string {
  switch (size) {
    case "1/4":
      return "col-span-1 sm:col-span-1 lg:col-span-3";
    case "1/3":
      return "col-span-1 sm:col-span-2 lg:col-span-4";
    case "1/2":
      return "col-span-1 sm:col-span-2 lg:col-span-6";
    case "2/3":
      return "col-span-1 sm:col-span-2 lg:col-span-8";
    case "full":
      return "col-span-1 sm:col-span-2 lg:col-span-12";
    default:
      return "col-span-1 sm:col-span-1 lg:col-span-3";
  }
}

function parsePreferences(raw: unknown): Record<string, any> {
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }
  return typeof raw === "object" ? (raw as Record<string, any>) : {};
}

export default function BranchDashboardPage() {
  const user = Auth.data();
  const userId = user?.id ?? 0;
  const workspace = useUserBranchWorkspace();

  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number } | null>(null);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [optimisticOrder, setOptimisticOrder] = useState<string[] | null>(null);

  // Close context menu on outside click / scroll / Escape
  useEffect(() => {
    if (!ctxMenu) return;
    const close = () => setCtxMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCtxMenu(null);
    };
    window.addEventListener("click", close);
    window.addEventListener("scroll", close, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [ctxMenu]);

  const orgId = workspace?.org.id ?? 0;

  const profileState = useSync(async () => {
    if (!userId) return null;
    try {
      return await UserProfileModel.findOne({ where: { user: userId } });
    } catch {
      return null;
    }
  }, [userId]);

  const allPrefs = useMemo(
    () => parsePreferences(profileState.data?.preferences),
    [profileState.data?.preferences],
  );

  const savedOrgPrefs: DashboardPrefs = useMemo(() => {
    const raw = allPrefs?.dashboards?.[String(orgId)];
    return {
      hidden: Array.isArray(raw?.hidden) ? (raw.hidden as string[]) : [],
      order: Array.isArray(raw?.order) ? (raw.order as string[]) : [],
    };
  }, [allPrefs, orgId]);

  const [draftHidden, setDraftHidden] = useState<string[]>([]);
  const [draftOrder, setDraftOrder] = useState<string[]>([]);

  useEffect(() => {
    if (customizeOpen) {
      setDraftHidden(savedOrgPrefs.hidden);
      setDraftOrder(savedOrgPrefs.order);
    }
  }, [customizeOpen, savedOrgPrefs]);

  if (!workspace) {
    return <BranchDashboardSkeleton />;
  }

  const { org, branch, branches } = workspace;
  const isOwner = Boolean(org.isOwner);
  const allowedBranches = isOwner
    ? branches
    : branches.filter((b) => b.id === branch.id);

  const checker = createPermissionChecker(org.permissions, {
    isOwner: org.isOwner,
    installedApps: org.installedApps,
  });

  const apps = sortOrgApps(
    getRegisteredApps("organization").filter(
      (app) => org.installedApps.includes(app.id) && checker.canApp(app.id),
    ),
    org.businessType,
  );

  const availableWidgets: ResolvedWidget[] = [];
  for (const app of apps) {
    for (const widget of app.widgets ?? []) {
      if (
        widget.permission &&
        !checker.has(`${app.id}.${widget.permission}`)
      ) {
        continue;
      }
      availableWidgets.push({
        fullId: `${app.id}:${widget.id}`,
        app,
        widget,
      });
    }
  }

  const activeOrder = customizeOpen
    ? draftOrder
    : (optimisticOrder ?? savedOrgPrefs.order);
  const hiddenSet = new Set(customizeOpen ? draftHidden : savedOrgPrefs.hidden);

  const sortedWidgets = [...availableWidgets].sort((a, b) => {
    const idxA = activeOrder.indexOf(a.fullId);
    const idxB = activeOrder.indexOf(b.fullId);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return (a.widget.order ?? 100) - (b.widget.order ?? 100);
  });

  const visibleWidgets = sortedWidgets.filter((item) => {
    if (hiddenSet.has(item.fullId)) return false;
    if (
      item.widget.defaultEnabled === false &&
      !activeOrder.includes(item.fullId)
    ) {
      return false;
    }
    return true;
  });

  const today = toYmd(new Date());
  const widgetContext: AppWidgetContext = {
    orgId: org.id,
    branchId: isOwner ? null : branch.id,
    allowedBranchIds: isOwner ? undefined : allowedBranches.map((b) => b.id),
    currency: org.currency || "BDT",
    dateRange: { preset: "today", from: today, to: today },
  };

  const persistPrefs = async (next: DashboardPrefs, silent = false) => {
    if (!userId) return;
    setSavingPrefs(true);
    try {
      const updatedPreferences = {
        ...allPrefs,
        dashboards: {
          ...(allPrefs.dashboards && typeof allPrefs.dashboards === "object"
            ? allPrefs.dashboards
            : {}),
          [String(orgId)]: next,
        },
      };
      if (profileState.data?.id) {
        await UserProfileModel.update({
          where: { id: Number(profileState.data.id) },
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
      setOptimisticOrder(null);
      if (!silent) {
        toast.add({ title: "Dashboard layout saved.", type: "success" });
        setCustomizeOpen(false);
      }
    } catch (err: any) {
      setOptimisticOrder(null);
      toast.add({
        title: err?.message || "Failed to save dashboard layout.",
        type: "error",
      });
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleToggleDraft = (fullId: string, enabled: boolean) => {
    setDraftHidden((prev) =>
      enabled
        ? prev.filter((id) => id !== fullId)
        : [...new Set([...prev, fullId])],
    );
    setDraftOrder((prev) => {
      const base = prev.length > 0 ? prev : sortedWidgets.map((w) => w.fullId);
      return base.includes(fullId) ? base : [...base, fullId];
    });
  };

  const handleMoveDraft = (fullId: string, direction: -1 | 1) => {
    const base =
      draftOrder.length > 0
        ? [...draftOrder]
        : sortedWidgets.map((w) => w.fullId);
    for (const w of sortedWidgets) {
      if (!base.includes(w.fullId)) base.push(w.fullId);
    }
    const idx = base.indexOf(fullId);
    const target = idx + direction;
    if (idx < 0 || target < 0 || target >= base.length) return;
    [base[idx], base[target]] = [base[target]!, base[idx]!];
    setDraftOrder(base);
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    if (availableWidgets.length === 0) return;
    e.preventDefault();
    const menuWidth = 210;
    const menuHeight = 96;
    const x = Math.min(e.clientX, window.innerWidth - menuWidth - 8);
    const y = Math.min(e.clientY, window.innerHeight - menuHeight - 8);
    setCtxMenu({ x: Math.max(8, x), y: Math.max(8, y) });
  };

  const handleDrop = ({
    source,
    target,
  }: {
    source: { id: string; index: number };
    target: { id: string; index: number } | null;
  }) => {
    if (!target || source.id !== target.id || source.index === target.index) {
      return;
    }

    if (source.id === "dashboard-grid") {
      const currentVisible = visibleWidgets.map((w) => w.fullId);
      const [moved] = currentVisible.splice(source.index, 1);
      if (!moved) return;
      currentVisible.splice(target.index, 0, moved);

      // Keep hidden widgets in order after visible ones
      const hiddenIds = sortedWidgets
        .map((w) => w.fullId)
        .filter((id) => !currentVisible.includes(id));
      const nextOrder = [...currentVisible, ...hiddenIds];
      setOptimisticOrder(nextOrder);
      void persistPrefs({ hidden: savedOrgPrefs.hidden, order: nextOrder }, true);
      return;
    }

    if (source.id === "dashboard-drawer") {
      const base = sortedWidgets.map((w) => w.fullId);
      const [moved] = base.splice(source.index, 1);
      if (!moved) return;
      base.splice(target.index, 0, moved);
      setDraftOrder(base);
    }
  };

  return (
    <XandripProvider
      onDrop={handleDrop}
      canDrop={({ source, target }) => Boolean(target && source.id === target.id)}
      getActiveItemProps={() => ({
        style: {
          opacity: 0.94,
          boxShadow: "0 16px 36px rgba(0, 0, 0, 0.22)",
          cursor: "grabbing",
        },
      })}
      getPlaceholderProps={() => ({
        className:
          "rounded-xl border-2 border-dashed border-primary/40 bg-primary/5",
      })}
    >
      <div
        className="h-full min-h-0 w-full overflow-y-auto px-4 py-4 pb-24 md:px-6 md:py-5 md:pb-8"
        onContextMenu={handleContextMenu}
      >
        {availableWidgets.length === 0 ? (
          <Card className="border-dashed shadow-none">
            <CardContent className="flex flex-col items-center justify-center gap-2 py-14 text-center">
              <LayoutGrid className="size-6 text-muted-foreground/60" />
              <p className="text-sm font-medium">
                No dashboard widgets available
              </p>
              <p className="text-xs text-muted-foreground">
                Enable apps in Organization Settings to see widgets on your
                dashboard.
              </p>
            </CardContent>
          </Card>
        ) : visibleWidgets.length === 0 ? (
          <Card className="border-dashed shadow-none">
            <CardContent className="flex flex-col items-center justify-center gap-2 py-14 text-center">
              <LayoutGrid className="size-6 text-muted-foreground/60" />
              <p className="text-sm font-medium">
                All dashboard widgets are hidden
              </p>
              <p className="text-xs text-muted-foreground">
                Right-click anywhere to customize your dashboard widgets.
              </p>
              <Button
                size="sm"
                variant="outline"
                className="mt-2"
                onClick={() => setCustomizeOpen(true)}
              >
                <SlidersHorizontal className="mr-1.5 size-3.5" />
                Customize Dashboard
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Droppable
            id="dashboard-grid"
            data={visibleWidgets}
            className="grid w-full grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-12"
          >
            {visibleWidgets.map(({ fullId, widget }) => {
              const WidgetComponent = widget.component;
              return (
                <Draggable
                  key={fullId}
                  id={fullId}
                  data={{ fullId }}
                  className={`${sizeToColSpan(widget.size)} cursor-grab select-none rounded-xl active:cursor-grabbing`}
                >
                  <WidgetComponent context={widgetContext} />
                </Draggable>
              );
            })}
          </Droppable>
        )}

        {/* Right-click Context Menu */}
        {ctxMenu && (
          <div
            style={{ left: ctxMenu.x, top: ctxMenu.y }}
            className="fixed z-50 w-52 overflow-hidden rounded-lg border bg-popover p-1 text-popover-foreground shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                setCtxMenu(null);
                setCustomizeOpen(true);
              }}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium hover:bg-muted"
            >
              <SlidersHorizontal className="size-3.5 text-muted-foreground" />
              Customize Dashboard
            </button>
            <button
              type="button"
              onClick={() => {
                setCtxMenu(null);
                setOptimisticOrder(null);
                void persistPrefs({ hidden: [], order: [] });
              }}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <RotateCcw className="size-3.5" />
              Reset Default Layout
            </button>
          </div>
        )}

        {/* Customize Dashboard Drawer */}
        <Sheet open={customizeOpen} onOpenChange={setCustomizeOpen}>
          <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
            <SheetHeader className="border-b px-6 py-4">
              <SheetTitle>Customize Dashboard</SheetTitle>
              <SheetDescription>
                Toggle widgets on or off and drag to arrange their order for{" "}
                {org.name}. Saved to your user profile.
              </SheetDescription>
            </SheetHeader>

            <ScrollArea className="min-h-0 flex-1 px-6">
              <Droppable
                id="dashboard-drawer"
                data={sortedWidgets}
                className="divide-y py-2"
              >
                {sortedWidgets.map((item, idx) => {
                  const isEnabled =
                    !draftHidden.includes(item.fullId) &&
                    !(
                      item.widget.defaultEnabled === false &&
                      !draftOrder.includes(item.fullId)
                    );
                  return (
                    <Draggable
                      key={item.fullId}
                      id={`drawer:${item.fullId}`}
                      data={{ fullId: item.fullId }}
                      className="flex cursor-grab items-center justify-between gap-3 bg-popover py-3 select-none active:cursor-grabbing"
                    >
                      <GripVertical className="size-4 shrink-0 text-muted-foreground/60" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium">
                            {item.widget.title}
                          </span>
                          <Badge
                            variant="outline"
                            className="h-4 px-1.5 text-[10px] font-normal"
                          >
                            {item.app.name}
                          </Badge>
                        </div>
                        {item.widget.description && (
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            {item.widget.description}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          disabled={idx === 0}
                          onClick={() => handleMoveDraft(item.fullId, -1)}
                          aria-label="Move up"
                        >
                          <ArrowUp className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          disabled={idx === sortedWidgets.length - 1}
                          onClick={() => handleMoveDraft(item.fullId, 1)}
                          aria-label="Move down"
                        >
                          <ArrowDown className="size-3.5" />
                        </Button>
                        <Switch
                          checked={isEnabled}
                          onCheckedChange={(checked) =>
                            handleToggleDraft(item.fullId, Boolean(checked))
                          }
                          className="ml-1.5"
                        />
                      </div>
                    </Draggable>
                  );
                })}
              </Droppable>
            </ScrollArea>

            <SheetFooter className="flex-row items-center justify-between border-t bg-card px-6 py-3.5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={savingPrefs}
                onClick={() => {
                  setDraftHidden([]);
                  setDraftOrder([]);
                }}
              >
                Reset
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCustomizeOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={savingPrefs}
                  onClick={() =>
                    void persistPrefs({
                      hidden: draftHidden,
                      order:
                        draftOrder.length > 0
                          ? draftOrder
                          : sortedWidgets.map((w) => w.fullId),
                    })
                  }
                >
                  {savingPrefs && (
                    <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                  )}
                  Save Layout
                </Button>
              </div>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      </div>
    </XandripProvider>
  );
}
