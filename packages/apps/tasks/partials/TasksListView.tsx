import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  ListTodo,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Plus,
  Repeat,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { useSync } from "xansync";
import { Auth, Confirm, Drawer, extractRelationId } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DataTable,
  DataTableColumnHeader,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Input,
  SectionPageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Tabs,
  TabsList,
  TabsTrigger,
  toast,
  type ColumnDef,
  type SortingState,
} from "xanos/ui";
import {
  TASK_PRIORITIES,
  TASK_TYPES,
  type TaskPriority,
  type TaskRecurrence,
  type TaskStatus,
  type TaskType,
} from "../db";
import {
  EMPTY_PAGINATED_TASKS,
  EMPTY_TASKS_META,
  fetchPaginatedTasks,
  fetchTasksMeta,
  type TaskSortField,
  type TasksViewMode,
} from "../lib/taskData";
import { Tasks } from "../lib/tasks";
import {
  TASK_LABEL_COLOR_CLASSES,
  TASK_PRIORITY_META,
  TASK_RECURRENCE_META,
  TASK_STATUS_META,
  TASK_TYPE_META,
  diffDaysFromToday,
  formatShortDate,
  isTaskClosed,
  parseTaskLabels,
  resolveTaskAssignees,
} from "../lib/tasksUtils";
import { useDebouncedValue } from "../lib/useDebouncedValue";
import { tasksPermission } from "../permission";

export type { TasksViewMode };

interface TasksListViewProps {
  mode: TasksViewMode;
  title: string;
  description: string;
}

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

export function TasksListView({ mode, title, description }: TasksListViewProps) {
  const workspace = useUserBranchWorkspace();
  const currentUserId = Auth.data()?.id ?? 0;
  const orgId = workspace?.org.id ?? 0;
  const canManage = tasksPermission.has("manage");
  const canViewAll = tasksPermission.has("view_all") || canManage;
  const canDelete = tasksPermission.has("delete");
  const scopeToMine = !canViewAll;

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 250);
  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "closed">(
    mode === "all" ? "all" : "open",
  );
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");
  const [labelFilter, setLabelFilter] = useState<string>("all");

  // Server-side Sorting & Pagination
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [sorting, setSorting] = useState<SortingState>([]);

  // Bulk operations
  const [bulkBusy, setBulkBusy] = useState(false);

  const sortField: TaskSortField = (() => {
    const first = sorting[0];
    if (!first) return "id";
    if (
      first.id === "title" ||
      first.id === "dueDate" ||
      first.id === "priority" ||
      first.id === "status"
    ) {
      return first.id;
    }
    return "id";
  })();
  const sortDirection: "asc" | "desc" = sorting[0]
    ? sorting[0].desc
      ? "desc"
      : "asc"
    : "desc";

  const {
    data: metaRaw,
    isLoading: isMetaLoading,
    reload: reloadMeta,
  } = useSync(
    () => fetchTasksMeta({ orgId, mode, currentUserId, scopeToMine }),
    [orgId, mode, currentUserId, scopeToMine],
  );

  const {
    data: pagedRaw,
    isLoading: isPageLoading,
    reload: reloadTasks,
  } = useSync(
    () =>
      fetchPaginatedTasks({
        orgId,
        mode,
        currentUserId,
        scopeToMine,
        page,
        pageSize,
        statusFilter,
        priorityFilter,
        typeFilter,
        sourceFilter,
        labelFilter,
        assigneeFilter,
        searchQuery: debouncedSearch,
        sortField,
        sortDirection,
      }),
    [
      orgId,
      mode,
      currentUserId,
      scopeToMine,
      page,
      pageSize,
      statusFilter,
      priorityFilter,
      typeFilter,
      sourceFilter,
      labelFilter,
      assigneeFilter,
      debouncedSearch,
      sortField,
      sortDirection,
    ],
  );

  useEffect(() => {
    if (pagedRaw && page > pagedRaw.pages) {
      setPage(Math.max(1, pagedRaw.pages));
    }
  }, [pagedRaw, page]);

  const meta = metaRaw ?? EMPTY_TASKS_META;
  const paged = pagedRaw ?? EMPTY_PAGINATED_TASKS;
  const isInitialMetaLoading = isMetaLoading && !metaRaw;
  const isTableLoading = isPageLoading && !pagedRaw;

  const reloadAll = () => {
    void reloadMeta();
    void reloadTasks();
  };

  const hasActiveFilter =
    Boolean(search.trim()) ||
    priorityFilter !== "all" ||
    typeFilter !== "all" ||
    sourceFilter !== "all" ||
    assigneeFilter !== "all" ||
    labelFilter !== "all" ||
    (mode === "all" && statusFilter !== "all");

  const openCreate = () => {
    Drawer.open(
      "tasks:task",
      { item: null, onChanged: reloadAll },
      {
        title: "New Task",
        onSuccess: reloadAll,
      },
    );
  };

  const openEdit = (
    task: any,
    defaultTab: "details" | "checklist" | "comments" = "details",
  ) => {
    Drawer.open(
      "tasks:task",
      {
        task,
        defaultTab,
        initialAssigneeIds: resolveTaskAssignees(task, paged.assigneeMap),
        onChanged: reloadAll,
      },
      {
        title: task?.title || "Task Details",
        onSuccess: reloadAll,
      },
    );
  };

  const handleToggleDone = async (task: any) => {
    const isAssignee =
      meta.myTeamMemberId > 0 &&
      resolveTaskAssignees(task, paged.assigneeMap).includes(
        meta.myTeamMemberId,
      );
    if (!canManage && !isAssignee) return;
    try {
      const { status: next, spawnedNext } = await Tasks.toggleDone(
        Number(task.id),
        task.status as TaskStatus,
        task,
      );
      if (next === "completed") {
        const createdById = extractRelationId(task.createdBy);
        if (createdById > 0) {
          Tasks.notifyCompleted({
            orgId: workspace!.org.id,
            branchId: workspace!.branch.id,
            orgOid: workspace!.org.oid,
            branchBid: workspace!.branch.bid,
            actorId: currentUserId,
            createdById,
            taskTitle: String(task.title ?? ""),
          });
        }
      }
      toast.add({
        title: spawnedNext
          ? "Task completed. Next recurring task created."
          : next === "completed"
            ? "Task completed."
            : "Task reopened.",
        type: "success",
      });
      reloadAll();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to update task.",
        type: "error",
      });
    }
  };

  const handleSetStatus = async (task: any, nextStatus: TaskStatus) => {
    const isAssignee =
      meta.myTeamMemberId > 0 &&
      resolveTaskAssignees(task, paged.assigneeMap).includes(
        meta.myTeamMemberId,
      );
    if (!canManage && !isAssignee) return;
    if (task.status === nextStatus) return;
    try {
      const spawned = await Tasks.setStatus(Number(task.id), nextStatus, task);
      if (nextStatus === "completed") {
        const createdById = extractRelationId(task.createdBy);
        if (createdById > 0) {
          Tasks.notifyCompleted({
            orgId: workspace!.org.id,
            branchId: workspace!.branch.id,
            orgOid: workspace!.org.oid,
            branchBid: workspace!.branch.bid,
            actorId: currentUserId,
            createdById,
            taskTitle: String(task.title ?? ""),
          });
        }
      }
      toast.add({
        title: spawned
          ? "Task completed. Next recurring task created."
          : `Moved to ${TASK_STATUS_META[nextStatus]?.label ?? nextStatus}.`,
        type: "success",
      });
      reloadAll();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to update status.",
        type: "error",
      });
    }
  };

  const handleDelete = (task: any) => {
    void Confirm.danger({
      title: `Delete "${task.title}"?`,
      description: "This will also remove its checklist items and comments.",
      onConfirm: async () => {
        await Tasks.delete(Number(task.id));
        toast.add({ title: "Task deleted.", type: "success" });
        reloadAll();
      },
    });
  };

  const handleBulkComplete = async (
    rows: any[],
    clearSelection: () => void,
  ) => {
    const ids = rows.map((r) => Number(r.id)).filter((id) => id > 0);
    if (ids.length === 0) return;
    setBulkBusy(true);
    try {
      await Tasks.bulkComplete(ids);
      toast.add({
        title: `${ids.length} task(s) completed.`,
        type: "success",
      });
      clearSelection();
      reloadAll();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkDelete = (rows: any[], clearSelection: () => void) => {
    const ids = rows.map((r) => Number(r.id)).filter((id) => id > 0);
    if (ids.length === 0) return;
    void Confirm.danger({
      title: `Delete ${ids.length} selected task(s)?`,
      description: "Selected tasks, checklists, and comments will be removed.",
      onConfirm: async () => {
        setBulkBusy(true);
        try {
          await Tasks.bulkDelete(ids);
          toast.add({
            title: `${ids.length} task(s) deleted.`,
            type: "success",
          });
          clearSelection();
          reloadAll();
        } finally {
          setBulkBusy(false);
        }
      },
    });
  };

  const resetFilters = () => {
    setSearch("");
    setPriorityFilter("all");
    setTypeFilter("all");
    setSourceFilter("all");
    setAssigneeFilter("all");
    setLabelFilter("all");
    if (mode === "all") setStatusFilter("all");
    setPage(1);
  };

  const columns = useMemo<ColumnDef<any>[]>(() => {
    const cols: ColumnDef<any>[] = [
      {
        accessorKey: "title",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Task" />
        ),
        cell: ({ row }) => {
          const t = row.original;
          const id = Number(t.id);
          const st = t.status as TaskStatus;
          const done = st === "completed";
          const typeMeta = TASK_TYPE_META[t.type as TaskType];
          const recurrence = (t.recurrence as TaskRecurrence) || "none";
          const subCount = paged.subtaskCounts.get(id);
          const comCount = paged.commentCounts.get(id) ?? 0;
          const labels = parseTaskLabels(t.labels);

          return (
            <div className="min-w-48 max-w-md py-0.5">
              <div
                className={`text-xs font-medium ${
                  done ? "text-muted-foreground line-through" : ""
                }`}
              >
                {t.title}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                {(() => {
                  const src = String(t.sourceApp ?? "").trim();
                  if (!src || src === "tasks") return null;
                  const label = src.charAt(0).toUpperCase() + src.slice(1);
                  return (
                    <Badge
                      variant="outline"
                      className="h-4 px-1.5 text-[10px] font-medium leading-none"
                    >
                      {label}
                    </Badge>
                  );
                })()}
                <span>{typeMeta?.label ?? t.type}</span>
                {labels.map((lbl) => (
                  <span
                    key={lbl.id}
                    className={`inline-flex h-4 items-center rounded px-1.5 text-[10px] font-medium leading-none ${TASK_LABEL_COLOR_CLASSES[lbl.color]?.pill ?? ""}`}
                  >
                    {lbl.name}
                  </span>
                ))}
                {recurrence !== "none" && (
                  <span className="inline-flex items-center gap-0.5 text-[10px]">
                    <Repeat className="size-2.5" />
                    {TASK_RECURRENCE_META[recurrence]?.label}
                  </span>
                )}
                {subCount && subCount.total > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (canManage) openEdit(t, "checklist");
                    }}
                    className="inline-flex cursor-pointer items-center gap-0.5 text-[10px] hover:text-foreground"
                  >
                    <CheckSquare className="size-2.5" />
                    {subCount.done}/{subCount.total}
                  </button>
                )}
                {comCount > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (canManage) openEdit(t, "comments");
                    }}
                    className="inline-flex cursor-pointer items-center gap-0.5 text-[10px] hover:text-foreground"
                  >
                    <MessageSquare className="size-2.5" />
                    {comCount}
                  </button>
                )}
              </div>
            </div>
          );
        },
      },
      {
        id: "assignees",
        enableSorting: false,
        header: "Members",
        cell: ({ row }) => {
          const assigneeIds = resolveTaskAssignees(
            row.original,
            paged.assigneeMap,
          );
          const assigned = assigneeIds
            .map((uid) => meta.memberMap.get(uid))
            .filter((m): m is NonNullable<typeof m> => Boolean(m));

          if (assigned.length === 0) {
            return <span className="text-xs text-muted-foreground">—</span>;
          }

          return (
            <AvatarGroup title={assigned.map((m) => m.name).join(", ")}>
              {assigned.slice(0, 3).map((m) => (
                <Avatar key={m.id} size="sm" title={m.name}>
                  {m.avatar && <AvatarImage src={m.avatar} alt={m.name} />}
                  <AvatarFallback
                    className={`text-[9px] font-semibold ${getAvatarTone(m.name)}`}
                  >
                    {getInitials(m.name)}
                  </AvatarFallback>
                </Avatar>
              ))}
              {assigned.length > 3 && (
                <AvatarGroupCount className="size-6 text-[10px] font-semibold">
                  +{assigned.length - 3}
                </AvatarGroupCount>
              )}
            </AvatarGroup>
          );
        },
      },
      {
        accessorKey: "dueDate",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Due Date" />
        ),
        cell: ({ row }) => {
          const t = row.original;
          const st = t.status as TaskStatus;
          if (!t.dueDate) {
            return <span className="text-xs text-muted-foreground">—</span>;
          }
          const daysLeft = diffDaysFromToday(t.dueDate);
          const overdue = !isTaskClosed(st) && daysLeft < 0;
          return (
            <div className="whitespace-nowrap text-xs">
              <div
                className={
                  overdue
                    ? "font-medium text-rose-600 dark:text-rose-400"
                    : ""
                }
              >
                {formatShortDate(t.dueDate)}
              </div>
              {!isTaskClosed(st) && (
                <div
                  className={`text-[10px] ${
                    overdue
                      ? "text-rose-600 dark:text-rose-400"
                      : daysLeft === 0
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-muted-foreground"
                  }`}
                >
                  {overdue
                    ? `${Math.abs(daysLeft)}d overdue`
                    : daysLeft === 0
                      ? "Today"
                      : `${daysLeft}d left`}
                </div>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "priority",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Priority" />
        ),
        cell: ({ row }) => {
          const prio = row.original.priority as TaskPriority;
          const prioMeta = TASK_PRIORITY_META[prio];
          return (
            <span
              className={`text-xs font-medium ${prioMeta?.className ?? ""}`}
            >
              {prioMeta?.label ?? prio}
            </span>
          );
        },
      },
      {
        accessorKey: "status",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Status" />
        ),
        cell: ({ row }) => {
          const st = row.original.status as TaskStatus;
          const stMeta = TASK_STATUS_META[st];
          return (
            <Badge
              variant="outline"
              className={`whitespace-nowrap text-[10px] ${stMeta?.className ?? ""}`}
            >
              {stMeta?.label ?? st}
            </Badge>
          );
        },
      },
      {
        id: "actions",
        enableSorting: false,
        enableHiding: false,
        meta: {
          headerClassName: "w-12 text-right",
          cellClassName: "text-right",
        },
        header: () => null,
        cell: ({ row }) => {
          const t = row.original;
          const id = Number(t.id);
          const st = t.status as TaskStatus;
          const done = st === "completed";
          const assigneeIds = resolveTaskAssignees(t, paged.assigneeMap);
          const canToggle =
            canManage ||
            (meta.myTeamMemberId > 0 &&
              assigneeIds.includes(meta.myTeamMemberId));
          const subCount = paged.subtaskCounts.get(id);
          const comCount = paged.commentCounts.get(id) ?? 0;

          if (!canToggle && !canManage && !canDelete) return null;

          return (
            <div
              className="flex justify-end"
              onClick={(e) => e.stopPropagation()}
            >
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Actions for ${t.title}`}
                    />
                  }
                >
                  <MoreHorizontal className="size-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  {canToggle && (
                    <DropdownMenuItem onClick={() => void handleToggleDone(t)}>
                      {done ? (
                        <>
                          <RotateCcw className="mr-2 size-3.5" />
                          Reopen Task
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="mr-2 size-3.5 text-emerald-600 dark:text-emerald-400" />
                          Mark Completed
                        </>
                      )}
                    </DropdownMenuItem>
                  )}
                  {canToggle && !done && (
                    <>
                      {st !== "in_progress" && (
                        <DropdownMenuItem
                          onClick={() => void handleSetStatus(t, "in_progress")}
                        >
                          Move to In Progress
                        </DropdownMenuItem>
                      )}
                      {st !== "waiting" && (
                        <DropdownMenuItem
                          onClick={() => void handleSetStatus(t, "waiting")}
                        >
                          Move to Waiting
                        </DropdownMenuItem>
                      )}
                    </>
                  )}
                  {canManage && (
                    <>
                      {canToggle && <DropdownMenuSeparator />}
                      <DropdownMenuItem onClick={() => openEdit(t, "details")}>
                        <Pencil className="mr-2 size-3.5" />
                        Details
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => openEdit(t, "checklist")}
                      >
                        <CheckSquare className="mr-2 size-3.5" />
                        Checklist
                        {subCount && subCount.total > 0 && (
                          <span className="ml-auto font-mono text-[11px] text-muted-foreground">
                            {subCount.done}/{subCount.total}
                          </span>
                        )}
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => openEdit(t, "comments")}>
                        <MessageSquare className="mr-2 size-3.5" />
                        Comments
                        {comCount > 0 && (
                          <span className="ml-auto font-mono text-[11px] text-muted-foreground">
                            {comCount}
                          </span>
                        )}
                      </DropdownMenuItem>
                    </>
                  )}
                  {canDelete && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => handleDelete(t)}
                      >
                        <Trash2 className="mr-2 size-3.5" />
                        Delete
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        },
      },
    ];

    return cols;
  }, [
    paged.assigneeMap,
    paged.subtaskCounts,
    paged.commentCounts,
    meta.memberMap,
    canManage,
    canDelete,
    currentUserId,
  ]);

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title={title}
        description={description}
        actions={
          canManage && (
            <Button
              type="button"
              size="sm"
              responsiveIcon
              aria-label="New Task"
              title="New Task"
              onClick={openCreate}
            >
              <Plus data-icon="inline-start" />
              <span className="hidden sm:inline">New Task</span>
            </Button>
          )
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:gap-3.5 lg:grid-cols-4">
        <Card
          role={mode === "all" || mode === "my" ? "button" : undefined}
          tabIndex={mode === "all" || mode === "my" ? 0 : undefined}
          onClick={() => {
            if (mode === "all" || mode === "my") {
              setStatusFilter("open");
              setPage(1);
            }
          }}
          onKeyDown={(e) => {
            if (
              (mode === "all" || mode === "my") &&
              (e.key === "Enter" || e.key === " ")
            ) {
              e.preventDefault();
              setStatusFilter("open");
              setPage(1);
            }
          }}
          className={[
            "gap-1.5 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:[--card-spacing:--spacing(5)]",
            mode === "all" || mode === "my"
              ? "cursor-pointer hover:ring-foreground/15"
              : "",
          ].join(" ")}
        >
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Open Tasks
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sky-500/12 text-sky-600 dark:text-sky-400 sm:size-8">
              <ListTodo className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent>
            {isInitialMetaLoading ? (
              <Skeleton className="h-6 w-12 sm:h-7 sm:w-14" />
            ) : (
              <div className="font-mono text-xl font-semibold tracking-tight sm:text-2xl">
                {meta.stats.open}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              {meta.stats.inProgress} in progress · {meta.stats.waiting} waiting
            </p>
          </CardContent>
        </Card>

        <Card className="gap-1.5 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:[--card-spacing:--spacing(5)]">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Due Today
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-500/12 text-amber-600 dark:text-amber-400 sm:size-8">
              <CalendarClock className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent>
            {isInitialMetaLoading ? (
              <Skeleton className="h-6 w-12 sm:h-7 sm:w-14" />
            ) : (
              <div className="font-mono text-xl font-semibold tracking-tight sm:text-2xl">
                {meta.stats.today}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              Scheduled for today
            </p>
          </CardContent>
        </Card>

        <Card className="gap-1.5 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:[--card-spacing:--spacing(5)]">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Overdue
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-400 sm:size-8">
              <AlertTriangle className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent>
            {isInitialMetaLoading ? (
              <Skeleton className="h-6 w-12 sm:h-7 sm:w-14" />
            ) : (
              <div
                className={[
                  "font-mono text-xl font-semibold tracking-tight sm:text-2xl",
                  meta.stats.overdue > 0
                    ? "text-rose-600 dark:text-rose-400"
                    : "",
                ].join(" ")}
              >
                {meta.stats.overdue}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              {meta.stats.overdue > 0
                ? "Requires immediate follow-up"
                : "No overdue tasks"}
            </p>
          </CardContent>
        </Card>

        <Card
          role={mode === "all" || mode === "my" ? "button" : undefined}
          tabIndex={mode === "all" || mode === "my" ? 0 : undefined}
          onClick={() => {
            if (mode === "all" || mode === "my") {
              setStatusFilter("closed");
              setPage(1);
            }
          }}
          onKeyDown={(e) => {
            if (
              (mode === "all" || mode === "my") &&
              (e.key === "Enter" || e.key === " ")
            ) {
              e.preventDefault();
              setStatusFilter("closed");
              setPage(1);
            }
          }}
          className={[
            "gap-1.5 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:[--card-spacing:--spacing(5)]",
            mode === "all" || mode === "my"
              ? "cursor-pointer hover:ring-foreground/15"
              : "",
          ].join(" ")}
        >
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Completed
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 sm:size-8">
              <CheckCircle2 className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent>
            {isInitialMetaLoading ? (
              <Skeleton className="h-6 w-12 sm:h-7 sm:w-14" />
            ) : (
              <div className="font-mono text-xl font-semibold tracking-tight sm:text-2xl">
                {meta.stats.completed}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              {meta.stats.total > 0
                ? `${Math.round((meta.stats.completed / meta.stats.total) * 100)}% of ${meta.stats.total} total`
                : "No tasks recorded yet"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Server-Paginated & Server-Filtered DataTable */}
      <DataTable
        columns={columns}
        data={paged.tasks}
        getRowId={(r) => String(r.id)}
        isLoading={isTableLoading}
        enableRowSelection={canManage || canDelete}
        enableColumnVisibility
        manualSorting
        sorting={sorting}
        onSortingChange={(next) => {
          setSorting(next);
          setPage(1);
        }}
        onRowClick={(row) => openEdit(row, "details")}
        pagination={{
          page,
          pageSize,
          totalItems: paged.total,
          onPageChange: setPage,
          onPageSizeChange: (nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          },
        }}
        toolbar={
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {(mode === "all" || mode === "my") && (
              <Tabs
                value={statusFilter}
                onValueChange={(v) => {
                  setStatusFilter(v as "all" | "open" | "closed");
                  setPage(1);
                }}
              >
                <TabsList variant="line">
                  <TabsTrigger value="all" className="px-3">
                    All ({meta.stats.total})
                  </TabsTrigger>
                  <TabsTrigger value="open" className="px-3">
                    Open ({meta.stats.open})
                  </TabsTrigger>
                  <TabsTrigger value="closed" className="px-3">
                    Done ({meta.stats.completed})
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-56">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search tasks..."
                  className="h-8 bg-card pl-8 text-xs"
                />
              </div>

              <Select
                value={priorityFilter}
                onValueChange={(v) => {
                  if (!v) return;
                  setPriorityFilter(String(v));
                  setPage(1);
                }}
              >
                <SelectTrigger size="sm" className="rounded-lg bg-card">
                  <SelectValue>
                    {priorityFilter === "all"
                      ? "Priority"
                      : (TASK_PRIORITY_META[priorityFilter as TaskPriority]
                          ?.label ?? priorityFilter)}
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

              {meta.availableSources.length > 0 && (
                <Select
                  value={sourceFilter}
                  onValueChange={(v) => {
                    if (!v) return;
                    setSourceFilter(String(v));
                    setPage(1);
                  }}
                >
                  <SelectTrigger size="sm" className="rounded-lg bg-card">
                    <SelectValue>
                      {sourceFilter === "all"
                        ? "Source"
                        : sourceFilter === "manual"
                          ? "Manual"
                          : sourceFilter.charAt(0).toUpperCase() +
                            sourceFilter.slice(1)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All sources</SelectItem>
                    <SelectItem value="manual">Manual</SelectItem>
                    {meta.availableSources.map((src) => (
                      <SelectItem key={src} value={src}>
                        {src.charAt(0).toUpperCase() + src.slice(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              <Select
                value={typeFilter}
                onValueChange={(v) => {
                  if (!v) return;
                  setTypeFilter(String(v));
                  setPage(1);
                }}
              >
                <SelectTrigger size="sm" className="rounded-lg bg-card">
                  <SelectValue>
                    {typeFilter === "all"
                      ? "Type"
                      : (TASK_TYPE_META[typeFilter as TaskType]?.label ??
                        typeFilter)}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All types</SelectItem>
                  {TASK_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {TASK_TYPE_META[t].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={labelFilter}
                onValueChange={(v) => {
                  if (!v) return;
                  setLabelFilter(String(v));
                  setPage(1);
                }}
              >
                <SelectTrigger size="sm" className="rounded-lg bg-card">
                  <SelectValue>
                    {labelFilter === "all"
                      ? "Label"
                      : (meta.availableLabels.find((l) => l.id === labelFilter)
                          ?.name ?? "Label")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All labels</SelectItem>
                  {meta.availableLabels.map((lbl) => (
                    <SelectItem key={lbl.id} value={lbl.id}>
                      {lbl.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {mode !== "my" && (
                <Select
                  value={assigneeFilter}
                  onValueChange={(v) => {
                    if (!v) return;
                    setAssigneeFilter(String(v));
                    setPage(1);
                  }}
                >
                  <SelectTrigger size="sm" className="rounded-lg bg-card">
                    <SelectValue>
                      {assigneeFilter === "all"
                        ? "Assignee"
                        : assigneeFilter === "unassigned"
                          ? "Unassigned"
                          : (meta.empMap.get(Number(assigneeFilter)) ??
                            "Assignee")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Everyone</SelectItem>
                    <SelectItem value="unassigned">Unassigned</SelectItem>
                    {meta.members.map((m) => (
                      <SelectItem key={m.id} value={String(m.id)}>
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {hasActiveFilter && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2 text-xs text-muted-foreground"
                  onClick={resetFilters}
                >
                  Reset
                </Button>
              )}
            </div>
          </div>
        }
        renderBulkActions={(selectedRows, clearSelection) => (
          <>
            {canManage && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={bulkBusy}
                onClick={() =>
                  void handleBulkComplete(selectedRows, clearSelection)
                }
              >
                <CheckCircle2 data-icon="inline-start" />
                Complete
              </Button>
            )}
            {canDelete && (
              <Button
                type="button"
                size="sm"
                variant="destructive"
                disabled={bulkBusy}
                onClick={() => handleBulkDelete(selectedRows, clearSelection)}
              >
                <Trash2 data-icon="inline-start" />
                Delete ({selectedRows.length})
              </Button>
            )}
          </>
        )}
        emptyState={
          <Empty className="border bg-card py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ListTodo />
              </EmptyMedia>
              <EmptyTitle>
                {hasActiveFilter ? "No matching tasks" : "No tasks found"}
              </EmptyTitle>
              <EmptyDescription>
                {hasActiveFilter
                  ? "Try clearing your search or changing status, priority, or label filters."
                  : mode === "overdue"
                    ? "Great! No overdue tasks right now."
                    : mode === "my"
                      ? "You have no tasks matching the active filters."
                      : "Create tasks to track follow-ups, inquiries, and checklists."}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              {hasActiveFilter ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={resetFilters}
                >
                  Reset Filters
                </Button>
              ) : (
                canManage &&
                mode !== "overdue" && (
                  <Button size="sm" onClick={openCreate}>
                    <Plus data-icon="inline-start" />
                    New Task
                  </Button>
                )
              )}
            </EmptyContent>
          </Empty>
        }
      />
    </div>
  );
}
