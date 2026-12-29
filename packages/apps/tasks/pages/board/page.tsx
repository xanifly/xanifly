import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlignLeft,
  Calendar as CalendarIcon,
  CheckSquare,
  CircleCheck,
  CircleDashed,
  CircleDot,
  CirclePause,
  Flag,
  MessageSquare,
  MoreHorizontal,
  Plus,
  Repeat,
  Search,
  Siren,
  UserRound,
} from "lucide-react";
import {
  Draggable,
  Droppable,
  XandripProvider,
  type XandripState,
} from "xandrip";
import { useSync } from "xansync";
import { Auth, Drawer, extractRelationId } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Input,
  SectionPageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  toast,
} from "xanos/ui";
import {
  TASK_PRIORITIES,
  TaskModel,
  type TaskPriority,
  type TaskRecurrence,
  type TaskStatus,
} from "../../db";
import { Tasks } from "../../lib/tasks";
import {
  TASK_COVER_COLORS,
  TASK_LABEL_COLOR_CLASSES,
  TASK_PRIORITY_META,
  TASK_RECURRENCE_META,
  TASK_STATUS_META,
  collectUniqueTaskLabels,
  isTaskDueToday,
  isTaskOverdue,
  parseTaskLabels,
  resolveTaskAssignees,
} from "../../lib/tasksUtils";
import {
  fetchOrgTeamMembers,
  resolveUserTeamMemberId,
  type OrgTeamMember,
} from "../../lib/teamMembers";
import { tasksPermission } from "../../permission";

const BOARD_COLUMNS: TaskStatus[] = [
  "todo",
  "in_progress",
  "waiting",
  "completed",
];

const COLUMN_THEME: Record<
  TaskStatus,
  {
    bg: string;
    headerText: string;
    countText: string;
    footerAction: string;
    Icon: typeof CircleDot;
    iconClass: string;
  }
> = {
  todo: {
    bg: "bg-violet-50/75 border border-violet-200/55 dark:bg-violet-950/30 dark:border-violet-500/15",
    headerText: "text-violet-950 dark:text-violet-100",
    countText: "text-violet-600/80 dark:text-violet-300/80",
    footerAction:
      "text-violet-700/80 hover:bg-violet-500/10 hover:text-violet-950 dark:text-violet-300/80 dark:hover:bg-white/[0.06] dark:hover:text-violet-100",
    Icon: CircleDashed,
    iconClass: "text-violet-600 dark:text-violet-400",
  },
  in_progress: {
    bg: "bg-sky-50/80 border border-sky-200/60 dark:bg-sky-950/35 dark:border-sky-500/15",
    headerText: "text-sky-950 dark:text-sky-100",
    countText: "text-sky-600/80 dark:text-sky-300/80",
    footerAction:
      "text-sky-700/80 hover:bg-sky-500/10 hover:text-sky-950 dark:text-sky-300/80 dark:hover:bg-white/[0.06] dark:hover:text-sky-100",
    Icon: CircleDot,
    iconClass: "text-sky-600 dark:text-sky-400",
  },
  waiting: {
    bg: "bg-amber-50/75 border border-amber-200/60 dark:bg-amber-950/30 dark:border-amber-500/15",
    headerText: "text-amber-950 dark:text-amber-100",
    countText: "text-amber-700/80 dark:text-amber-300/80",
    footerAction:
      "text-amber-700/80 hover:bg-amber-500/10 hover:text-amber-950 dark:text-amber-300/80 dark:hover:bg-white/[0.06] dark:hover:text-amber-100",
    Icon: CirclePause,
    iconClass: "text-amber-600 dark:text-amber-400",
  },
  completed: {
    bg: "bg-emerald-50/75 border border-emerald-200/60 dark:bg-emerald-950/30 dark:border-emerald-500/15",
    headerText: "text-emerald-950 dark:text-emerald-100",
    countText: "text-emerald-700/80 dark:text-emerald-300/80",
    footerAction:
      "text-emerald-700/80 hover:bg-emerald-500/10 hover:text-emerald-950 dark:text-emerald-300/80 dark:hover:bg-white/[0.06] dark:hover:text-emerald-100",
    Icon: CircleCheck,
    iconClass: "text-emerald-600 dark:text-emerald-400",
  },
  cancelled: {
    bg: "bg-slate-100/80 border border-slate-200/70 dark:bg-slate-900/50 dark:border-white/[0.06]",
    headerText: "text-slate-800 dark:text-slate-100",
    countText: "text-slate-500 dark:text-slate-400",
    footerAction:
      "text-slate-500 hover:bg-black/5 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-slate-100",
    Icon: CircleDashed,
    iconClass: "text-slate-500 dark:text-slate-400",
  },
};

const PRIORITY_FLAG_STYLE: Record<TaskPriority, string> = {
  low: "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  medium:
    "bg-amber-500/12 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  high: "bg-orange-500/12 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300",
  urgent: "bg-rose-500/15 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
};

const AVATAR_TONES = [
  "bg-sky-500/15 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300",
  "bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
  "bg-violet-500/15 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300",
  "bg-amber-500/15 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
  "bg-indigo-500/15 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300",
  "bg-rose-500/15 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
];

function getAvatarTone(name: string): string {
  let sum = 0;
  for (let i = 0; i < name.length; i++) sum += name.charCodeAt(i);
  return AVATAR_TONES[sum % AVATAR_TONES.length]!;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

function formatBoardDate(ymd?: string | null): string {
  if (!ymd) return "";
  const d = new Date(`${ymd}T00:00:00`);
  if (Number.isNaN(d.getTime())) return ymd;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function TaskCardContent({
  task,
  col,
  assignees,
  subCount,
  comCount,
}: {
  task: any;
  col: TaskStatus;
  assignees: OrgTeamMember[];
  subCount?: { done: number; total: number };
  comCount: number;
}) {
  const overdue = isTaskOverdue(task.dueDate, col);
  const dueToday = isTaskDueToday(task.dueDate, col);
  const prioKey = (task.priority as TaskPriority) || "medium";
  const prioLabel = TASK_PRIORITY_META[prioKey]?.label ?? prioKey;
  const recurrence = (task.recurrence as TaskRecurrence) || "none";
  const labels = parseTaskLabels(task.labels);
  const cover = TASK_COVER_COLORS.find((c) => c.key === task.coverColor);
  const hasDesc = Boolean(
    typeof task.description === "string" && task.description.trim(),
  );

  const dateText = dueToday
    ? "Today"
    : task.dueDate
      ? formatBoardDate(task.dueDate)
      : "";

  const datePillClass =
    overdue || dueToday
      ? "bg-rose-500/12 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
      : "bg-slate-100 text-slate-600 dark:bg-white/[0.07] dark:text-slate-300";

  return (
    <div className="overflow-hidden rounded-xl">
      {cover && <div className={`h-1.5 w-full ${cover.strip}`} />}

      <div className="flex flex-col gap-2.5 p-3">
        {/* Colored labels row */}
        {labels.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            {labels.map((lbl) => (
              <span
                key={lbl.id}
                className={`inline-flex h-4 items-center rounded px-1.5 text-[10px] font-semibold leading-none ${TASK_LABEL_COLOR_CLASSES[lbl.color]?.pill ?? ""}`}
              >
                {lbl.name}
              </span>
            ))}
          </div>
        )}

        {/* Title */}
        <div
          className={[
            "text-[13.5px] font-medium leading-snug tracking-[-0.01em]",
            col === "completed"
              ? "text-slate-400 line-through"
              : "text-slate-900 dark:text-slate-100",
          ].join(" ")}
        >
          {task.title}
        </div>

        {/* Clean Trello-style bottom icon bar */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-300">
            <span
              title={`${prioLabel} priority`}
              className={`inline-flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded ${PRIORITY_FLAG_STYLE[prioKey]}`}
            >
              {prioKey === "urgent" ? (
                <Siren className="size-3" />
              ) : (
                <Flag className="size-2.5" />
              )}
            </span>

            {dateText && (
              <span
                className={`inline-flex h-5.5 items-center gap-1 rounded px-1.5 font-medium tabular-nums ${datePillClass}`}
              >
                <CalendarIcon className="size-3" />
                {dateText}
              </span>
            )}

            {hasDesc && (
              <span
                title="Has description"
                className="inline-flex h-5.5 items-center justify-center px-0.5 text-slate-500 dark:text-slate-300"
              >
                <AlignLeft className="size-3.5" />
              </span>
            )}

            {comCount > 0 && (
              <span className="inline-flex h-5.5 items-center gap-1 text-slate-500 dark:text-slate-300 tabular-nums">
                <MessageSquare className="size-3" />
                {comCount}
              </span>
            )}

            {subCount && subCount.total > 0 && (
              <span
                className={[
                  "inline-flex h-5.5 items-center gap-1 rounded px-1.5 font-medium tabular-nums",
                  subCount.done === subCount.total
                    ? "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                    : "text-slate-500 dark:text-slate-400",
                ].join(" ")}
              >
                <CheckSquare className="size-3" />
                {subCount.done}/{subCount.total}
              </span>
            )}

            {recurrence !== "none" && (
              <span
                title={`Repeats ${TASK_RECURRENCE_META[recurrence]?.label}`}
                className="inline-flex h-5.5 items-center justify-center px-0.5 text-slate-500 dark:text-slate-300"
              >
                <Repeat className="size-3" />
              </span>
            )}
          </div>

          {assignees.length > 0 ? (
            <AvatarGroup
              className="shrink-0 *:data-[slot=avatar]:ring-white dark:*:data-[slot=avatar]:ring-[#1c2026]"
              title={assignees.map((m) => m.name).join(", ")}
            >
              {assignees.slice(0, 3).map((m) => (
                <Avatar key={m.id} className="size-5.5" title={m.name}>
                  {m.avatar && <AvatarImage src={m.avatar} alt={m.name} />}
                  <AvatarFallback
                    className={`text-[9px] font-semibold ${getAvatarTone(m.name)}`}
                  >
                    {getInitials(m.name)}
                  </AvatarFallback>
                </Avatar>
              ))}
              {assignees.length > 3 && (
                <AvatarGroupCount className="size-5.5 text-[9px] font-semibold ring-white dark:ring-[#1c2026]">
                  +{assignees.length - 3}
                </AvatarGroupCount>
              )}
            </AvatarGroup>
          ) : (
            <span
              title="Unassigned"
              className="flex size-5.5 shrink-0 items-center justify-center rounded-full border border-dashed border-slate-300 text-slate-400 dark:border-white/25 dark:text-slate-400"
            >
              <UserRound className="size-2.5" />
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export default function TasksBoardPage() {
  const workspace = useUserBranchWorkspace();
  const currentUserId = Auth.data()?.id ?? 0;
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? 0;
  const canManage = tasksPermission.has("manage");
  const canViewAll = tasksPermission.has("view_all") || canManage;

  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");
  const [labelFilter, setLabelFilter] = useState<string>("all");
  const [addingCol, setAddingCol] = useState<TaskStatus | null>(null);
  const [quickTitle, setQuickTitle] = useState("");
  const [localTasks, setLocalTasks] = useState<any[]>([]);
  const didDragRef = useRef(false);

  const state = useSync(async () => {
    if (!orgId) {
      return {
        tasks: [] as any[],
        members: [] as OrgTeamMember[],
        myTeamMemberId: 0,
        empMap: new Map<number, string>(),
        memberMap: new Map<number, OrgTeamMember>(),
        assigneeMap: new Map<number, number[]>(),
        subtaskCounts: new Map<number, { done: number; total: number }>(),
        commentCounts: new Map<number, number>(),
      };
    }
    const [
      tasks,
      members,
      myTeamMemberId,
      assigneeMap,
      subtaskCounts,
      commentCounts,
    ] = await Promise.all([
      TaskModel.find({
        where: { organization: orgId },
        order: { sortOrder: "asc", id: "desc" },
        limit: { take: 500 },
      }),
      fetchOrgTeamMembers(orgId),
      currentUserId > 0
        ? resolveUserTeamMemberId(orgId, currentUserId)
        : Promise.resolve(0),
      Tasks.listAssigneeMap(orgId),
      Tasks.listSubtaskCounts(orgId),
      Tasks.listCommentCounts(orgId),
    ]);
    const empMap = new Map<number, string>();
    const memberMap = new Map<number, OrgTeamMember>();
    for (const m of members) {
      empMap.set(m.id, m.name);
      memberMap.set(m.id, m);
    }
    return {
      tasks: (tasks ?? []) as any[],
      members,
      myTeamMemberId,
      empMap,
      memberMap,
      assigneeMap,
      subtaskCounts,
      commentCounts,
    };
  }, [orgId, currentUserId]);

  useEffect(() => {
    if (state.data?.tasks) {
      setLocalTasks(state.data.tasks);
    }
  }, [state.data?.tasks]);

  const isInitialLoading = state.isLoading && !state.data;
  const members = state.data?.members ?? [];
  const empMap = state.data?.empMap ?? new Map<number, string>();
  const memberMap = state.data?.memberMap ?? new Map<number, OrgTeamMember>();
  const myTeamMemberId = state.data?.myTeamMemberId ?? 0;
  const assigneeMap = state.data?.assigneeMap ?? new Map<number, number[]>();
  const subtaskCounts =
    state.data?.subtaskCounts ??
    new Map<number, { done: number; total: number }>();
  const commentCounts = state.data?.commentCounts ?? new Map<number, number>();

  const availableLabels = useMemo(
    () => collectUniqueTaskLabels(localTasks),
    [localTasks],
  );

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return localTasks.filter((t) => {
      const assigneeIds = resolveTaskAssignees(t, assigneeMap);
      if (!canViewAll) {
        if (myTeamMemberId <= 0 || !assigneeIds.includes(myTeamMemberId)) {
          return false;
        }
      }
      if (priorityFilter !== "all" && t.priority !== priorityFilter) {
        return false;
      }
      if (labelFilter !== "all") {
        const cardLabels = parseTaskLabels(t.labels);
        if (!cardLabels.some((l) => l.id === labelFilter)) return false;
      }
      if (assigneeFilter !== "all") {
        if (assigneeFilter === "unassigned") {
          if (assigneeIds.length > 0) return false;
        } else if (!assigneeIds.includes(Number(assigneeFilter))) {
          return false;
        }
      }
      if (!q) return true;
      const assigneeNames = assigneeIds
        .map((id) => empMap.get(id))
        .filter(Boolean)
        .join(" ");
      const labelText = parseTaskLabels(t.labels)
        .map((l) => l.name)
        .join(" ");
      return [t.title, t.description, labelText, assigneeNames]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [
    localTasks,
    search,
    priorityFilter,
    labelFilter,
    canViewAll,
    myTeamMemberId,
    assigneeFilter,
    empMap,
    assigneeMap,
  ]);

  const columnTasks = useMemo(() => {
    const grouped: Record<TaskStatus, any[]> = {
      todo: [],
      in_progress: [],
      waiting: [],
      completed: [],
      cancelled: [],
    };
    for (const t of filteredTasks) {
      const st = (t.status as TaskStatus) || "todo";
      if (grouped[st]) grouped[st].push(t);
    }
    return grouped;
  }, [filteredTasks]);

  if (!workspace) return null;

  const canMoveTask = (task: any): boolean => {
    const assigneeIds = resolveTaskAssignees(task, assigneeMap);
    return (
      canManage || (myTeamMemberId > 0 && assigneeIds.includes(myTeamMemberId))
    );
  };

  const handleDrop = async ({ source, target, draggable }: XandripState) => {
    setTimeout(() => {
      didDragRef.current = false;
    }, 60);

    if (!target) return;
    const fromCol = source.id as TaskStatus;
    const toCol = target.id as TaskStatus;
    const taskId = Number(draggable.data?.id ?? 0);
    if (!taskId) return;
    if (fromCol === toCol && source.index === target.index) return;

    const movingTask = localTasks.find((t) => Number(t.id) === taskId);
    if (!movingTask || !canMoveTask(movingTask)) return;

    const prevTasks = localTasks;
    const prevStatus = movingTask.status as TaskStatus;

    const fromList = [...(columnTasks[fromCol] ?? [])];
    const toList =
      fromCol === toCol ? fromList : [...(columnTasks[toCol] ?? [])];

    const fromIdx = fromList.findIndex((t) => Number(t.id) === taskId);
    if (fromIdx === -1) return;
    const [removed] = fromList.splice(fromIdx, 1);
    const updatedTask = { ...removed, status: toCol };
    const insertIdx = Math.max(0, Math.min(target.index, toList.length));
    toList.splice(insertIdx, 0, updatedTask);

    const nextOrderMap = new Map<
      number,
      { status: TaskStatus; sortOrder: number }
    >();
    toList.forEach((item, idx) => {
      nextOrderMap.set(Number(item.id), { status: toCol, sortOrder: idx });
    });
    if (fromCol !== toCol) {
      fromList.forEach((item, idx) => {
        nextOrderMap.set(Number(item.id), { status: fromCol, sortOrder: idx });
      });
    }

    setLocalTasks((curr) =>
      curr
        .map((t) => {
          const patch = nextOrderMap.get(Number(t.id));
          return patch
            ? {
                ...t,
                status: patch.status,
                sortOrder: patch.sortOrder,
                ...(patch.status === "completed" && t.status !== "completed"
                  ? { completedAt: new Date() }
                  : patch.status !== "completed"
                    ? { completedAt: null }
                    : {}),
              }
            : t;
        })
        .sort((a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0)),
    );

    try {
      let spawned = false;
      if (fromCol !== toCol) {
        spawned = await Tasks.setStatus(taskId, toCol, movingTask);
        if (toCol === "completed" && prevStatus !== "completed") {
          const createdById = extractRelationId(movingTask.createdBy);
          if (createdById > 0) {
            Tasks.notifyCompleted({
              orgId: workspace.org.id,
              branchId: workspace.branch.id,
              orgOid: workspace.org.oid,
              branchBid: workspace.branch.bid,
              actorId: currentUserId,
              createdById,
              taskTitle: String(movingTask.title ?? ""),
            });
          }
        }
      }

      const updates = Array.from(nextOrderMap.entries()).map(([id, patch]) =>
        TaskModel.update({
          where: { id },
          data: { sortOrder: patch.sortOrder },
        }),
      );
      await Promise.all(updates);

      if (spawned) {
        toast.add({
          title: "Task completed. Next recurring task created.",
          type: "success",
        });
        await state.reload();
      }
    } catch (err) {
      setLocalTasks(prevTasks);
      toast.add({
        title: err instanceof Error ? err.message : "Failed to move task.",
        type: "error",
      });
    }
  };

  const handleColumnQuickAdd = async (e: React.FormEvent, col: TaskStatus) => {
    e.preventDefault();
    if (!quickTitle.trim() || !orgId || !branchId || !canManage) return;
    try {
      await Tasks.create({
        organization: orgId,
        branch: branchId,
        title: quickTitle.trim(),
        status: col,
        sortOrder: columnTasks[col].length,
        createdBy: currentUserId > 0 ? currentUserId : null,
      });
      setQuickTitle("");
      setAddingCol(null);
      await state.reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to add task.",
        type: "error",
      });
    }
  };

  const hasFilter =
    Boolean(search.trim()) ||
    priorityFilter !== "all" ||
    labelFilter !== "all" ||
    assigneeFilter !== "all";

  return (
    <div className="flex flex-col gap-4">
      <SectionPageHeader
        title="Task Board"
        description="Drag cards across columns or click any card for details, labels, checklists, and activity."
        actions={
          canManage && (
            <Button
              size="sm"
              onClick={() =>
                Drawer.open(
                  "tasks:task",
                  { item: null, onChanged: () => void state.reload() },
                  { title: "New Task", onSuccess: () => void state.reload() },
                )
              }
            >
              <Plus className="mr-1.5 size-4" />
              New Task
            </Button>
          )
        }
      />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter board..."
            className="h-8 rounded-lg bg-card pl-8 text-xs"
          />
        </div>

        <Select
          value={priorityFilter}
          onValueChange={(v) => v && setPriorityFilter(String(v))}
        >
          <SelectTrigger size="sm" className="rounded-lg bg-card">
            <SelectValue>
              {priorityFilter === "all"
                ? "Priority"
                : (TASK_PRIORITY_META[priorityFilter as TaskPriority]?.label ??
                  priorityFilter)}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All priorities</SelectItem>
            {TASK_PRIORITIES.map((p) => (
              <SelectItem key={p} value={p}>
                {TASK_PRIORITY_META[p].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={assigneeFilter}
          onValueChange={(v) => v && setAssigneeFilter(String(v))}
        >
          <SelectTrigger size="sm" className="rounded-lg bg-card">
            <SelectValue>
              {assigneeFilter === "all"
                ? "Assignee"
                : assigneeFilter === "unassigned"
                  ? "Unassigned"
                  : (empMap.get(Number(assigneeFilter)) ?? "Assignee")}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Everyone</SelectItem>
            <SelectItem value="unassigned">Unassigned</SelectItem>
            {members.map((m) => (
              <SelectItem key={m.id} value={String(m.id)}>
                {m.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={labelFilter}
          onValueChange={(v) => v && setLabelFilter(String(v))}
        >
          <SelectTrigger size="sm" className="rounded-lg bg-card">
            <SelectValue>
              {labelFilter === "all"
                ? "Label"
                : (availableLabels.find((l) => l.id === labelFilter)?.name ??
                  "Label")}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All labels</SelectItem>
            {availableLabels.map((lbl) => (
              <SelectItem key={lbl.id} value={lbl.id}>
                {lbl.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {hasFilter && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-xs text-muted-foreground"
            onClick={() => {
              setSearch("");
              setPriorityFilter("all");
              setLabelFilter("all");
              setAssigneeFilter("all");
            }}
          >
            Reset
          </Button>
        )}
      </div>

      {isInitialLoading ? (
        <div className="grid items-start gap-3.5 md:grid-cols-2 xl:grid-cols-4">
          {BOARD_COLUMNS.map((col) => {
            const theme = COLUMN_THEME[col];
            return (
              <div
                key={col}
                className={`flex flex-col rounded-2xl p-3 ${theme.bg}`}
              >
                <div className="flex items-center justify-between px-1 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Skeleton className="size-4 rounded-full bg-black/10 dark:bg-white/20" />
                    <Skeleton className="h-4 w-20 bg-black/10 dark:bg-white/20" />
                  </div>
                  <Skeleton className="h-4 w-8 bg-black/10 dark:bg-white/20" />
                </div>
                <div className="flex flex-col gap-2">
                  {[0, 1].map((idx) => (
                    <div
                      key={idx}
                      className="flex flex-col gap-2.5 rounded-xl bg-white p-3 dark:bg-[#1c2026]"
                    >
                      <Skeleton className="h-4 w-4/5 bg-slate-200 dark:bg-white/15" />
                      <div className="flex items-center justify-between pt-1">
                        <Skeleton className="h-5 w-16 rounded bg-slate-200 dark:bg-white/15" />
                        <Skeleton className="size-5.5 rounded-full bg-slate-200 dark:bg-white/15" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <XandripProvider
          canDrag={(dragState, event) => {
            if (
              (event.target as HTMLElement | null)?.closest(
                "button, input, textarea, form, a",
              )
            ) {
              return false;
            }
            return canMoveTask(dragState.draggable.data);
          }}
          onStart={() => {
            didDragRef.current = true;
          }}
          onDrop={(dropState) => void handleDrop(dropState)}
          getActiveItemProps={() => ({
            style: {
              opacity: "0.98",
              boxShadow:
                "0 16px 32px rgba(0, 0, 0, 0.22), 0 4px 10px rgba(0, 0, 0, 0.12)",
              cursor: "grabbing",
              zIndex: "999999",
            },
          })}
          getPlaceholderProps={() => ({
            style: {
              backgroundColor:
                "color-mix(in oklab, var(--foreground) 9%, transparent)",
              border: "none",
              borderRadius: "12px",
              opacity: "1",
              boxShadow: "none",
            },
          })}
        >
          {/* items-start lets empty columns stay compact & auto-sized like Trello! */}
          <div className="grid items-start gap-3.5 md:grid-cols-2 xl:grid-cols-4">
            {BOARD_COLUMNS.map((col) => {
              const items = columnTasks[col] ?? [];
              const meta = TASK_STATUS_META[col];
              const theme = COLUMN_THEME[col];
              const ColIcon = theme.Icon;

              return (
                <div
                  key={col}
                  className={`flex max-h-[min(calc(100dvh-290px),680px)] flex-col overflow-hidden rounded-2xl p-2.5 shadow-xs ${theme.bg}`}
                >
                  {/* Trello-style colored header */}
                  <div className="flex shrink-0 items-center justify-between px-1.5 pb-2 pt-0.5">
                    <div className="flex items-center gap-2">
                      <ColIcon
                        className={`size-4 shrink-0 ${theme.iconClass}`}
                      />
                      <span
                        className={`text-[13px] font-semibold tracking-tight ${theme.headerText}`}
                      >
                        {meta.label}
                      </span>
                      <span
                        className={`text-xs font-semibold tabular-nums ${theme.countText}`}
                      >
                        {items.length}
                      </span>
                    </div>

                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            className={theme.countText}
                            aria-label={`${meta.label} options`}
                          />
                        }
                      >
                        <MoreHorizontal className="size-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {canManage && (
                          <>
                            <DropdownMenuItem
                              onClick={() => {
                                setAddingCol(col);
                                setQuickTitle("");
                              }}
                            >
                              <Plus className="mr-2 size-3.5" />
                              Add a card
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() =>
                                Drawer.open(
                                  "tasks:task",
                                  {
                                    item: { status: col },
                                    onChanged: () => void state.reload(),
                                  },
                                  {
                                    title: `New ${meta.label} Task`,
                                    onSuccess: () => void state.reload(),
                                  },
                                )
                              }
                            >
                              Open full form
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  {/* Independently scrollable cards container */}
                  <Droppable
                    id={col}
                    data={{ status: col }}
                    className={[
                      "flex flex-col gap-2 overflow-y-auto overscroll-contain px-0.5 pr-1",
                      items.length > 0 ? "min-h-8 pb-2" : "min-h-3",
                    ].join(" ")}
                  >
                    {items.map((t) => {
                      const id = Number(t.id);
                      const assigneeIds = resolveTaskAssignees(t, assigneeMap);
                      const assignedMembers = assigneeIds
                        .map((uid) => memberMap.get(uid))
                        .filter((m): m is OrgTeamMember => Boolean(m));
                      const movable = canMoveTask(t);

                      return (
                        <Draggable
                          key={id}
                          id={`task-${id}`}
                          data={t}
                          onClick={() => {
                            if (didDragRef.current) return;
                            Drawer.open(
                              "tasks:task",
                              {
                                task: t,
                                initialAssigneeIds: assigneeIds,
                                onChanged: () => void state.reload(),
                              },
                              {
                                title: t.title || "Task Details",
                                onSuccess: () => void state.reload(),
                              },
                            );
                          }}
                          className={[
                            "shrink-0 select-none rounded-xl bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.06)] transition-shadow duration-150 dark:bg-[#1c2026] dark:text-slate-100 dark:shadow-[0_1px_2px_rgba(0,0,0,0.3)]",
                            movable
                              ? "cursor-grab active:cursor-grabbing"
                              : "cursor-pointer",
                            "hover:shadow-[0_3px_10px_rgba(15,23,42,0.09)] dark:hover:bg-[#232830] dark:hover:shadow-[0_4px_12px_rgba(0,0,0,0.38)]",
                          ].join(" ")}
                        >
                          <TaskCardContent
                            task={t}
                            col={col}
                            assignees={assignedMembers}
                            subCount={subtaskCounts.get(id)}
                            comCount={commentCounts.get(id) ?? 0}
                          />
                        </Draggable>
                      );
                    })}
                  </Droppable>

                  {/* Trello-style pinned bottom "+ Add a card" */}
                  {canManage && (
                    <div className="shrink-0 pt-1">
                      {addingCol === col ? (
                        <form
                          onSubmit={(e) => void handleColumnQuickAdd(e, col)}
                          className="flex flex-col gap-2 rounded-xl border border-black/10 bg-white p-2 shadow-xs transition-[border-color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 dark:border-white/10 dark:bg-[#1c2026] dark:focus-within:border-white/35 dark:focus-within:ring-white/15"
                        >
                          <Input
                            autoFocus
                            value={quickTitle}
                            onChange={(e) => setQuickTitle(e.target.value)}
                            placeholder="Enter a title for this card..."
                            className="h-8 border-0 bg-transparent px-1 text-xs text-slate-900 placeholder:text-slate-400 shadow-none focus-visible:border-transparent focus-visible:ring-0 dark:bg-transparent dark:text-slate-100"
                          />
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="submit"
                              size="xs"
                              disabled={!quickTitle.trim()}
                            >
                              Add card
                            </Button>
                            <Button
                              type="button"
                              size="xs"
                              variant="ghost"
                              className="text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                              onClick={() => {
                                setAddingCol(null);
                                setQuickTitle("");
                              }}
                            >
                              Cancel
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setAddingCol(col);
                            setQuickTitle("");
                          }}
                          className={`flex h-8 w-full cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs font-medium transition-colors ${theme.footerAction}`}
                        >
                          <Plus className="size-3.5" />
                          <span>Add a card</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </XandripProvider>
      )}
    </div>
  );
}
