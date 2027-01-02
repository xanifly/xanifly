import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  CheckSquare,
  Copy,
  ListTodo,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Plus,
  Repeat,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useSync } from "xansync";
import { Auth, Confirm, Drawer, extractRelationId } from "xanos";
import { useDataTable, useUserBranchWorkspace } from "xanos/hooks";
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
  Badge,
  Button,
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
  SectionPageHeader,
  toast,
  type ColumnDef,
} from "xanos/ui";
import {
  TASK_PRIORITIES,
  type TaskPriority,
  type TaskRecurrence,
  type TaskStatus,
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
  TASK_PRIORITY_META,
  TASK_RECURRENCE_META,
  TASK_STATUS_META,
  diffDaysFromToday,
  formatShortDate,
  isTaskClosed,
  resolveTaskAssignees,
} from "../lib/tasksUtils";
import { useDebouncedValue } from "../lib/useDebouncedValue";
import { tasksPermission } from "../permission";

export type { TasksViewMode };

export interface TaskEntityInfo {
  label: string;
  subtitle?: string | null;
  copyValue?: string;
  onClick?: () => void;
}

interface TasksListViewProps {
  mode: TasksViewMode;
  title: string;
  description: string;
  lockedSourceApp?: string;
  initialSourceFilter?: string;
  allowedSourceApps?: string[];
  entityColumnTitle?: string;
  resolveEntityLabels?: (tasks: any[]) => Promise<Map<number, TaskEntityInfo>>;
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

export function TasksListView({
  mode,
  title,
  description,
  lockedSourceApp,
  initialSourceFilter,
  allowedSourceApps,
  entityColumnTitle,
  resolveEntityLabels,
}: TasksListViewProps) {
  const workspace = useUserBranchWorkspace();
  const currentUserId = Auth.data()?.id ?? 0;
  const orgId = workspace?.org.id ?? 0;
  const canManage = tasksPermission.has("manage");
  const canViewAll = tasksPermission.has("view_all") || canManage;
  const canDelete = tasksPermission.has("delete");
  const scopeToMine = !canViewAll;

  const table = useDataTable({
    tab: mode === "all" ? "all" : "open",
    q: "",
    priority: "all",
    source: lockedSourceApp ?? initialSourceFilter ?? "all",
    assignee: "all",
    page: 1,
    pageSize: 15,
  });
  const search = table.search;
  const debouncedSearch = useDebouncedValue(search, 250);
  const statusFilter = table.filters.tab as "all" | "open" | "closed";
  const priorityFilter = table.filters.priority;
  const sourceFilter = table.filters.source;
  const effectiveSourceFilter = lockedSourceApp ?? sourceFilter;
  const assigneeFilter = table.filters.assignee;
  const page = table.page;
  const pageSize = table.pageSize;
  const sorting = table.sorting;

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
    reload: reloadMeta,
  } = useSync(
    () =>
      fetchTasksMeta({
        orgId,
        mode,
        currentUserId,
        scopeToMine,
        sourceFilter: effectiveSourceFilter,
        allowedSourceApps,
      }),
    [
      orgId,
      mode,
      currentUserId,
      scopeToMine,
      effectiveSourceFilter,
      allowedSourceApps?.join(","),
    ],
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
        sourceFilter: effectiveSourceFilter,
        allowedSourceApps,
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
      effectiveSourceFilter,
      allowedSourceApps?.join(","),
      assigneeFilter,
      debouncedSearch,
      sortField,
      sortDirection,
    ],
  );

  useEffect(() => {
    if (pagedRaw && page > pagedRaw.pages) {
      table.setPage(Math.max(1, pagedRaw.pages));
    }
  }, [pagedRaw, page]);

  const meta = metaRaw ?? EMPTY_TASKS_META;
  const paged = pagedRaw ?? EMPTY_PAGINATED_TASKS;
  const isTableLoading = isPageLoading && !pagedRaw;

  const entityTasksKey = resolveEntityLabels
    ? paged.tasks
        .map((t) => `${t.id}:${t.entityId ?? ""}`)
        .join(",")
    : "";

  const { data: entityLabelMap } = useSync(async () => {
    if (!resolveEntityLabels || paged.tasks.length === 0) {
      return new Map<number, TaskEntityInfo>();
    }
    return resolveEntityLabels(paged.tasks);
  }, [entityTasksKey, Boolean(resolveEntityLabels)]);

  const reloadAll = () => {
    void reloadMeta();
    void reloadTasks();
  };

  const hasActiveFilter =
    Boolean(search.trim()) ||
    priorityFilter !== "all" ||
    (!lockedSourceApp && sourceFilter !== "all") ||
    assigneeFilter !== "all" ||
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
    table.reset(
      lockedSourceApp
        ? mode === "all"
          ? ["q", "priority", "assignee", "tab", "page"]
          : ["q", "priority", "assignee", "page"]
        : mode === "all"
          ? ["q", "priority", "source", "assignee", "tab", "page"]
          : ["q", "priority", "source", "assignee", "page"],
    );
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
          const recurrence = (t.recurrence as TaskRecurrence) || "none";
          const subCount = paged.subtaskCounts.get(id);
          const comCount = paged.commentCounts.get(id) ?? 0;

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
      ...(resolveEntityLabels
        ? [
            {
              id: "linkedEntity",
              enableSorting: false,
              header: entityColumnTitle || "Linked",
              cell: ({ row }: { row: { original: any } }) => {
                const t = row.original;
                const info = entityLabelMap?.get(Number(t.id));
                if (!info) {
                  return (
                    <span className="text-xs text-muted-foreground">—</span>
                  );
                }
                const copyText = info.copyValue ?? info.label;
                return (
                  <div
                    className="min-w-32 max-w-48 py-0.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-1">
                      {info.onClick ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            info.onClick?.();
                          }}
                          className="cursor-pointer truncate font-mono text-xs font-medium text-primary hover:underline"
                          title={`Preview ${info.label}`}
                        >
                          {info.label}
                        </button>
                      ) : (
                        <span className="truncate font-mono text-xs font-medium">
                          {info.label}
                        </span>
                      )}
                      {copyText && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void navigator.clipboard?.writeText(copyText);
                            toast.add({
                              title: `Copied ${copyText}`,
                              type: "success",
                            });
                          }}
                          className="inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          title={`Copy ${copyText}`}
                          aria-label={`Copy ${copyText}`}
                        >
                          <Copy className="size-3" />
                        </button>
                      )}
                    </div>
                    {info.subtitle && (
                      <div className="truncate text-[11px] text-muted-foreground">
                        {info.subtitle}
                      </div>
                    )}
                  </div>
                );
              },
            } satisfies ColumnDef<any>,
          ]
        : []),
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
    entityLabelMap,
    entityColumnTitle,
    Boolean(resolveEntityLabels),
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

      {/* Server-Paginated & Server-Filtered DataTable */}
      <DataTable
        table={table}
        columns={columns}
        data={paged.tasks}
        totalItems={paged.total}
        getRowId={(r) => String(r.id)}
        isLoading={isTableLoading}
        enableRowSelection={canManage || canDelete}
        enableColumnVisibility
        manualSorting
        onSortingChange={(next) => {
          table.setSorting(next);
          table.setPage(1);
        }}
        onRowClick={(row) => openEdit(row, "details")}
        tabs={
          mode === "all" || mode === "my"
            ? {
                items: [
                  { value: "all", label: "All", count: meta.stats.total },
                  { value: "open", label: "Open", count: meta.stats.open },
                  {
                    value: "closed",
                    label: "Done",
                    count: Math.max(0, meta.stats.total - meta.stats.open),
                  },
                ],
              }
            : undefined
        }
        search={{
          placeholder: "Search tasks...",
        }}
        filters={[
          {
            key: "priority",
            placeholder: "Priority",
            className: "w-32",
            options: [
              { value: "all", label: "All priorities" },
              ...TASK_PRIORITIES.map((p) => ({
                value: p,
                label: TASK_PRIORITY_META[p].label,
              })),
            ],
          },
          ...(!lockedSourceApp &&
          (meta.availableSources.length > 0 || sourceFilter !== "all")
            ? [
                {
                  key: "source",
                  placeholder: "Source",
                  className: "w-32",
                  options: [
                    { value: "all", label: "All sources" },
                    { value: "manual", label: "Manual" },
                    ...meta.availableSources.map((src) => ({
                      value: src,
                      label: src.charAt(0).toUpperCase() + src.slice(1),
                    })),
                  ],
                },
              ]
            : []),
          ...(mode !== "my"
            ? [
                {
                  key: "assignee",
                  placeholder: "Assignee",
                  className: "w-36",
                  options: [
                    { value: "all", label: "Everyone" },
                    { value: "unassigned", label: "Unassigned" },
                    ...meta.members.map((m) => ({
                      value: String(m.id),
                      label: m.name,
                    })),
                  ],
                },
              ]
            : []),
        ]}
        hasActiveFilters={hasActiveFilter}
        onResetFilters={resetFilters}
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
