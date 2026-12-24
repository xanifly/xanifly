import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  BookmarkPlus,
  Check,
  EyeOff,
  LayoutGrid,
  LayoutTemplate,
  Loader2,
  Pencil,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import {
  ResponsiveGridLayout,
  verticalCompactor,
  type Layout,
  type LayoutItem,
  type ResponsiveLayouts,
} from "react-grid-layout";
import "react-grid-layout/css/styles.css";
import { useSync } from "xansync";
import { Auth } from "@/auth/session";
import { UserProfileModel } from "xanos/db";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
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

type StoredLayoutItem = {
  i: string;
  x: number;
  y: number;
  w: number;
  h: number;
};

type SavedLayoutPreset = {
  id: string;
  name: string;
  hidden: string[];
  order: string[];
  layouts: Record<string, StoredLayoutItem[]>;
  createdAt: string;
};

type DashboardPrefs = {
  hidden: string[];
  order: string[];
  layouts?: Record<string, StoredLayoutItem[]>;
  savedLayouts?: SavedLayoutPreset[];
};

const CARD_RADIUS_CLASS = "rounded-[min(var(--radius-4xl),24px)]";

type ResolvedWidget = {
  fullId: string;
  app: AppConfig;
  widget: AppWidgetConfig;
};

const BREAKPOINTS = { lg: 1024, md: 768, sm: 480, xs: 0 } as const;
const COLS = { lg: 12, md: 8, sm: 4, xs: 2 } as const;
const ROW_HEIGHT = 36;
const GRID_MARGIN: [number, number] = [14, 14];

function toYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function sizeToGridDims(
  widget: AppWidgetConfig,
  cols: number,
): { w: number; h: number; minW: number; minH: number } {
  const isChart = widget.category === "chart";
  const isTable = widget.category === "table" || widget.category === "list";

  let baseW = 3;
  let baseH = isChart ? 7 : isTable ? 6 : 3;

  switch (widget.size) {
    case "1/4":
      baseW = 3;
      baseH = isChart ? 6 : isTable ? 6 : 3;
      break;
    case "1/3":
      baseW = 4;
      baseH = isChart ? 7 : isTable ? 6 : 4;
      break;
    case "1/2":
      baseW = 6;
      baseH = isChart ? 7 : isTable ? 6 : 4;
      break;
    case "2/3":
      baseW = 8;
      baseH = isChart ? 7 : isTable ? 7 : 5;
      break;
    case "full":
      baseW = 12;
      baseH = isChart ? 7 : isTable ? 7 : 4;
      break;
  }

  const w = Math.max(1, Math.min(cols, Math.round((baseW / 12) * cols) || 1));
  const minW = Math.min(w, isChart ? Math.min(4, cols) : Math.min(2, cols));
  const minH = isChart ? 5 : isTable ? 4 : 2;
  return { w, h: baseH, minW, minH };
}

function sizeLabel(size?: AppWidgetSize): string {
  switch (size) {
    case "1/4":
      return "1/4";
    case "1/3":
      return "1/3";
    case "1/2":
      return "1/2";
    case "2/3":
      return "2/3";
    case "full":
      return "Full";
    default:
      return "1/4";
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

function sanitizeStoredLayouts(
  raw: unknown,
): Record<string, StoredLayoutItem[]> {
  if (!raw || typeof raw !== "object") return {};
  const result: Record<string, StoredLayoutItem[]> = {};
  for (const [bp, arr] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(arr)) continue;
    const items: StoredLayoutItem[] = [];
    for (const entry of arr) {
      if (
        entry &&
        typeof entry === "object" &&
        typeof (entry as any).i === "string" &&
        Number.isFinite((entry as any).x) &&
        Number.isFinite((entry as any).y) &&
        Number.isFinite((entry as any).w) &&
        Number.isFinite((entry as any).h)
      ) {
        items.push({
          i: (entry as any).i,
          x: Math.max(0, Number((entry as any).x)),
          y: Math.max(0, Number((entry as any).y)),
          w: Math.max(1, Number((entry as any).w)),
          h: Math.max(1, Number((entry as any).h)),
        });
      }
    }
    if (items.length > 0) result[bp] = items;
  }
  return result;
}

function sanitizeSavedLayouts(raw: unknown): SavedLayoutPreset[] {
  if (!Array.isArray(raw)) return [];
  const out: SavedLayoutPreset[] = [];
  for (const entry of raw) {
    if (
      entry &&
      typeof entry === "object" &&
      typeof (entry as any).id === "string" &&
      typeof (entry as any).name === "string" &&
      (entry as any).name.trim().length > 0
    ) {
      out.push({
        id: (entry as any).id,
        name: String((entry as any).name).trim(),
        hidden: Array.isArray((entry as any).hidden)
          ? ((entry as any).hidden as string[])
          : [],
        order: Array.isArray((entry as any).order)
          ? ((entry as any).order as string[])
          : [],
        layouts: sanitizeStoredLayouts((entry as any).layouts),
        createdAt:
          typeof (entry as any).createdAt === "string"
            ? (entry as any).createdAt
            : new Date().toISOString(),
      });
    }
  }
  return out;
}

function stripToStoredLayouts(
  layouts: ResponsiveLayouts<string>,
): Record<string, StoredLayoutItem[]> {
  const out: Record<string, StoredLayoutItem[]> = {};
  for (const [bp, list] of Object.entries(layouts)) {
    if (!Array.isArray(list)) continue;
    out[bp] = list.map((item) => ({
      i: item.i,
      x: item.x,
      y: item.y,
      w: item.w,
      h: item.h,
    }));
  }
  return out;
}

type LayoutPresetId = "standard" | "compact" | "focus" | "wide";

type LayoutPresetDef = {
  id: LayoutPresetId;
  label: string;
  description: string;
};

const LAYOUT_PRESETS: LayoutPresetDef[] = [
  {
    id: "standard",
    label: "Standard",
    description: "KPIs on top, charts below",
  },
  {
    id: "compact",
    label: "Compact",
    description: "Tight grid, fits more on screen",
  },
  {
    id: "focus",
    label: "Analytics Focus",
    description: "Large charts first, KPIs below",
  },
  {
    id: "wide",
    label: "Wide",
    description: "Spacious 2-column cards",
  },
];

function PresetPreview({ id }: { id: LayoutPresetId }) {
  if (id === "standard") {
    return (
      <div className="grid h-8 w-11 grid-cols-4 grid-rows-3 gap-0.5 rounded border bg-muted/40 p-1">
        <span className="rounded-[2px] bg-primary/60" />
        <span className="rounded-[2px] bg-primary/60" />
        <span className="rounded-[2px] bg-primary/60" />
        <span className="rounded-[2px] bg-primary/60" />
        <span className="col-span-4 row-span-2 rounded-[2px] bg-primary/35" />
      </div>
    );
  }
  if (id === "compact") {
    return (
      <div className="grid h-8 w-11 grid-cols-4 grid-rows-3 gap-0.5 rounded border bg-muted/40 p-1">
        <span className="rounded-[2px] bg-primary/60" />
        <span className="rounded-[2px] bg-primary/60" />
        <span className="rounded-[2px] bg-primary/60" />
        <span className="rounded-[2px] bg-primary/60" />
        <span className="col-span-2 row-span-2 rounded-[2px] bg-primary/35" />
        <span className="col-span-2 row-span-2 rounded-[2px] bg-primary/35" />
      </div>
    );
  }
  if (id === "focus") {
    return (
      <div className="grid h-8 w-11 grid-cols-4 grid-rows-3 gap-0.5 rounded border bg-muted/40 p-1">
        <span className="col-span-4 row-span-2 rounded-[2px] bg-primary/45" />
        <span className="rounded-[2px] bg-primary/60" />
        <span className="rounded-[2px] bg-primary/60" />
        <span className="rounded-[2px] bg-primary/60" />
        <span className="rounded-[2px] bg-primary/60" />
      </div>
    );
  }
  return (
    <div className="grid h-8 w-11 grid-cols-2 grid-rows-3 gap-0.5 rounded border bg-muted/40 p-1">
      <span className="rounded-[2px] bg-primary/60" />
      <span className="rounded-[2px] bg-primary/60" />
      <span className="rounded-[2px] bg-primary/60" />
      <span className="rounded-[2px] bg-primary/60" />
      <span className="col-span-2 rounded-[2px] bg-primary/35" />
    </div>
  );
}

function buildPresetLayouts(
  widgets: ResolvedWidget[],
  preset: LayoutPresetId,
): Record<string, StoredLayoutItem[]> {
  const isWideWidget = (w: ResolvedWidget) =>
    w.widget.category === "chart" ||
    w.widget.category === "table" ||
    w.widget.category === "list" ||
    w.widget.size === "full" ||
    w.widget.size === "2/3";

  const kpis = widgets.filter((w) => !isWideWidget(w));
  const wide = widgets.filter(isWideWidget);
  const ordered = preset === "focus" ? [...wide, ...kpis] : [...kpis, ...wide];

  const packGroup = (
    items: ResolvedWidget[],
    cols: number,
    startY: number,
    getDims: (w: ResolvedWidget) => { w: number; h: number },
  ): { placed: StoredLayoutItem[]; nextY: number } => {
    const placed: StoredLayoutItem[] = [];
    let x = 0;
    let y = startY;
    let rowH = 0;
    for (const item of items) {
      const dims = getDims(item);
      const w = Math.max(1, Math.min(cols, dims.w));
      if (x + w > cols) {
        y += rowH;
        x = 0;
        rowH = 0;
      }
      placed.push({ i: item.fullId, x, y, w, h: dims.h });
      x += w;
      rowH = Math.max(rowH, dims.h);
    }
    return { placed, nextY: items.length > 0 ? y + rowH : startY };
  };

  const out: Record<string, StoredLayoutItem[]> = {};

  for (const [bp, cols] of Object.entries(COLS)) {
    const kpiDims = () => {
      if (preset === "compact") {
        const perRow =
          bp === "lg" ? (kpis.length >= 5 ? 6 : 4) : bp === "md" ? 4 : 2;
        return { w: Math.max(1, Math.floor(cols / perRow)), h: 2 };
      }
      if (preset === "wide") {
        const perRow = bp === "xs" ? 1 : 2;
        return { w: Math.max(1, Math.floor(cols / perRow)), h: 3 };
      }
      const perRow = bp === "lg" ? 4 : bp === "md" ? 2 : bp === "sm" ? 2 : 1;
      return { w: Math.max(1, Math.floor(cols / perRow)), h: 3 };
    };

    const wideDims = () => {
      if (preset === "compact") {
        return {
          w: bp === "lg" || bp === "md" ? Math.max(1, Math.floor(cols / 2)) : cols,
          h: 6,
        };
      }
      if (preset === "focus" || preset === "wide") {
        return { w: cols, h: 8 };
      }
      return { w: cols, h: 7 };
    };

    if (preset === "focus") {
      const first = packGroup(wide, cols, 0, wideDims);
      const second = packGroup(kpis, cols, first.nextY, kpiDims);
      out[bp] = [...first.placed, ...second.placed];
    } else {
      const first = packGroup(kpis, cols, 0, kpiDims);
      const second = packGroup(wide, cols, first.nextY, wideDims);
      out[bp] = [...first.placed, ...second.placed];
    }

    // Keep deterministic order matching `ordered`
    const orderIdx = new Map(ordered.map((w, idx) => [w.fullId, idx]));
    out[bp].sort((a, b) => (orderIdx.get(a.i) ?? 0) - (orderIdx.get(b.i) ?? 0));
  }

  return out;
}

function buildResponsiveLayouts(
  widgets: ResolvedWidget[],
  savedLayouts: Record<string, StoredLayoutItem[]>,
): ResponsiveLayouts<string> {
  const out: ResponsiveLayouts<string> = {};

  for (const [bp, cols] of Object.entries(COLS)) {
    const savedForBp = savedLayouts[bp] ?? [];
    const savedMap = new Map(savedForBp.map((item) => [item.i, item]));

    let nextY = 0;
    for (const s of savedForBp) {
      if (widgets.some((w) => w.fullId === s.i)) {
        nextY = Math.max(nextY, s.y + s.h);
      }
    }

    let cursorX = 0;
    let rowMaxH = 0;
    const layout: LayoutItem[] = [];

    for (const item of widgets) {
      const defaults = sizeToGridDims(item.widget, cols);
      const saved = savedMap.get(item.fullId);
      if (saved) {
        const w = Math.max(defaults.minW, Math.min(cols, saved.w));
        const x = Math.max(0, Math.min(cols - w, saved.x));
        layout.push({
          i: item.fullId,
          x,
          y: saved.y,
          w,
          h: Math.max(defaults.minH, saved.h),
          minW: defaults.minW,
          minH: defaults.minH,
        });
      } else {
        if (cursorX + defaults.w > cols) {
          nextY += rowMaxH;
          cursorX = 0;
          rowMaxH = 0;
        }
        layout.push({
          i: item.fullId,
          x: cursorX,
          y: nextY,
          w: defaults.w,
          h: defaults.h,
          minW: defaults.minW,
          minH: defaults.minH,
        });
        cursorX += defaults.w;
        rowMaxH = Math.max(rowMaxH, defaults.h);
      }
    }

    out[bp] = layout;
  }

  return out;
}

export default function BranchDashboardPage() {
  const user = Auth.data();
  const userId = user?.id ?? 0;
  const workspace = useUserBranchWorkspace();
  const [containerNode, setContainerNode] = useState<HTMLDivElement | null>(
    null,
  );
  const [gridWidth, setGridWidth] = useState(0);

  const containerRef = useCallback((node: HTMLDivElement | null) => {
    setContainerNode(node);
  }, []);

  useEffect(() => {
    if (!containerNode) return;
    const measure = () => {
      const next = Math.round(containerNode.getBoundingClientRect().width);
      if (next > 0) setGridWidth(next);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(containerNode);
    return () => ro.disconnect();
  }, [containerNode]);

  const [editMode, setEditMode] = useState(false);
  const [dataRefreshTick, setDataRefreshTick] = useState(0);

  useEffect(() => {
    const onDataChanged = () => {
      setDataRefreshTick((n) => n + 1);
    };
    window.addEventListener("xanifly:data-changed", onDataChanged);
    return () => {
      window.removeEventListener("xanifly:data-changed", onDataChanged);
    };
  }, []);
  const [widgetsOpen, setWidgetsOpen] = useState(false);
  const [layoutsOpen, setLayoutsOpen] = useState(false);
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [saveLayoutName, setSaveLayoutName] = useState("");
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number } | null>(null);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [draftHidden, setDraftHidden] = useState<string[]>([]);
  const [draftOrder, setDraftOrder] = useState<string[]>([]);
  const [draftLayouts, setDraftLayouts] = useState<
    Record<string, StoredLayoutItem[]>
  >({});
  const [widgetQuery, setWidgetQuery] = useState("");
  const [widgetFilter, setWidgetFilter] = useState<"all" | "active" | "hidden">(
    "all",
  );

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

  // Allow Escape to exit edit mode (when widget panel is closed)
  useEffect(() => {
    if (!editMode || widgetsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setEditMode(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editMode, widgetsOpen]);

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
      layouts: sanitizeStoredLayouts(raw?.layouts),
      savedLayouts: sanitizeSavedLayouts(raw?.savedLayouts),
    };
  }, [allPrefs, orgId]);

  const savedCustomLayouts = savedOrgPrefs.savedLayouts ?? [];

  const enterEditMode = () => {
    setDraftHidden(savedOrgPrefs.hidden);
    setDraftOrder(savedOrgPrefs.order);
    setDraftLayouts(savedOrgPrefs.layouts ?? {});
    setEditMode(true);
  };

  const openWidgetsPanel = () => {
    if (!editMode) {
      setDraftHidden(savedOrgPrefs.hidden);
      setDraftOrder(savedOrgPrefs.order);
      setDraftLayouts(savedOrgPrefs.layouts ?? {});
    }
    setWidgetQuery("");
    setWidgetFilter("all");
    setWidgetsOpen(true);
  };

  const cancelEditMode = () => {
    setDraftHidden(savedOrgPrefs.hidden);
    setDraftOrder(savedOrgPrefs.order);
    setDraftLayouts(savedOrgPrefs.layouts ?? {});
    setWidgetsOpen(false);
    setEditMode(false);
  };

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

  const useDraft = editMode || widgetsOpen;
  const activeOrder = useDraft ? draftOrder : savedOrgPrefs.order;
  const activeHidden = useDraft ? draftHidden : savedOrgPrefs.hidden;
  const activeLayoutsSource = useDraft
    ? draftLayouts
    : (savedOrgPrefs.layouts ?? {});
  const hiddenSet = new Set(activeHidden);

  const isWidgetEnabled = (item: ResolvedWidget): boolean => {
    if (hiddenSet.has(item.fullId)) return false;
    if (
      item.widget.defaultEnabled === false &&
      !activeOrder.includes(item.fullId)
    ) {
      return false;
    }
    return true;
  };

  const sortedWidgets = [...availableWidgets].sort((a, b) => {
    const idxA = activeOrder.indexOf(a.fullId);
    const idxB = activeOrder.indexOf(b.fullId);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return (a.widget.order ?? 100) - (b.widget.order ?? 100);
  });

  const visibleWidgets = sortedWidgets.filter(isWidgetEnabled);
  const enabledCount = availableWidgets.filter(isWidgetEnabled).length;
  const hiddenCount = availableWidgets.length - enabledCount;

  const responsiveLayouts = buildResponsiveLayouts(
    visibleWidgets,
    activeLayoutsSource,
  );

  // Grouped widgets for the Manage Widgets panel
  const q = widgetQuery.trim().toLowerCase();
  const groupedWidgets = apps
    .map((app) => {
      const appAll = sortedWidgets.filter((w) => w.app.id === app.id);
      if (appAll.length === 0) return null;
      const appActiveCount = appAll.filter(isWidgetEnabled).length;
      const filtered = appAll.filter((item) => {
        const enabled = isWidgetEnabled(item);
        if (widgetFilter === "active" && !enabled) return false;
        if (widgetFilter === "hidden" && enabled) return false;
        if (!q) return true;
        return (
          item.widget.title.toLowerCase().includes(q) ||
          (item.widget.description?.toLowerCase().includes(q) ?? false) ||
          app.name.toLowerCase().includes(q)
        );
      });
      if (filtered.length === 0) return null;
      return {
        app,
        total: appAll.length,
        activeCount: appActiveCount,
        items: filtered,
      };
    })
    .filter((g): g is NonNullable<typeof g> => g !== null);

  const today = toYmd(new Date());
  const widgetContext: AppWidgetContext = {
    orgId: org.id,
    branchId: isOwner ? null : branch.id,
    allowedBranchIds: isOwner ? undefined : allowedBranches.map((b) => b.id),
    currency: org.currency || "BDT",
    dateRange: { preset: "today", from: today, to: today },
  };

  const persistPrefs = async (
    next: DashboardPrefs,
    options?: { silent?: boolean; exitEdit?: boolean; closePanel?: boolean },
  ) => {
    if (!userId) return;
    setSavingPrefs(true);
    try {
      const updatedPreferences = {
        ...allPrefs,
        dashboards: {
          ...(allPrefs.dashboards && typeof allPrefs.dashboards === "object"
            ? allPrefs.dashboards
            : {}),
          [String(orgId)]: {
            ...next,
            savedLayouts: next.savedLayouts ?? savedCustomLayouts,
          },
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
      if (!options?.silent) {
        toast.add({ title: "Dashboard layout saved.", type: "success" });
      }
      if (options?.exitEdit) setEditMode(false);
      if (options?.closePanel) setWidgetsOpen(false);
    } catch (err: any) {
      toast.add({
        title: err?.message || "Failed to save dashboard layout.",
        type: "error",
      });
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleToggleWidget = (fullId: string, enabled: boolean) => {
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

  const handleToggleAppWidgets = (appId: string, enableAll: boolean) => {
    const ids = availableWidgets
      .filter((w) => w.app.id === appId)
      .map((w) => w.fullId);
    setDraftHidden((prev) =>
      enableAll
        ? prev.filter((id) => !ids.includes(id))
        : [...new Set([...prev, ...ids])],
    );
    setDraftOrder((prev) => {
      const base = prev.length > 0 ? prev : sortedWidgets.map((w) => w.fullId);
      const missing = ids.filter((id) => !base.includes(id));
      return missing.length > 0 ? [...base, ...missing] : base;
    });
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    if (availableWidgets.length === 0) return;
    e.preventDefault();
    const menuWidth = 232;
    const extraHeight = Math.min(savedCustomLayouts.length, 5) * 32;
    const menuHeight = 320 + extraHeight;
    const x = Math.min(e.clientX, window.innerWidth - menuWidth - 8);
    const y = Math.min(e.clientY, window.innerHeight - menuHeight - 8);
    setCtxMenu({ x: Math.max(8, x), y: Math.max(8, y) });
  };

  const handleLayoutChange = (
    _current: Layout,
    allLayouts: ResponsiveLayouts<string>,
  ) => {
    if (!editMode) return;
    setDraftLayouts((prev) => {
      const next = stripToStoredLayouts(allLayouts);
      // Merge so hidden widgets keep their last saved coordinates
      const merged: Record<string, StoredLayoutItem[]> = { ...prev };
      for (const [bp, list] of Object.entries(next)) {
        const currentIds = new Set(list.map((item) => item.i));
        const keptHidden = (prev[bp] ?? []).filter(
          (item) => !currentIds.has(item.i),
        );
        merged[bp] = [...list, ...keptHidden];
      }
      return merged;
    });
  };

  const handleSaveEdit = () => {
    const order =
      draftOrder.length > 0 ? draftOrder : sortedWidgets.map((w) => w.fullId);
    void persistPrefs(
      { hidden: draftHidden, order, layouts: draftLayouts },
      { exitEdit: true, closePanel: true },
    );
  };

  const handleResetDraft = () => {
    setDraftHidden([]);
    setDraftOrder([]);
    setDraftLayouts({});
  };

  const handleApplyPreset = (preset: LayoutPresetId, saveDirectly = false) => {
    const targetWidgets = saveDirectly
      ? [...availableWidgets]
          .sort((a, b) => (a.widget.order ?? 100) - (b.widget.order ?? 100))
          .filter((item) => {
            if (savedOrgPrefs.hidden.includes(item.fullId)) return false;
            if (
              item.widget.defaultEnabled === false &&
              !savedOrgPrefs.order.includes(item.fullId)
            ) {
              return false;
            }
            return true;
          })
      : visibleWidgets;

    const presetLayouts = buildPresetLayouts(targetWidgets, preset);
    const presetOrder = (presetLayouts.lg ?? []).map((item) => item.i);
    const label =
      LAYOUT_PRESETS.find((p) => p.id === preset)?.label ?? "Preset";

    setLayoutsOpen(false);
    setDraftOrder(presetOrder);
    setDraftLayouts(presetLayouts);

    if (saveDirectly && !editMode) {
      void persistPrefs(
        {
          hidden: savedOrgPrefs.hidden,
          order: presetOrder,
          layouts: presetLayouts,
        },
        { silent: true },
      ).then(() => {
        toast.add({ title: `Applied ${label} layout.`, type: "success" });
      });
    } else {
      toast.add({
        title: `Applied ${label} layout. Click Done to save.`,
        type: "info",
      });
    }
  };

  const handleOpenSaveLayout = () => {
    setCtxMenu(null);
    setLayoutsOpen(false);
    setSaveLayoutName("");
    setSaveDialogOpen(true);
  };

  const handleConfirmSaveLayout = async () => {
    const trimmed = saveLayoutName.trim();
    if (!trimmed) {
      toast.add({ title: "Please enter a layout name.", type: "error" });
      return;
    }

    const currentHidden = editMode ? draftHidden : savedOrgPrefs.hidden;
    const currentOrder =
      (editMode ? draftOrder : savedOrgPrefs.order).length > 0
        ? editMode
          ? draftOrder
          : savedOrgPrefs.order
        : visibleWidgets.map((w) => w.fullId);
    const currentLayouts =
      Object.keys(editMode ? draftLayouts : (savedOrgPrefs.layouts ?? {}))
        .length > 0
        ? editMode
          ? draftLayouts
          : (savedOrgPrefs.layouts ?? {})
        : stripToStoredLayouts(responsiveLayouts);

    const newPreset: SavedLayoutPreset = {
      id: `custom_${Date.now()}`,
      name: trimmed,
      hidden: currentHidden,
      order: currentOrder,
      layouts: currentLayouts,
      createdAt: new Date().toISOString(),
    };

    const nextSaved = [...savedCustomLayouts, newPreset];
    await persistPrefs(
      {
        hidden: currentHidden,
        order: currentOrder,
        layouts: currentLayouts,
        savedLayouts: nextSaved,
      },
      { silent: true },
    );
    setSaveDialogOpen(false);
    setSaveLayoutName("");
    toast.add({ title: `Saved layout "${trimmed}".`, type: "success" });
  };

  const handleApplySavedLayout = (
    preset: SavedLayoutPreset,
    saveDirectly = false,
  ) => {
    setLayoutsOpen(false);
    setCtxMenu(null);
    setDraftHidden(preset.hidden);
    setDraftOrder(preset.order);
    setDraftLayouts(preset.layouts);

    if (saveDirectly && !editMode) {
      void persistPrefs(
        {
          hidden: preset.hidden,
          order: preset.order,
          layouts: preset.layouts,
          savedLayouts: savedCustomLayouts,
        },
        { silent: true },
      ).then(() => {
        toast.add({
          title: `Applied "${preset.name}" layout.`,
          type: "success",
        });
      });
    } else {
      toast.add({
        title: `Applied "${preset.name}". Click Done to save.`,
        type: "info",
      });
    }
  };

  const handleDeleteSavedLayout = (preset: SavedLayoutPreset) => {
    const nextSaved = savedCustomLayouts.filter((s) => s.id !== preset.id);
    void persistPrefs(
      {
        hidden: savedOrgPrefs.hidden,
        order: savedOrgPrefs.order,
        layouts: savedOrgPrefs.layouts ?? {},
        savedLayouts: nextSaved,
      },
      { silent: true },
    ).then(() => {
      toast.add({ title: `Deleted "${preset.name}".`, type: "success" });
    });
  };

  return (
    <ScrollArea className="h-full min-h-0 w-full">
      <div
        className={`w-full px-4 py-4 md:px-6 md:py-5 ${
          editMode ? "pb-32 md:pb-24" : "pb-24 md:pb-8"
        }`}
        onContextMenu={handleContextMenu}
      >
      {/* Theme-matched overrides for react-grid-layout placeholder & resize handle */}
      <style>{`
        .xanos-rgl .react-grid-item.react-grid-placeholder {
          background: color-mix(in oklab, var(--primary) 10%, transparent) !important;
          border: 2px dashed color-mix(in oklab, var(--primary) 50%, transparent) !important;
          border-radius: min(var(--radius-4xl, 24px), 24px) !important;
          opacity: 1 !important;
        }
        .xanos-rgl .react-grid-item.react-draggable-dragging {
          z-index: 30;
          box-shadow: 0 18px 40px rgba(0, 0, 0, 0.28);
          border-radius: min(var(--radius-4xl, 24px), 24px);
        }
        .xanos-rgl .react-grid-item > .react-resizable-handle::after {
          border-right-color: color-mix(in oklab, var(--foreground) 45%, transparent);
          border-bottom-color: color-mix(in oklab, var(--foreground) 45%, transparent);
          right: 10px;
          bottom: 10px;
          width: 7px;
          height: 7px;
        }
      `}</style>

      <div ref={containerRef} className="w-full">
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
                Right-click anywhere to manage your dashboard widgets.
              </p>
              <Button
                size="sm"
                variant="outline"
                className="mt-2"
                onClick={openWidgetsPanel}
              >
                <SlidersHorizontal className="mr-1.5 size-3.5" />
                Manage Widgets
              </Button>
            </CardContent>
          </Card>
        ) : (
          gridWidth > 0 && (
            <ResponsiveGridLayout
              className="xanos-rgl"
              width={gridWidth}
              layouts={responsiveLayouts}
              breakpoints={BREAKPOINTS}
              cols={COLS}
              rowHeight={ROW_HEIGHT}
              margin={GRID_MARGIN}
              containerPadding={[0, 0]}
              compactor={verticalCompactor}
              dragConfig={{
                enabled: editMode,
                cancel: "[data-no-drag]",
                threshold: 4,
                enableUserSelectHack: false,
              }}
              resizeConfig={{
                enabled: editMode,
                handles: ["se"],
                enableUserSelectHack: false,
              }}
              onLayoutChange={handleLayoutChange}
            >
              {visibleWidgets.map(({ fullId, widget }) => {
                const WidgetComponent = widget.component;
                return (
                  <div
                    key={fullId}
                    className={`group relative h-full w-full overflow-visible ${CARD_RADIUS_CLASS} ${
                      editMode
                        ? "cursor-grab select-none active:cursor-grabbing"
                        : ""
                    }`}
                  >
                    {editMode && (
                      <>
                        <div
                          className={`pointer-events-none absolute inset-0 z-10 ${CARD_RADIUS_CLASS} border border-dashed border-primary/55 transition-colors group-hover:border-primary/85`}
                        />
                        <button
                          type="button"
                          data-no-drag
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleWidget(fullId, false);
                          }}
                          title="Hide widget"
                          aria-label={`Hide ${widget.title}`}
                          className="absolute -top-2 -right-2 z-20 flex size-6 items-center justify-center rounded-full border bg-background text-muted-foreground shadow-sm transition-colors hover:border-destructive/50 hover:bg-destructive hover:text-destructive-foreground"
                        >
                          <EyeOff className="size-3" />
                        </button>
                      </>
                    )}
                    <div
                      className={`h-full w-full ${CARD_RADIUS_CLASS} [&>*]:h-full ${
                        editMode ? "pointer-events-none select-none" : ""
                      }`}
                    >
                      <WidgetComponent key={dataRefreshTick} context={widgetContext} />
                    </div>
                  </div>
                );
              })}
            </ResponsiveGridLayout>
          )
        )}
      </div>

      {/* Floating Edit Mode Toolbar */}
      {editMode && (
        <div className="fixed bottom-20 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1.5 rounded-full border bg-popover/95 px-2.5 py-1.5 shadow-xl backdrop-blur-md md:bottom-6">
          <div className="flex items-center gap-2 px-2">
            <span className="size-2 animate-pulse rounded-full bg-primary" />
            <span className="text-xs font-medium whitespace-nowrap">
              Edit Mode
            </span>
          </div>
          <div className="h-4 w-px bg-border" />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 rounded-full px-2.5 text-xs"
            onClick={openWidgetsPanel}
          >
            <SlidersHorizontal className="mr-1.5 size-3.5" />
            Widgets
          </Button>
          <Popover open={layoutsOpen} onOpenChange={setLayoutsOpen}>
            <PopoverTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 rounded-full px-2.5 text-xs"
                />
              }
            >
              <LayoutTemplate className="mr-1.5 size-3.5" />
              Layouts
            </PopoverTrigger>
            <PopoverContent
              side="top"
              sideOffset={10}
              className="w-72 gap-2 rounded-xl p-2"
            >
              <div className="px-2 pt-1 pb-0.5">
                <p className="text-xs font-semibold">Quick Layouts</p>
                <p className="text-[11px] text-muted-foreground">
                  Auto-arrange visible widgets in one click.
                </p>
              </div>
              <div className="grid gap-1">
                {LAYOUT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyPreset(preset.id, false)}
                    className="flex items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted"
                  >
                    <PresetPreview id={preset.id} />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium">{preset.label}</p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {preset.description}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
              {savedCustomLayouts.length > 0 && (
                <>
                  <div className="my-1 h-px bg-border" />
                  <div className="px-2 pt-0.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                    Saved Layouts
                  </div>
                  <div className="grid max-h-40 gap-0.5 overflow-y-auto">
                    {savedCustomLayouts.map((preset) => (
                      <div
                        key={preset.id}
                        className="group/saved flex items-center gap-1 rounded-lg px-2 py-1.5 hover:bg-muted"
                      >
                        <button
                          type="button"
                          onClick={() => handleApplySavedLayout(preset, false)}
                          className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs font-medium"
                        >
                          <Bookmark className="size-3.5 shrink-0 text-primary" />
                          <span className="truncate">{preset.name}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSavedLayout(preset)}
                          title="Delete saved layout"
                          className="rounded p-1 text-muted-foreground opacity-60 transition-colors hover:bg-destructive/15 hover:text-destructive hover:opacity-100"
                        >
                          <Trash2 className="size-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}
              <div className="my-1 h-px bg-border" />
              <button
                type="button"
                onClick={handleOpenSaveLayout}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-xs font-medium text-primary transition-colors hover:bg-primary/10"
              >
                <BookmarkPlus className="size-3.5" />
                Save Current Layout...
              </button>
            </PopoverContent>
          </Popover>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 rounded-full px-2.5 text-xs text-muted-foreground"
            disabled={savingPrefs}
            onClick={handleResetDraft}
          >
            <RotateCcw className="mr-1.5 size-3.5" />
            Reset
          </Button>
          <div className="h-4 w-px bg-border" />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 rounded-full px-2.5 text-xs"
            disabled={savingPrefs}
            onClick={cancelEditMode}
          >
            <X className="mr-1 size-3.5" />
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            className="h-7 rounded-full px-3 text-xs"
            disabled={savingPrefs}
            onClick={handleSaveEdit}
          >
            {savingPrefs ? (
              <Loader2 className="mr-1.5 size-3.5 animate-spin" />
            ) : (
              <Check className="mr-1.5 size-3.5" />
            )}
            Done
          </Button>
        </div>
      )}

      {/* Right-click Context Menu */}
      {ctxMenu && (
        <div
          style={{ left: ctxMenu.x, top: ctxMenu.y }}
          className="fixed z-50 w-56 overflow-hidden rounded-xl border bg-popover p-1 text-popover-foreground shadow-lg"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => {
              setCtxMenu(null);
              if (editMode) {
                handleSaveEdit();
              } else {
                enterEditMode();
              }
            }}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium hover:bg-muted"
          >
            <Pencil className="size-3.5 text-muted-foreground" />
            {editMode ? "Save & Exit Edit" : "Edit Dashboard"}
          </button>
          <button
            type="button"
            onClick={() => {
              setCtxMenu(null);
              openWidgetsPanel();
            }}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium hover:bg-muted"
          >
            <SlidersHorizontal className="size-3.5 text-muted-foreground" />
            Manage Widgets
          </button>
          <div className="my-1 h-px bg-border" />
          <div className="px-2.5 pt-1 pb-0.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
            Layouts
          </div>
          <div className="flex flex-col">
            {LAYOUT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setCtxMenu(null);
                  handleApplyPreset(preset.id, !editMode);
                }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium hover:bg-muted"
              >
                <LayoutTemplate className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="truncate">{preset.label}</span>
              </button>
            ))}
          </div>
          {savedCustomLayouts.length > 0 && (
            <>
              <div className="my-1 h-px bg-border" />
              <div className="px-2.5 pt-1 pb-0.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                Saved Layouts
              </div>
              <div className="flex max-h-40 flex-col overflow-y-auto">
                {savedCustomLayouts.map((preset) => (
                  <div
                    key={preset.id}
                    className="flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-muted"
                  >
                    <button
                      type="button"
                      onClick={() => handleApplySavedLayout(preset, !editMode)}
                      className="flex min-w-0 flex-1 items-center gap-2 rounded px-1 py-1 text-left text-xs font-medium"
                    >
                      <Bookmark className="size-3.5 shrink-0 text-primary" />
                      <span className="truncate">{preset.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSavedLayout(preset)}
                      title="Delete saved layout"
                      className="rounded p-1 text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
          <div className="my-1 h-px bg-border" />
          <button
            type="button"
            onClick={handleOpenSaveLayout}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium text-primary hover:bg-primary/10"
          >
            <BookmarkPlus className="size-3.5" />
            Save Current Layout...
          </button>
          <button
            type="button"
            onClick={() => {
              setCtxMenu(null);
              void persistPrefs(
                { hidden: [], order: [], layouts: {} },
                { exitEdit: true, closePanel: true },
              );
            }}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <RotateCcw className="size-3.5" />
            Reset Default Layout
          </button>
        </div>
      )}

      {/* Manage Widgets Panel */}
      <Sheet
        open={widgetsOpen}
        onOpenChange={(open) => {
          setWidgetsOpen(open);
          if (!open && !editMode) {
            setDraftHidden(savedOrgPrefs.hidden);
            setDraftOrder(savedOrgPrefs.order);
            setDraftLayouts(savedOrgPrefs.layouts ?? {});
          }
        }}
      >
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="space-y-3 border-b px-5 py-4">
            <div className="flex items-start justify-between gap-2 pr-6">
              <div>
                <SheetTitle className="text-base">
                  Dashboard Widgets
                </SheetTitle>
                <SheetDescription className="mt-0.5 text-xs">
                  Choose which widgets appear on {org.name}.
                </SheetDescription>
              </div>
              <Badge variant="secondary" className="shrink-0 font-normal">
                {enabledCount}/{availableWidgets.length} active
              </Badge>
            </div>

            <div className="flex flex-col gap-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={widgetQuery}
                  onChange={(e) => setWidgetQuery(e.target.value)}
                  placeholder="Search widgets..."
                  className="h-8 pl-8 text-xs"
                />
              </div>
              <div className="flex items-center gap-1">
                {(
                  [
                    { key: "all", label: `All (${availableWidgets.length})` },
                    { key: "active", label: `Active (${enabledCount})` },
                    { key: "hidden", label: `Hidden (${hiddenCount})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setWidgetFilter(tab.key)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      widgetFilter === tab.key
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </SheetHeader>

          <ScrollArea className="min-h-0 flex-1">
            {groupedWidgets.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-1.5 px-5 py-14 text-center">
                <Search className="size-5 text-muted-foreground/50" />
                <p className="text-sm font-medium">No matching widgets</p>
                <p className="text-xs text-muted-foreground">
                  Try a different search term or filter.
                </p>
              </div>
            ) : (
                <div className="space-y-5 px-5 py-4">
                  <section className="space-y-2">
                    <div className="flex items-center gap-2">
                      <LayoutTemplate className="size-3.5 text-muted-foreground" />
                      <span className="text-xs font-semibold tracking-wide uppercase">
                        Quick Layouts
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {LAYOUT_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleApplyPreset(preset.id, false)}
                          className="flex items-center gap-2.5 rounded-xl border bg-card p-2.5 text-left transition-colors hover:border-primary/40 hover:bg-muted/40"
                        >
                          <PresetPreview id={preset.id} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium">
                              {preset.id === "focus" ? "Focus" : preset.label}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </section>

                  {groupedWidgets.map(({ app, total, activeCount, items }) => {
                  const AppIcon = app.icon;
                  const allEnabled = activeCount === total;
                  return (
                    <section key={app.id} className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {AppIcon && (
                            <span className="flex size-6 items-center justify-center rounded-md bg-muted text-foreground">
                              <AppIcon className="size-3.5" />
                            </span>
                          )}
                          <span className="text-xs font-semibold tracking-wide uppercase">
                            {app.name}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {activeCount}/{total}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleAppWidgets(app.id, !allEnabled)
                          }
                          className="text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
                        >
                          {allEnabled ? "Hide all" : "Show all"}
                        </button>
                      </div>

                      <div className="divide-y rounded-xl border bg-card">
                        {items.map((item) => {
                          const enabled = isWidgetEnabled(item);
                          return (
                            <label
                              key={item.fullId}
                              className="flex cursor-pointer items-center justify-between gap-3 px-3.5 py-3 transition-colors hover:bg-muted/40"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`truncate text-sm font-medium ${
                                      enabled ? "" : "text-muted-foreground"
                                    }`}
                                  >
                                    {item.widget.title}
                                  </span>
                                  <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                    {sizeLabel(item.widget.size)}
                                  </span>
                                </div>
                                {item.widget.description && (
                                  <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                                    {item.widget.description}
                                  </p>
                                )}
                              </div>
                              <Switch
                                checked={enabled}
                                onCheckedChange={(checked) =>
                                  handleToggleWidget(
                                    item.fullId,
                                    Boolean(checked),
                                  )
                                }
                              />
                            </label>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </ScrollArea>

          <SheetFooter className="flex-row items-center justify-between border-t bg-card px-5 py-3.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={savingPrefs}
              onClick={handleResetDraft}
            >
              Reset
            </Button>
            <div className="flex items-center gap-2">
              {editMode ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setWidgetsOpen(false)}
                >
                  Done
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setDraftHidden(savedOrgPrefs.hidden);
                      setDraftOrder(savedOrgPrefs.order);
                      setDraftLayouts(savedOrgPrefs.layouts ?? {});
                      setWidgetsOpen(false);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={savingPrefs}
                    onClick={handleSaveEdit}
                  >
                    {savingPrefs && (
                      <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                    )}
                    Save
                  </Button>
                </>
              )}
            </div>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* Save Custom Layout Dialog */}
      <Dialog open={saveDialogOpen} onOpenChange={setSaveDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Save Layout</DialogTitle>
            <DialogDescription>
              Save the current widget arrangement and visibility as a reusable
              preset for {org.name}.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleConfirmSaveLayout();
            }}
            className="space-y-4"
          >
            <Input
              autoFocus
              value={saveLayoutName}
              onChange={(e) => setSaveLayoutName(e.target.value)}
              placeholder="e.g. Morning View, Sales Focus"
              maxLength={40}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSaveDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={savingPrefs || !saveLayoutName.trim()}
              >
                {savingPrefs && (
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                )}
                Save Layout
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      </div>
    </ScrollArea>
  );
}
