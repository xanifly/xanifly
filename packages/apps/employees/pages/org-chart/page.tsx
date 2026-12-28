import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ChevronDown,
  ChevronRight,
  Maximize2,
  Minimize2,
  Minus,
  Network,
  Plus,
  RotateCcw,
  Search,
  Users,
} from "lucide-react";
import { useSync } from "xansync";
import { Drawer } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Button,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Input,
  SectionPageHeader,
  Skeleton,
} from "xanos/ui";
import { loadOrgStaff, type StaffMember } from "../../lib/staffLoader";
import { employeesPermission } from "../../permission";

type OrgNode = {
  id: number;
  name: string;
  avatar: string | null;
  roleTitle: string;
  department: string | null;
  status: string;
  staff: StaffMember;
  children: OrgNode[];
};

type EdgePath = {
  id: string;
  d: string;
  highlighted: boolean;
};

const STATUS_DOT: Record<string, string> = {
  active: "bg-emerald-500",
  probation: "bg-sky-500",
  on_leave: "bg-amber-500",
  suspended: "bg-orange-500",
  resigned: "bg-slate-400",
  terminated: "bg-rose-500",
};

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "EM"
  );
}

function FlowOrgNode({
  node,
  canManage,
  onEdit,
  depth = 0,
  searchQuery,
  collapsedIds,
  onToggleCollapse,
  registerNode,
  hasParent,
}: {
  node: OrgNode;
  canManage: boolean;
  onEdit: (raw: any) => void;
  depth?: number;
  searchQuery: string;
  collapsedIds: Set<number>;
  onToggleCollapse: (id: number) => void;
  registerNode: (id: number, el: HTMLDivElement | null) => void;
  hasParent: boolean;
}) {
  const hasChildren = node.children.length > 0;
  const isCollapsed = collapsedIds.has(node.id);
  const isMatch =
    searchQuery.length > 0 &&
    `${node.name} ${node.roleTitle} ${node.department ?? ""}`
      .toLowerCase()
      .includes(searchQuery);
  const isDimmed = searchQuery.length > 0 && !isMatch;

  return (
    <div className="flex flex-col items-center">
      {/* Node Card */}
      <div
        ref={(el) => registerNode(node.id, el)}
        data-org-node="true"
        onClick={() => {
          if (canManage) onEdit(node.staff);
        }}
        className={[
          "group relative z-10 w-60 overflow-visible rounded-xl border bg-card shadow-sm transition-all select-none",
          depth === 0
            ? "border-primary/45 shadow-[0_2px_12px_rgba(0,0,0,0.08)]"
            : "border-foreground/12 hover:border-primary/45 dark:border-border",
          canManage ? "cursor-pointer hover:shadow-md" : "",
          isMatch
            ? "scale-[1.03] border-primary ring-2 ring-primary/50 shadow-[0_0_0_4px_color-mix(in_oklab,var(--primary)_18%,transparent)]"
            : "",
          isDimmed ? "opacity-30 grayscale-[40%]" : "",
        ].join(" ")}
      >
        {/* Top port dot */}
        {hasParent && (
          <span className="pointer-events-none absolute -top-1.5 left-1/2 z-20 size-3 -translate-x-1/2 rounded-full border-2 border-primary bg-background" />
        )}

        <div className="flex items-center gap-3 p-3.5">
          <div className="relative shrink-0">
            <Avatar className="size-10 border">
              {node.avatar && <AvatarImage src={node.avatar} alt={node.name} />}
              <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                {getInitials(node.name)}
              </AvatarFallback>
            </Avatar>
            <span
              title={node.status.replace("_", " ")}
              className={[
                "absolute right-0 bottom-0 size-2.5 rounded-full ring-2 ring-card",
                STATUS_DOT[node.status] ?? "bg-slate-400",
              ].join(" ")}
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold leading-tight">
              {node.name}
            </div>
            <div className="mt-1 truncate text-xs text-muted-foreground">
              {node.department
                ? `${node.roleTitle} · ${node.department}`
                : node.roleTitle}
            </div>
          </div>
        </div>

        {/* Bottom port / expand-collapse pill */}
        {hasChildren ? (
          <button
            type="button"
            data-org-node="true"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse(node.id);
            }}
            className="absolute -bottom-3 left-1/2 z-20 inline-flex h-6 -translate-x-1/2 cursor-pointer items-center gap-0.5 rounded-full border border-primary/40 bg-background px-2 text-[10px] font-semibold text-primary shadow-xs transition-colors hover:bg-primary hover:text-primary-foreground"
            title={isCollapsed ? "Expand team" : "Collapse team"}
          >
            <Users className="size-2.5" />
            <span>{node.children.length}</span>
            {isCollapsed ? (
              <ChevronRight className="size-3" />
            ) : (
              <ChevronDown className="size-3" />
            )}
          </button>
        ) : null}
      </div>

      {/* Children row — spaced cleanly for curved SVG connectors */}
      {hasChildren && !isCollapsed && (
        <div className="mt-16 flex items-start justify-center gap-8">
          {node.children.map((child) => (
            <FlowOrgNode
              key={child.id}
              node={child}
              canManage={canManage}
              onEdit={onEdit}
              depth={depth + 1}
              searchQuery={searchQuery}
              collapsedIds={collapsedIds}
              onToggleCollapse={onToggleCollapse}
              registerNode={registerNode}
              hasParent
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function EmployeeOrgChartPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const canManage = employeesPermission.has("manage");

  const [search, setSearch] = useState("");
  const [collapsedIds, setCollapsedIds] = useState<Set<number>>(new Set());
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [edges, setEdges] = useState<EdgePath[]>([]);
  const [svgSize, setSvgSize] = useState({ w: 0, h: 0 });

  const panStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(
    null,
  );
  const canvasRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const nodeElsRef = useRef<Map<number, HTMLDivElement>>(new Map());

  const registerNode = useCallback((id: number, el: HTMLDivElement | null) => {
    if (el) nodeElsRef.current.set(id, el);
    else nodeElsRef.current.delete(id);
  }, []);

  const toggleCollapse = useCallback((id: number) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const state = useSync(async () => {
    if (!orgId) {
      return {
        roots: [] as OrgNode[],
        totalEmployees: 0,
        totalDepartments: 0,
      };
    }
    const staff = await loadOrgStaff(orgId);
    const deptSet = new Set<string>();
    const map = new Map<number, OrgNode>();
    for (const s of staff) {
      if (s.departmentName) deptSet.add(s.departmentName);
      map.set(s.teamId, {
        id: s.teamId,
        name: s.name,
        avatar: s.avatar,
        roleTitle: s.designationTitle,
        department: s.departmentName,
        status: s.status,
        staff: s,
        children: [],
      });
    }

    const roots: OrgNode[] = [];
    for (const s of staff) {
      const node = map.get(s.teamId)!;
      const mgrId = s.managerId ?? 0;
      if (mgrId && mgrId !== node.id && map.has(mgrId)) {
        map.get(mgrId)!.children.push(node);
      } else {
        roots.push(node);
      }
    }

    return {
      roots,
      totalEmployees: staff.length,
      totalDepartments: deptSet.size,
    };
  }, [orgId]);

  const roots = state.data?.roots ?? [];
  const totalEmployees = state.data?.totalEmployees ?? 0;
  const totalDepartments = state.data?.totalDepartments ?? 0;
  const searchQuery = useMemo(() => search.trim().toLowerCase(), [search]);

  // Measure node positions inside unscaled stage coordinates and compute smooth cubic Bézier edges
  const recomputeEdges = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const stageRect = stage.getBoundingClientRect();
    const scale = zoom || 1;
    setSvgSize({
      w: stage.scrollWidth,
      h: stage.scrollHeight,
    });

    const nextEdges: EdgePath[] = [];

    const walk = (node: OrgNode) => {
      if (collapsedIds.has(node.id)) return;
      const parentEl = nodeElsRef.current.get(node.id);
      if (!parentEl) return;

      const pRect = parentEl.getBoundingClientRect();
      const x1 = (pRect.left - stageRect.left + pRect.width / 2) / scale;
      const y1 = (pRect.bottom - stageRect.top) / scale;

      for (const child of node.children) {
        const childEl = nodeElsRef.current.get(child.id);
        if (childEl) {
          const cRect = childEl.getBoundingClientRect();
          const x2 = (cRect.left - stageRect.left + cRect.width / 2) / scale;
          const y2 = (cRect.top - stageRect.top) / scale;
          const midY = y1 + (y2 - y1) * 0.5;
          const d = `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;

          const highlighted =
            searchQuery.length > 0 &&
            `${child.name} ${child.roleTitle} ${child.department ?? ""}`
              .toLowerCase()
              .includes(searchQuery);

          nextEdges.push({ id: `${node.id}-${child.id}`, d, highlighted });
        }
        walk(child);
      }
    };

    for (const root of roots) walk(root);
    setEdges(nextEdges);
  }, [roots, collapsedIds, zoom, searchQuery]);

  useLayoutEffect(() => {
    recomputeEdges();
    const id = requestAnimationFrame(recomputeEdges);
    return () => cancelAnimationFrame(id);
  }, [recomputeEdges]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => recomputeEdges());
    ro.observe(stage);
    return () => ro.disconnect();
  }, [recomputeEdges]);

  if (!workspace) return null;

  const handleEdit = (staff: StaffMember) => {
    Drawer.open(
      "employees:employee",
      { staff },
      {
        title: `HR Profile — ${staff.name}`,
        onSuccess: () => void state.reload(),
      },
    );
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("[data-org-node='true']")) return;
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsPanning(true);
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!panStartRef.current) return;
    setPan({
      x: panStartRef.current.origX + (e.clientX - panStartRef.current.x),
      y: panStartRef.current.origY + (e.clientY - panStartRef.current.y),
    });
  };

  const handlePointerUp = () => {
    panStartRef.current = null;
    setIsPanning(false);
  };

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement === canvasRef.current));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    const el = canvasRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement === el) {
        await document.exitFullscreen();
      } else {
        await el.requestFullscreen();
      }
    } catch {
      // fallback: ignore if blocked by browser
    }
  }, []);

  const handleReset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <div className="flex flex-col gap-4">
      <SectionPageHeader
        title="Employee Chart"
        description={
          state.isLoading
            ? "Loading employee hierarchy..."
            : `${totalEmployees} employees · ${roots.length} top-level · ${totalDepartments} departments`
        }
        actions={
          !state.isLoading && totalEmployees > 0 && (
            <div className="relative w-56">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearch(val);
                  if (val.trim()) setCollapsedIds(new Set());
                }}
                placeholder="Search employee..."
                className="h-8 pl-8 text-xs"
              />
            </div>
          )
        }
      />

      {state.isLoading ? (
        <div
          className="relative flex min-h-[540px] flex-col items-center justify-start overflow-hidden rounded-xl border border-foreground/12 bg-[color-mix(in_oklab,var(--background)_95%,black_5%)] p-12 dark:border-border dark:bg-[color-mix(in_oklab,var(--background)_75%,black_25%)]"
          style={{
            backgroundImage:
              "radial-gradient(color-mix(in oklab, var(--foreground) 14%, transparent) 1.25px, transparent 1.25px)",
            backgroundSize: "20px 20px",
          }}
        >
          {/* Root node skeleton */}
          <div className="flex w-60 items-center gap-3 rounded-xl border border-foreground/12 bg-card p-3.5 shadow-sm dark:border-border">
            <Skeleton className="size-10 shrink-0 rounded-full" />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-3 w-36" />
            </div>
          </div>

          {/* Connector lines skeleton */}
          <div className="h-8 w-px bg-muted-foreground/25" />
          <div className="h-px w-[520px] max-w-[75%] bg-muted-foreground/25" />
          <div className="grid w-[560px] max-w-full grid-cols-3 justify-items-center gap-8">
            <div className="h-8 w-px bg-muted-foreground/25" />
            <div className="h-8 w-px bg-muted-foreground/25" />
            <div className="h-8 w-px bg-muted-foreground/25" />
          </div>

          {/* Child nodes skeleton */}
          <div className="flex flex-wrap items-start justify-center gap-8">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="flex w-60 items-center gap-3 rounded-xl border border-foreground/12 bg-card p-3.5 shadow-sm dark:border-border"
              >
                <Skeleton className="size-10 shrink-0 rounded-full" />
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-3 w-32" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : roots.length === 0 ? (
        <Empty className="rounded-xl border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Network />
            </EmptyMedia>
            <EmptyTitle>No employees to visualize</EmptyTitle>
            <EmptyDescription>
              Add employees and set &quot;Reports To&quot; to build your employee chart.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={[
            "relative overflow-hidden bg-[color-mix(in_oklab,var(--background)_95%,black_5%)] dark:bg-[color-mix(in_oklab,var(--background)_75%,black_25%)]",
            isFullscreen
              ? "h-screen w-screen rounded-none border-0"
              : "min-h-[540px] rounded-xl border border-foreground/12 dark:border-border",
            isPanning ? "cursor-grabbing" : "cursor-grab",
          ].join(" ")}
          style={{
            backgroundImage:
              "radial-gradient(color-mix(in oklab, var(--foreground) 14%, transparent) 1.25px, transparent 1.25px)",
            backgroundSize: "20px 20px",
            backgroundPosition: `${pan.x}px ${pan.y}px`,
          }}
        >
          {/* Transformed flow stage */}
          <div
            className="flex min-h-[540px] w-full items-start justify-center p-12"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: "top center",
            }}
          >
            <div ref={stageRef} className="relative flex min-w-max items-start gap-12">
              {/* Curved Bézier edge layer */}
              <svg
                width={svgSize.w}
                height={svgSize.h}
                className="pointer-events-none absolute top-0 left-0 z-0 overflow-visible"
              >
                {edges.map((edge) => (
                  <path
                    key={edge.id}
                    d={edge.d}
                    fill="none"
                    stroke={
                      edge.highlighted
                        ? "var(--primary)"
                        : "color-mix(in oklab, var(--muted-foreground) 45%, transparent)"
                    }
                    strokeWidth={edge.highlighted ? 2.5 : 2}
                    strokeLinecap="round"
                  />
                ))}
              </svg>

              {roots.map((root) => (
                <FlowOrgNode
                  key={root.id}
                  node={root}
                  canManage={canManage}
                  onEdit={handleEdit}
                  searchQuery={searchQuery}
                  collapsedIds={collapsedIds}
                  onToggleCollapse={toggleCollapse}
                  registerNode={registerNode}
                  hasParent={false}
                />
              ))}
            </div>
          </div>

          {/* Floating flow controls */}
          <div
            data-org-node="true"
            className="absolute bottom-4 left-4 z-30 flex items-center gap-1 rounded-lg border bg-card/95 p-1 shadow-sm backdrop-blur"
          >
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              title="Zoom out"
              onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.15).toFixed(2)))}
            >
              <Minus className="size-3.5" />
            </Button>
            <span className="min-w-11 text-center font-mono text-[11px] font-medium tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              title="Zoom in"
              onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.15).toFixed(2)))}
            >
              <Plus className="size-3.5" />
            </Button>
            <span className="mx-0.5 h-4 w-px bg-border" />
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              title="Reset view"
              onClick={handleReset}
            >
              <RotateCcw className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
              onClick={() => void handleToggleFullscreen()}
            >
              {isFullscreen ? (
                <Minimize2 className="size-3.5" />
              ) : (
                <Maximize2 className="size-3.5" />
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
