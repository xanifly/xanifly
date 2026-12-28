import { useEffect, useMemo, useRef, useState } from "react";
import {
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
  type TaskType,
} from "../../db";
import { Tasks } from "../../lib/tasks";
import {
  TASK_PRIORITY_META,
  TASK_RECURRENCE_META,
  TASK_SOURCE_APP_LABELS,
  TASK_STATUS_META,
  TASK_TYPE_META,
  isTaskDueToday,
  isTaskOverdue,
} from "../../lib/tasksUtils";
import { fetchOrgTeamMembers } from "../../lib/teamMembers";
import { tasksPermission } from "../../permission";

const BOARD_COLUMNS: TaskStatus[] = [
  "todo",
  "in_progress",
  "waiting",
  "completed",
];

const COLUMN_ICON_MAP: Record<
  TaskStatus,
  { Icon: typeof CircleDot; className: string }
> = {
  todo: {
    Icon: CircleDashed,
    className: "text-muted-foreground",
  },
  in_progress: {
    Icon: CircleDot,
    className: "text-amber-500",
  },
  waiting: {
    Icon: CirclePause,
    className: "text-indigo-500",
  },
  completed: {
    Icon: CircleCheck,
    className: "text-emerald-500",
  },
  cancelled: {
    Icon: CircleDashed,
    className: "text-muted-foreground",
  },
};

const PRIORITY_FLAG_STYLE: Record<TaskPriority, string> = {
  low: "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
  medium:
    "bg-amber-500/12 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
  high: "bg-rose-500/12 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400",
  urgent: "bg-rose-500/15 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400",
};

const AVATAR_GRADIENTS = [
  "from-orange-400 to-rose-500",
  "from-sky-400 to-indigo-500",
  "from-emerald-400 to-teal-500",
  "from-fuchsia-400 to-pink-500",
  "from-amber-400 to-orange-500",
  "from-violet-400 to-purple-500",
];

function getAvatarGradient(name: string): string {
  let sum = 0;
  for (let i = 0; i < name.length; i++) sum += name.charCodeAt(i);
  return AVATAR_GRADIENTS[sum % AVATAR_GRADIENTS.length]!;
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
  assignee,
  subCount,
  comCount,
}: {
  task: any;
  col: TaskStatus;
  assignee?: string;
  subCount?: { done: number; total: number };
  comCount: number;
}) {
  const overdue = isTaskOverdue(task.dueDate, col);
  const dueToday = isTaskDueToday(task.dueDate, col);
  const prioKey = (task.priority as TaskPriority) || "medium";
  const prioLabel = TASK_PRIORITY_META[prioKey]?.label ?? prioKey;
  const recurrence = (task.recurrence as TaskRecurrence) || "none";
  const typeLabel = TASK_TYPE_META[task.type as TaskType]?.label;
  const appLabel =
    task.sourceApp && task.sourceApp !== "tasks"
      ? (TASK_SOURCE_APP_LABELS[task.sourceApp] ?? task.sourceApp)
      : null;

  const subtitle =
    (typeof task.description === "string" && task.description.trim()) ||
    [appLabel, typeLabel].filter(Boolean).join(" · ") ||
    "";

  const dateText = dueToday
    ? "Today"
    : task.dueDate
      ? formatBoardDate(task.dueDate)
      : "";

  const datePillClass =
    overdue || dueToday
      ? "bg-rose-500/12 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400"
      : "bg-muted/80 text-muted-foreground";

  return (
    <div className="flex flex-col gap-3">
      {/* Title + clean subtitle */}
      <div className="flex flex-col gap-1">
        <div
          className={[
            "text-[13.5px] font-semibold leading-snug tracking-[-0.01em]",
            col === "completed"
              ? "text-muted-foreground line-through"
              : "text-card-foreground",
          ].join(" ")}
        >
          {task.title}
        </div>
        {subtitle && (
          <p className="line-clamp-2 text-[12px] leading-[1.45] text-muted-foreground">
            {subtitle}
          </p>
        )}
      </div>

      {/* Bottom micro pill bar + avatar */}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Priority flag pill */}
          <span
            title={`${prioLabel} priority`}
            className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${PRIORITY_FLAG_STYLE[prioKey]}`}
          >
            {prioKey === "urgent" ? (
              <Siren className="size-3.5" />
            ) : (
              <Flag className="size-3" />
            )}
          </span>

          {/* Due date pill */}
          {dateText && (
            <span
              className={`inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-[11px] font-medium tabular-nums ${datePillClass}`}
            >
              <CalendarIcon className="size-3" />
              {dateText}
            </span>
          )}

          {/* Subtasks pill */}
          {subCount && subCount.total > 0 && (
            <span
              title={`${subCount.done} of ${subCount.total} checklist items done`}
              className="inline-flex h-6 items-center gap-1 rounded-md bg-muted/80 px-1.5 text-[11px] font-medium tabular-nums text-muted-foreground"
            >
              <CheckSquare className="size-3" />
              {subCount.done}/{subCount.total}
            </span>
          )}

          {/* Comments pill */}
          {comCount > 0 && (
            <span
              title={`${comCount} comment(s)`}
              className="inline-flex h-6 items-center gap-1 rounded-md bg-muted/80 px-1.5 text-[11px] font-medium tabular-nums text-muted-foreground"
            >
              <MessageSquare className="size-3" />
              {comCount}
            </span>
          )}

          {/* Repeat icon pill */}
          {recurrence !== "none" && (
            <span
              title={`Repeats ${TASK_RECURRENCE_META[recurrence]?.label}`}
              className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-muted/80 text-muted-foreground"
            >
              <Repeat className="size-3" />
            </span>
          )}
        </div>

        {/* Assignee avatar or crisp unassigned circle */}
        {assignee ? (
          <Avatar className="size-6 shrink-0" title={assignee}>
            <AvatarFallback
              className={`bg-gradient-to-br text-[9.5px] font-semibold text-white ${getAvatarGradient(assignee)}`}
            >
              {getInitials(assignee)}
            </AvatarFallback>
          </Avatar>
        ) : (
          <span
            title="Unassigned"
            className="flex size-6 shrink-0 items-center justify-center rounded-full border border-dashed border-muted-foreground/35 text-muted-foreground/60"
          >
            <UserRound className="size-3" />
          </span>
        )}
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

  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");
  const [addingCol, setAddingCol] = useState<TaskStatus | null>(null);
  const [quickTitle, setQuickTitle] = useState("");
  const [localTasks, setLocalTasks] = useState<any[]>([]);
  const didDragRef = useRef(false);

  const state = useSync(async () => {
    if (!orgId) {
      return {
        tasks: [] as any[],
        members: [] as { id: number; name: string }[],
        empMap: new Map<number, string>(),
        subtaskCounts: new Map<number, { done: number; total: number }>(),
        commentCounts: new Map<number, number>(),
      };
    }
    const [tasks, members, subtaskCounts, commentCounts] = await Promise.all([
      TaskModel.find({
        where: { organization: orgId },
        order: { sortOrder: "asc", id: "desc" },
        limit: { take: 500 },
      }),
      fetchOrgTeamMembers(orgId),
      Tasks.listSubtaskCounts(orgId),
      Tasks.listCommentCounts(orgId),
    ]);
    const empMap = new Map<number, string>();
    for (const m of members) {
      empMap.set(m.id, m.name);
    }
    return {
      tasks: (tasks ?? []) as any[],
      members,
      empMap,
      subtaskCounts,
      commentCounts,
    };
  }, [orgId]);

  useEffect(() => {
    if (state.data?.tasks) {
      setLocalTasks(state.data.tasks);
    }
  }, [state.data?.tasks]);

  const isInitialLoading = state.isLoading && !state.data;
  const members = state.data?.members ?? [];
  const empMap = state.data?.empMap ?? new Map<number, string>();
  const subtaskCounts =
    state.data?.subtaskCounts ?? new Map<number, { done: number; total: number }>();
  const commentCounts = state.data?.commentCounts ?? new Map<number, number>();

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return localTasks.filter((t) => {
      if (priorityFilter !== "all" && t.priority !== priorityFilter) {
        return false;
      }
      const assigneeId = extractRelationId(t.assignee);
      if (assigneeFilter !== "all") {
        if (assigneeFilter === "unassigned") {
          if (assigneeId > 0) return false;
        } else if (String(assigneeId) !== assigneeFilter) {
          return false;
        }
      }
      if (!q) return true;
      const assigneeName = empMap.get(assigneeId) ?? "";
      return [t.title, t.description, t.sourceApp, assigneeName]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [localTasks, search, priorityFilter, assigneeFilter, empMap]);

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
    const assigneeId = extractRelationId(task?.assignee);
    return canManage || (currentUserId > 0 && assigneeId === currentUserId);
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

    const nextOrderMap = new Map<number, { status: TaskStatus; sortOrder: number }>();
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

  const handleColumnQuickAdd = async (
    e: React.FormEvent,
    col: TaskStatus,
  ) => {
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
    assigneeFilter !== "all";

  return (
    <div className="flex flex-col gap-4">
      <SectionPageHeader
        title="Task Board"
        description="Drag and reorder tasks smoothly across workflow stages."
        actions={
          canManage && (
            <Button
              size="sm"
              onClick={() =>
                Drawer.open(
                  "tasks:task",
                  { item: null },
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

        {hasFilter && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-xs text-muted-foreground"
            onClick={() => {
              setSearch("");
              setPriorityFilter("all");
              setAssigneeFilter("all");
            }}
          >
            Reset
          </Button>
        )}
      </div>

      {isInitialLoading ? (
        <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-4">
          {BOARD_COLUMNS.map((col) => (
            <div
              key={col}
              className="flex h-[min(calc(100dvh-310px),680px)] min-h-[340px] flex-col rounded-2xl bg-card p-3"
            >
              <div className="flex shrink-0 items-center justify-between px-1 pb-3">
                <div className="flex items-center gap-2">
                  <Skeleton className="size-4 rounded-full" />
                  <Skeleton className="h-4 w-20" />
                </div>
                <Skeleton className="h-4 w-8" />
              </div>
              <div className="flex flex-col gap-2.5">
                {[0, 1, 2].map((idx) => (
                  <div
                    key={idx}
                    className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-3.5"
                  >
                    <Skeleton className="h-4 w-4/5" />
                    <Skeleton className="h-3.5 w-3/5" />
                    <div className="flex items-center justify-between pt-1">
                      <div className="flex gap-1.5">
                        <Skeleton className="size-6 rounded-md" />
                        <Skeleton className="h-6 w-14 rounded-md" />
                      </div>
                      <Skeleton className="size-6 rounded-full" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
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
                "0 18px 36px rgba(0, 0, 0, 0.14), 0 4px 10px rgba(0, 0, 0, 0.06)",
              borderColor: "var(--border)",
              cursor: "grabbing",
              zIndex: "999999",
            },
          })}
          getPlaceholderProps={() => ({
            style: {
              backgroundColor: "var(--muted)",
              border: "none",
              borderRadius: "12px",
              opacity: "0.65",
              boxShadow: "none",
            },
          })}
        >
          <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-4">
            {BOARD_COLUMNS.map((col) => {
              const items = columnTasks[col] ?? [];
              const meta = TASK_STATUS_META[col];
              const { Icon: ColIcon, className: colIconClass } =
                COLUMN_ICON_MAP[col];

              return (
                <div
                  key={col}
                  className="flex h-[min(calc(100dvh-310px),680px)] min-h-[340px] flex-col overflow-hidden rounded-2xl bg-card p-3"
                >
                  {/* Clean status-icon column header */}
                  <div className="flex shrink-0 items-center justify-between px-1 pb-2.5">
                    <div className="flex items-center gap-2">
                      <ColIcon className={`size-4 shrink-0 ${colIconClass}`} />
                      <span className="text-[13px] font-semibold tracking-tight text-foreground">
                        {meta.label}
                      </span>
                      <span className="text-[12px] font-medium tabular-nums text-muted-foreground">
                        {items.length}
                      </span>
                    </div>
                    <div className="flex items-center gap-0.5">
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              type="button"
                              size="icon-xs"
                              variant="ghost"
                              className="text-muted-foreground hover:text-foreground"
                              aria-label={`${meta.label} options`}
                            />
                          }
                        >
                          <MoreHorizontal className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {canManage && (
                            <DropdownMenuItem
                              onClick={() => {
                                setAddingCol(col);
                                setQuickTitle("");
                              }}
                            >
                              <Plus className="mr-2 size-3.5" />
                              Add task here
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem
                            onClick={() =>
                              Drawer.open(
                                "tasks:task",
                                { item: { status: col } },
                                {
                                  title: `New ${meta.label} Task`,
                                  onSuccess: () => void state.reload(),
                                },
                              )
                            }
                          >
                            Open full form
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                      {canManage && (
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          className="text-muted-foreground hover:text-foreground"
                          title={`Add to ${meta.label}`}
                          onClick={() => {
                            setAddingCol(addingCol === col ? null : col);
                            setQuickTitle("");
                          }}
                        >
                          <Plus className="size-4" />
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Optional quick add at top */}
                  {addingCol === col && (
                    <form
                      onSubmit={(e) => void handleColumnQuickAdd(e, col)}
                      className="mb-2.5 flex shrink-0 flex-col gap-2 rounded-xl border border-border bg-card p-2.5 shadow-xs"
                    >
                      <Input
                        autoFocus
                        value={quickTitle}
                        onChange={(e) => setQuickTitle(e.target.value)}
                        placeholder="Task title..."
                        className="h-8 border-0 bg-transparent px-1 text-sm shadow-none focus-visible:ring-0"
                      />
                      <div className="flex justify-end gap-1.5 border-t border-border/60 pt-2">
                        <Button
                          type="button"
                          size="xs"
                          variant="ghost"
                          onClick={() => {
                            setAddingCol(null);
                            setQuickTitle("");
                          }}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          size="xs"
                          disabled={!quickTitle.trim()}
                        >
                          Add
                        </Button>
                      </div>
                    </form>
                  )}

                  {/* Independently scrollable cards container */}
                  <Droppable
                    id={col}
                    data={{ status: col }}
                    className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain px-0.5 pb-2 pr-1"
                  >
                    {items.map((t) => {
                      const id = Number(t.id);
                      const assigneeId = extractRelationId(t.assignee);
                      const movable = canMoveTask(t);
                      const isUrgent =
                        t.priority === "urgent" && col !== "completed";

                      return (
                        <Draggable
                          key={id}
                          id={`task-${id}`}
                          data={t}
                          onClick={() => {
                            if (didDragRef.current || !canManage) return;
                            Drawer.open(
                              "tasks:task",
                              { task: t },
                              {
                                title: "Edit Task",
                                onSuccess: () => void state.reload(),
                              },
                            );
                          }}
                          className={[
                            "shrink-0 select-none rounded-xl border border-border bg-card p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-[border-color,box-shadow] duration-150",
                            isUrgent ? "border-t-2 border-t-rose-500" : "",
                            movable ? "cursor-grab active:cursor-grabbing" : "",
                            canManage
                              ? "hover:border-foreground/20 hover:shadow-[0_3px_10px_rgba(0,0,0,0.05)]"
                              : "",
                          ].join(" ")}
                        >
                          <TaskCardContent
                            task={t}
                            col={col}
                            assignee={empMap.get(assigneeId)}
                            subCount={subtaskCounts.get(id)}
                            comCount={commentCounts.get(id) ?? 0}
                          />
                        </Draggable>
                      );
                    })}
                  </Droppable>
                </div>
              );
            })}
          </div>
        </XandripProvider>
      )}
    </div>
  );
}
