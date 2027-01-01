import { useEffect, useMemo, useRef, useState } from "react";
import {
  GripVertical,
  Minus,
  PanelLeft,
  Plus,
  RotateCcw,
  Trash2,
  Type,
} from "lucide-react";
import {
  GridLayout,
  verticalCompactor,
  type Layout,
  type LayoutItem,
} from "react-grid-layout";
import "react-grid-layout/css/styles.css";
import { navigate } from "xanix";
import { useSync } from "xansync";
import { SectionPageHeader } from "@/components/layout/SectionSidebarLayout";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { Auth } from "@/auth/session";
import { useUserBranchWorkspace } from "@/hooks";
import { getRegisteredApps, sortOrgApps } from "@/lib/appRegistry";
import { createPermissionChecker } from "@/lib/permissions";
import { orgBranchHref } from "@/lib/utils";
import { dispatchDockAction } from "@/partials/user/layout/dockEvents";
import { UserProfileModel } from "xanos/db";

type DockPreferences = {
  order: string[];
  hidden: string[];
  dividersAfter: string[];
  sectionLabels: Record<string, string>;
  showTooltips: boolean;
  iconSize: "compact" | "default" | "large";
  displayMode: "dock" | "sidebar";
};

const DEFAULT_PREFS: DockPreferences = {
  order: [],
  hidden: [],
  dividersAfter: [],
  sectionLabels: {},
  showTooltips: true,
  iconSize: "default",
  displayMode: "dock",
};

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

function DividerGapControl({
  appId,
  active,
  label,
  disabled,
  onSaveLine,
  onSaveTitle,
  onRemove,
}: {
  appId: string;
  active: boolean;
  label: string;
  disabled: boolean;
  onSaveLine: (appId: string) => void;
  onSaveTitle: (appId: string, title: string) => void;
  onRemove: (appId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"line" | "title">(label ? "title" : "line");
  const [draft, setDraft] = useState(label);

  useEffect(() => {
    if (open) {
      setMode(label ? "title" : "line");
      setDraft(label);
    }
  }, [open, label]);

  const handleApply = () => {
    if (mode === "title" && draft.trim()) {
      onSaveTitle(appId, draft.trim());
    } else {
      onSaveLine(appId);
    }
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        disabled={disabled}
        className="group/gap flex h-full w-full items-center justify-center rounded-md px-2 outline-none"
      >
        {active ? (
          label ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-primary uppercase transition-colors group-hover/gap:bg-primary/15">
              {label}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border bg-background px-2.5 py-0.5 text-[10px] font-medium text-muted-foreground transition-colors group-hover/gap:border-primary/40 group-hover/gap:text-primary">
              <Minus className="size-2.5" />
              Divider
            </span>
          )
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full border bg-background px-2.5 py-0.5 text-[10px] font-medium text-muted-foreground opacity-0 shadow-xs transition-all group-hover/gap:opacity-100 hover:border-primary/40 hover:text-primary">
            <Plus className="size-2.5" />
            Add Divider / Title
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent align="center" className="w-72 gap-3 rounded-xl p-3.5">
        <div className="text-xs font-semibold">Separator Style</div>
        <div className="grid grid-cols-2 gap-1 rounded-lg border bg-muted/30 p-0.5">
          <button
            type="button"
            onClick={() => setMode("line")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
              mode === "line"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Minus className="size-3.5" />
            Divider Line
          </button>
          <button
            type="button"
            onClick={() => setMode("title")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
              mode === "title"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Type className="size-3.5" />
            Section Title
          </button>
        </div>

        {mode === "title" && (
          <div className="flex flex-col gap-1.5">
            <Label className="text-[11px] text-muted-foreground">
              Section Title (shown in Sidebar mode)
            </Label>
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="e.g. Sales, Operations, HR"
              className="h-8 text-xs"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleApply();
                }
              }}
            />
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-0.5">
          {active ? (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="gap-1 text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => {
                onRemove(appId);
                setOpen(false);
              }}
            >
              <Trash2 className="size-3" />
              Remove
            </Button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="button" size="xs" onClick={handleApply}>
              {active ? "Update" : "Add"}
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export default function DockSettingsPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const userId = user?.id ?? 0;

  const [prefs, setPrefs] = useState<DockPreferences>(() =>
    readDockPrefs(workspace?.preferences, orgId),
  );
  const [saving, setSaving] = useState(false);
  const [listWidth, setListWidth] = useState(640);
  const listContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = listContainerRef.current;
    if (!el) return;
    const measure = () => {
      const next = Math.floor(el.getBoundingClientRect().width);
      if (next > 0) setListWidth(next);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const profileState = useSync(async () => {
    if (!userId) return null;
    try {
      return await UserProfileModel.findOne({ where: { user: userId } });
    } catch {
      return null;
    }
  }, [userId]);

  useEffect(() => {
    if (workspace?.preferences) {
      setPrefs(readDockPrefs(workspace.preferences, orgId));
    }
  }, [workspace?.preferences, orgId]);

  useEffect(() => {
    if (!profileState.isLoading && profileState.data) {
      setPrefs(readDockPrefs(profileState.data.preferences, orgId));
    }
  }, [profileState.isLoading, profileState.data, orgId]);

  const baseApps = useMemo(() => {
    if (!workspace) return [];
    const { installedApps, permissions, isOwner, businessType } = workspace.org;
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
  }, [workspace]);

  const orderedApps = useMemo(() => {
    if (prefs.order.length === 0) return baseApps;
    const rank = new Map<string, number>();
    prefs.order.forEach((id, idx) => rank.set(id, idx));
    return [...baseApps].sort((a, b) => {
      const ra = rank.has(a.id) ? rank.get(a.id)! : 9999;
      const rb = rank.has(b.id) ? rank.get(b.id)! : 9999;
      return ra - rb;
    });
  }, [baseApps, prefs.order]);

  const hiddenSet = useMemo(() => new Set(prefs.hidden), [prefs.hidden]);
  const dividerSet = useMemo(
    () => new Set(prefs.dividersAfter),
    [prefs.dividersAfter],
  );

  // Build app rows (h:2) and ONLY add a gap row (h:1) when a divider/title exists
  const appListLayout = useMemo<LayoutItem[]>(() => {
    const items: LayoutItem[] = [];
    let cursorY = 0;
    orderedApps.forEach((app, idx) => {
      items.push({
        i: app.id,
        x: 0,
        y: cursorY,
        w: 1,
        h: 2,
        isResizable: false,
      });
      cursorY += 2;
      if (idx < orderedApps.length - 1 && dividerSet.has(app.id)) {
        items.push({
          i: `__gap__:${app.id}`,
          x: 0,
          y: cursorY,
          w: 1,
          h: 1,
          isResizable: false,
          isDraggable: false,
        });
        cursorY += 1;
      }
    });
    return items;
  }, [orderedApps, dividerSet]);

  if (!workspace) return null;
  const appsBaseHref = `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/settings/apps`;

  const savePrefs = async (next: DockPreferences, toastMsg?: string) => {
    setPrefs(next);
    if (typeof document !== "undefined") {
      document.cookie = `xanos_dock_mode=${next.displayMode}; path=/; max-age=31536000; SameSite=Lax`;
    }
    setSaving(true);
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
      workspace.setWorkspace((prev) =>
        prev ? { ...prev, preferences: updatedPreferences } : prev,
      );
      dispatchDockAction({ type: "prefs_updated" });
      if (toastMsg) toast.add({ title: toastMsg, type: "success" });
    } catch {
      toast.add({ title: "Could not save dock settings.", type: "error" });
    } finally {
      setSaving(false);
    }
  };

  const handleLayoutCommit = (nextLayout: Layout) => {
    const sorted = [...nextLayout].sort((a, b) => a.y - b.y);
    const nextOrder: string[] = [];
    const nextDividersAfter: string[] = [];
    const nextSectionLabels: Record<string, string> = {};
    let lastAppId: string | null = null;

    for (const item of sorted) {
      if (item.i.startsWith("__gap__:")) {
        const oldAnchorId = item.i.slice("__gap__:".length);
        if (lastAppId && !nextDividersAfter.includes(lastAppId)) {
          nextDividersAfter.push(lastAppId);
          const lbl = prefs.sectionLabels[oldAnchorId];
          if (lbl) {
            nextSectionLabels[lastAppId] = lbl;
          }
        }
      } else {
        nextOrder.push(item.i);
        lastAppId = item.i;
      }
    }

    // Do not keep a trailing divider after the very last app
    const lastOrderId = nextOrder[nextOrder.length - 1];
    const cleanDividers = nextDividersAfter.filter((id) => id !== lastOrderId);
    if (lastOrderId) delete nextSectionLabels[lastOrderId];

    const currentOrder = orderedApps.map((a) => a.id);
    const orderUnchanged =
      currentOrder.length === nextOrder.length &&
      currentOrder.every((id, idx) => id === nextOrder[idx]);
    const dividersUnchanged =
      prefs.dividersAfter.length === cleanDividers.length &&
      prefs.dividersAfter.every((id, idx) => id === cleanDividers[idx]);
    const labelsUnchanged =
      JSON.stringify(prefs.sectionLabels) === JSON.stringify(nextSectionLabels);

    if (orderUnchanged && dividersUnchanged && labelsUnchanged) return;

    void savePrefs({
      ...prefs,
      order: nextOrder,
      dividersAfter: cleanDividers,
      sectionLabels: nextSectionLabels,
    });
  };

  const handleSaveLine = (appId: string) => {
    const nextDividers = prefs.dividersAfter.includes(appId)
      ? prefs.dividersAfter
      : [...prefs.dividersAfter, appId];
    const nextLabels = { ...prefs.sectionLabels };
    delete nextLabels[appId];
    void savePrefs({
      ...prefs,
      dividersAfter: nextDividers,
      sectionLabels: nextLabels,
    });
  };

  const handleSaveTitle = (appId: string, title: string) => {
    const nextDividers = prefs.dividersAfter.includes(appId)
      ? prefs.dividersAfter
      : [...prefs.dividersAfter, appId];
    const nextLabels = { ...prefs.sectionLabels, [appId]: title };
    void savePrefs({
      ...prefs,
      dividersAfter: nextDividers,
      sectionLabels: nextLabels,
    });
  };

  const handleRemoveDivider = (appId: string) => {
    const nextDividers = prefs.dividersAfter.filter((id) => id !== appId);
    const nextLabels = { ...prefs.sectionLabels };
    delete nextLabels[appId];
    void savePrefs({
      ...prefs,
      dividersAfter: nextDividers,
      sectionLabels: nextLabels,
    });
  };

  const toggleApp = (appId: string, show: boolean) => {
    const nextHidden = show
      ? prefs.hidden.filter((id) => id !== appId)
      : prefs.hidden.includes(appId)
        ? prefs.hidden
        : [...prefs.hidden, appId];
    void savePrefs({ ...prefs, hidden: nextHidden });
  };

  return (
    <div className="flex flex-col gap-6">
      <SectionPageHeader
        title="Dock Settings"
        headingAs="h2"
        description="Customize your app dock visibility, order, sections, and layout style."
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={saving}
            onClick={() =>
              void savePrefs(DEFAULT_PREFS, "Dock reset to default.")
            }
          >
            <RotateCcw data-icon="inline-start" className="size-3.5" />
            Reset to Default
          </Button>
        }
      />

      {/* Appearance Card */}
      <Card className="shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">Appearance</CardTitle>
          <CardDescription className="text-xs">
            Applies to your dock in {workspace.org.name}. Saved to your profile.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 pt-0">
          <div className="flex flex-col gap-2 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-0.5">
              <Label className="text-sm font-medium">Layout Style</Label>
              <span className="text-xs text-muted-foreground">
                Show the dock as compact icons or an expanded sidebar with labels.
              </span>
            </div>
            <div className="inline-flex rounded-lg border bg-muted/30 p-0.5">
              {(
                [
                  { key: "dock", label: "Dock" },
                  { key: "sidebar", label: "Sidebar" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() =>
                    void savePrefs({ ...prefs, displayMode: opt.key })
                  }
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    prefs.displayMode === opt.key
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 border-b pb-4">
            <div className="flex flex-col gap-0.5">
              <Label className="text-sm font-medium">Show App Tooltips</Label>
              <span className="text-xs text-muted-foreground">
                Display app name tooltip when hovering icons on desktop.
              </span>
            </div>
            <Switch
              checked={prefs.showTooltips}
              onCheckedChange={(checked) =>
                void savePrefs({ ...prefs, showTooltips: checked })
              }
            />
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-0.5">
              <Label className="text-sm font-medium">Icon Size</Label>
              <span className="text-xs text-muted-foreground">
                Adjust icon size inside the left dock.
              </span>
            </div>
            <div className="inline-flex rounded-lg border bg-muted/30 p-0.5">
              {(["compact", "default", "large"] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => void savePrefs({ ...prefs, iconSize: sz })}
                  className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors ${
                    prefs.iconSize === sz
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Smooth Drag-Sortable Apps List with Between-App Divider / Section Title Controls */}
      <Card className="shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">
            Apps on Dock ({orderedApps.length - prefs.hidden.length} visible)
          </CardTitle>
          <CardDescription className="text-xs">
            Drag apps to reorder. Hover between any two apps to add a divider
            line or a section title.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          {orderedApps.length === 0 ? (
            <Empty className="py-10">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <PanelLeft />
                </EmptyMedia>
                <EmptyTitle>No apps installed</EmptyTitle>
                <EmptyDescription>
                  Install apps or solutions to customize your dock.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div ref={listContainerRef} className="xanos-dock-settings-rgl w-full">
              <GridLayout
                width={listWidth}
                layout={appListLayout}
                gridConfig={{
                  cols: 1,
                  rowHeight: 24,
                  margin: [0, 10],
                  containerPadding: [0, 0],
                }}
                dragConfig={{
                  enabled: true,
                  bounded: true,
                  handle: ".dock-settings-drag-handle",
                }}
                resizeConfig={{
                  enabled: false,
                }}
                compactor={verticalCompactor}
                onDragStop={(nextLayout) => handleLayoutCommit(nextLayout)}
              >
                {appListLayout.flatMap((slot) => {
                  if (slot.i.startsWith("__gap__:")) {
                    const appId = slot.i.slice("__gap__:".length);
                    return [
                      <div key={slot.i} className="flex items-center">
                        <DividerGapControl
                          appId={appId}
                          active={dividerSet.has(appId)}
                          label={prefs.sectionLabels[appId] ?? ""}
                          disabled={saving}
                          onSaveLine={handleSaveLine}
                          onSaveTitle={handleSaveTitle}
                          onRemove={handleRemoveDivider}
                        />
                      </div>,
                    ];
                  }

                  const app = orderedApps.find((a) => a.id === slot.i);
                  if (!app) return [];
                  const appIndex = orderedApps.findIndex((a) => a.id === app.id);
                  const isLast = appIndex === orderedApps.length - 1;
                  const hasDivider = dividerSet.has(app.id);
                  const Icon = app.icon;
                  const isShown = !hiddenSet.has(app.id);
                  const detailHref = `${appsBaseHref}/${encodeURIComponent(app.id)}`;

                  return [
                    <div
                      key={app.id}
                      className={`group/row relative flex items-center justify-between gap-3 rounded-xl border bg-card px-3 transition-colors hover:border-foreground/20 ${
                        !isShown ? "opacity-65" : ""
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className="dock-settings-drag-handle flex size-7 shrink-0 cursor-grab items-center justify-center rounded-md text-muted-foreground/60 hover:bg-muted hover:text-foreground active:cursor-grabbing"
                          title="Drag to reorder"
                        >
                          <GripVertical className="size-4" />
                        </span>
                        <button
                          type="button"
                          onClick={() => navigate(detailHref)}
                          className="flex size-9 shrink-0 items-center justify-center rounded-[24%] text-white shadow-xs transition-transform hover:scale-105"
                          style={{
                            backgroundImage: `linear-gradient(145deg, ${app.color || "#64748b"}, color-mix(in srgb, ${app.color || "#64748b"} 72%, #000))`,
                          }}
                          title={`View ${app.name} details`}
                        >
                          <Icon className="size-4.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(detailHref)}
                          className="min-w-0 text-left outline-none transition-opacity hover:opacity-80"
                        >
                          <div className="truncate text-sm font-medium text-foreground">
                            {app.name}
                          </div>
                          <div className="truncate text-[11px] text-muted-foreground">
                            {isShown ? "Shown on dock" : "Hidden from dock"}
                          </div>
                        </button>
                      </div>

                      <Switch
                        checked={isShown}
                        disabled={saving}
                        onCheckedChange={(checked) =>
                          toggleApp(app.id, checked)
                        }
                      />

                      {!isLast && !hasDivider && (
                        <div className="absolute inset-x-0 -bottom-[14px] z-20 flex h-[18px] items-center justify-center">
                          <DividerGapControl
                            appId={app.id}
                            active={false}
                            label=""
                            disabled={saving}
                            onSaveLine={handleSaveLine}
                            onSaveTitle={handleSaveTitle}
                            onRemove={handleRemoveDivider}
                          />
                        </div>
                      )}
                    </div>,
                  ];
                })}
              </GridLayout>
            </div>
          )}
        </CardContent>
      </Card>

      <style>{`
        .xanos-dock-settings-rgl .react-grid-item {
          left: 0 !important;
          right: 0 !important;
          width: 100% !important;
        }
        .xanos-dock-settings-rgl .react-grid-item.react-grid-placeholder {
          background: color-mix(in oklab, var(--primary) 8%, transparent) !important;
          border: 1.5px dashed color-mix(in oklab, var(--primary) 45%, transparent) !important;
          border-radius: 0.75rem !important;
          opacity: 1 !important;
        }
        .xanos-dock-settings-rgl .react-grid-item.react-draggable-dragging {
          z-index: 30 !important;
          box-shadow: 0 10px 24px -6px rgb(0 0 0 / 0.18) !important;
        }
      `}</style>
    </div>
  );
}
