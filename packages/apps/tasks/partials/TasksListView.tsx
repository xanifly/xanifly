import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  Check,
  CheckCircle2,
  CheckSquare,
  ListTodo,
  Loader2,
  MessageSquare,
  Pencil,
  Plus,
  Repeat,
  Search,
  Trash2,
} from "lucide-react";
import { useSync } from "xansync";
import { Auth, Confirm, Drawer, extractRelationId } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Card,
  CardContent,
  Checkbox,
  Empty,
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "xanos/ui";
import {
  TASK_PRIORITIES,
  TASK_TYPES,
  TaskModel,
  type TaskPriority,
  type TaskRecurrence,
  type TaskStatus,
  type TaskType,
} from "../db";
import { Tasks } from "../lib/tasks";
import {
  TASK_PRIORITY_META,
  TASK_RECURRENCE_META,
  TASK_SOURCE_APP_LABELS,
  TASK_STATUS_META,
  TASK_TYPE_META,
  diffDaysFromToday,
  formatShortDate,
  getTodayYmd,
  isTaskClosed,
  isTaskDueToday,
  isTaskOverdue,
} from "../lib/tasksUtils";
import { fetchOrgTeamMembers } from "../lib/teamMembers";
import { tasksPermission } from "../permission";

export type TasksViewMode = "all" | "my" | "today" | "overdue";

interface TasksListViewProps {
  mode: TasksViewMode;
  title: string;
  description: string;
}

export function TasksListView({ mode, title, description }: TasksListViewProps) {
  const workspace = useUserBranchWorkspace();
  const currentUserId = Auth.data()?.id ?? 0;
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? 0;
  const canManage = tasksPermission.has("manage");
  const canDelete = tasksPermission.has("delete");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "closed">(
    mode === "all" ? "all" : "open",
  );
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");

  // Quick Add
  const [quickTitle, setQuickTitle] = useState("");
  const [quickAdding, setQuickAdding] = useState(false);

  // Bulk Selection
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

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
        order: { id: "desc" },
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

  const isInitialLoading = state.isLoading && !state.data;
  const tasks = state.data?.tasks ?? [];
  const members = state.data?.members ?? [];
  const empMap = state.data?.empMap ?? new Map<number, string>();
  const subtaskCounts =
    state.data?.subtaskCounts ?? new Map<number, { done: number; total: number }>();
  const commentCounts = state.data?.commentCounts ?? new Map<number, number>();

  const stats = useMemo(() => {
    const scopeTasks =
      mode === "my"
        ? tasks.filter(
            (t) => currentUserId > 0 && extractRelationId(t.assignee) === currentUserId,
          )
        : tasks;
    let open = 0;
    let today = 0;
    let overdue = 0;
    let completed = 0;
    for (const t of scopeTasks) {
      const st = t.status as TaskStatus;
      if (st === "completed") completed += 1;
      if (!isTaskClosed(st)) {
        open += 1;
        if (isTaskDueToday(t.dueDate, st)) today += 1;
        if (isTaskOverdue(t.dueDate, st)) overdue += 1;
      }
    }
    return { open, today, overdue, completed };
  }, [tasks, mode, currentUserId]);

  const sourceApps = useMemo(() => {
    const set = new Set<string>();
    for (const t of tasks) {
      if (t.sourceApp) set.add(String(t.sourceApp));
    }
    return Array.from(set);
  }, [tasks]);

  const hasActiveFilter =
    Boolean(search.trim()) ||
    priorityFilter !== "all" ||
    typeFilter !== "all" ||
    assigneeFilter !== "all" ||
    sourceFilter !== "all" ||
    (mode === "all" && statusFilter !== "all");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      const st = t.status as TaskStatus;
      const closed = isTaskClosed(st);
      const assigneeId = extractRelationId(t.assignee);

      if (mode === "my") {
        if (!currentUserId || assigneeId !== currentUserId) return false;
        if (statusFilter === "open" && closed) return false;
        if (statusFilter === "closed" && !closed) return false;
      } else if (mode === "today") {
        if (!isTaskDueToday(t.dueDate, st) && !isTaskOverdue(t.dueDate, st)) {
          return false;
        }
      } else if (mode === "overdue") {
        if (!isTaskOverdue(t.dueDate, st)) return false;
      } else {
        if (statusFilter === "open" && closed) return false;
        if (statusFilter === "closed" && !closed) return false;
      }

      if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
      if (typeFilter !== "all" && t.type !== typeFilter) return false;
      if (sourceFilter !== "all" && t.sourceApp !== sourceFilter) return false;
      if (assigneeFilter !== "all") {
        if (assigneeFilter === "unassigned") {
          if (assigneeId > 0) return false;
        } else if (String(assigneeId) !== assigneeFilter) {
          return false;
        }
      }

      if (!q) return true;
      const assigneeName = empMap.get(assigneeId) ?? "";
      return [t.title, t.description, t.sourceApp, t.groupKey, assigneeName]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [
    tasks,
    mode,
    currentUserId,
    search,
    statusFilter,
    priorityFilter,
    typeFilter,
    assigneeFilter,
    sourceFilter,
    empMap,
  ]);

  if (!workspace) return null;

  const openCreate = () => {
    Drawer.open(
      "tasks:task",
      { item: null },
      {
        title: "New Task",
        onSuccess: () => void state.reload(),
      },
    );
  };

  const openEdit = (
    task: any,
    defaultTab: "details" | "checklist" | "comments" = "details",
  ) => {
    Drawer.open(
      "tasks:task",
      { task, defaultTab },
      {
        title: "Edit Task",
        onSuccess: () => void state.reload(),
      },
    );
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim() || !orgId || !branchId || !canManage) return;
    setQuickAdding(true);
    try {
      await Tasks.create({
        organization: orgId,
        branch: branchId,
        title: quickTitle.trim(),
        dueDate: mode === "today" ? getTodayYmd() : null,
        assignee:
          mode === "my" && currentUserId > 0 ? currentUserId : null,
        createdBy: currentUserId > 0 ? currentUserId : null,
      });
      setQuickTitle("");
      toast.add({ title: "Task added.", type: "success" });
      await state.reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to add task.",
        type: "error",
      });
    } finally {
      setQuickAdding(false);
    }
  };

  const handleToggleDone = async (task: any) => {
    const isAssignee =
      currentUserId > 0 && extractRelationId(task.assignee) === currentUserId;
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
            orgId: workspace.org.id,
            branchId: workspace.branch.id,
            orgOid: workspace.org.oid,
            branchBid: workspace.branch.bid,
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
      await state.reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to update task.",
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
        setSelectedIds((prev) => prev.filter((id) => id !== Number(task.id)));
        toast.add({ title: "Task deleted.", type: "success" });
        await state.reload();
      },
    });
  };

  const filteredIds = filtered.map((t) => Number(t.id));
  const allVisibleSelected =
    filteredIds.length > 0 && filteredIds.every((id) => selectedIds.includes(id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const toggleSelectOne = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleBulkComplete = async () => {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    try {
      await Tasks.bulkComplete(selectedIds);
      toast.add({
        title: `${selectedIds.length} task(s) marked completed.`,
        type: "success",
      });
      setSelectedIds([]);
      await state.reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to update tasks.",
        type: "error",
      });
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    void Confirm.danger({
      title: `Delete ${selectedIds.length} selected task(s)?`,
      description: "Their checklists and comments will be permanently removed.",
      onConfirm: async () => {
        setBulkBusy(true);
        try {
          await Tasks.bulkDelete(selectedIds);
          toast.add({
            title: `${selectedIds.length} task(s) deleted.`,
            type: "success",
          });
          setSelectedIds([]);
          await state.reload();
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
    setAssigneeFilter("all");
    setSourceFilter("all");
    if (mode === "all") setStatusFilter("all");
  };

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title={title}
        description={description}
        actions={
          canManage && (
            <Button size="sm" onClick={openCreate}>
              <Plus className="mr-1.5 size-4" />
              New Task
            </Button>
          )
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="py-0 shadow-none">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs text-muted-foreground">Open</p>
              <div className="mt-1 font-mono text-2xl font-semibold">
                {isInitialLoading ? <Skeleton className="h-8 w-10" /> : stats.open}
              </div>
            </div>
            <div className="rounded-lg bg-primary/10 p-2 text-primary">
              <ListTodo className="size-4" />
            </div>
          </CardContent>
        </Card>
        <Card className="py-0 shadow-none">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs text-muted-foreground">Due Today</p>
              <div className="mt-1 font-mono text-2xl font-semibold">
                {isInitialLoading ? <Skeleton className="h-8 w-10" /> : stats.today}
              </div>
            </div>
            <div className="rounded-lg bg-amber-500/10 p-2 text-amber-600 dark:text-amber-400">
              <CalendarClock className="size-4" />
            </div>
          </CardContent>
        </Card>
        <Card className="py-0 shadow-none">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs text-muted-foreground">Overdue</p>
              <div className="mt-1 font-mono text-2xl font-semibold text-rose-600 dark:text-rose-400">
                {isInitialLoading ? (
                  <Skeleton className="h-8 w-10" />
                ) : (
                  stats.overdue
                )}
              </div>
            </div>
            <div className="rounded-lg bg-rose-500/10 p-2 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="size-4" />
            </div>
          </CardContent>
        </Card>
        <Card className="py-0 shadow-none">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs text-muted-foreground">Completed</p>
              <div className="mt-1 font-mono text-2xl font-semibold">
                {isInitialLoading ? (
                  <Skeleton className="h-8 w-10" />
                ) : (
                  stats.completed
                )}
              </div>
            </div>
            <div className="rounded-lg bg-emerald-500/10 p-2 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="size-4" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Add */}
      {canManage && mode !== "overdue" && (
        <form
          onSubmit={(e) => void handleQuickAdd(e)}
          className="flex items-center gap-2 rounded-xl border bg-card p-2"
        >
          <Plus className="ml-2 size-4 shrink-0 text-muted-foreground" />
          <Input
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder={
              mode === "my"
                ? "Quick add a task assigned to you and press Enter..."
                : mode === "today"
                  ? "Quick add a task due today and press Enter..."
                  : "Quick add a task and press Enter..."
            }
            className="h-8 flex-1 border-0 bg-transparent px-1 text-sm shadow-none focus-visible:ring-0"
          />
          <Button
            type="submit"
            size="sm"
            className="h-8"
            disabled={quickAdding || !quickTitle.trim()}
          >
            {quickAdding && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
            Add
          </Button>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter tasks..."
            className="h-8 rounded-lg bg-card pl-8 text-xs"
          />
        </div>

        {(mode === "all" || mode === "my") && (
          <Select
            value={statusFilter}
            onValueChange={(v) =>
              v && setStatusFilter(v as "all" | "open" | "closed")
            }
          >
            <SelectTrigger size="sm" className="rounded-lg bg-card">
              <SelectValue>
                {statusFilter === "all"
                  ? "Status"
                  : statusFilter === "open"
                    ? "Open"
                    : "Done"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="open">Open</SelectItem>
              <SelectItem value="closed">Done</SelectItem>
            </SelectContent>
          </Select>
        )}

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
          value={typeFilter}
          onValueChange={(v) => v && setTypeFilter(String(v))}
        >
          <SelectTrigger size="sm" className="rounded-lg bg-card">
            <SelectValue>
              {typeFilter === "all"
                ? "Type"
                : (TASK_TYPE_META[typeFilter as TaskType]?.label ?? typeFilter)}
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

        {mode !== "my" && (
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
        )}

        {sourceApps.length > 1 && (
          <Select
            value={sourceFilter}
            onValueChange={(v) => v && setSourceFilter(String(v))}
          >
            <SelectTrigger size="sm" className="rounded-lg bg-card">
              <SelectValue>
                {sourceFilter === "all"
                  ? "App"
                  : (TASK_SOURCE_APP_LABELS[sourceFilter] ?? sourceFilter)}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All apps</SelectItem>
              {sourceApps.map((app) => (
                <SelectItem key={app} value={app}>
                  {TASK_SOURCE_APP_LABELS[app] ?? app}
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

      {/* Bulk action bar */}
      {selectedIds.length > 0 && (canManage || canDelete) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-2.5 text-xs">
          <span className="font-medium">
            {selectedIds.length} task(s) selected
          </span>
          <div className="flex items-center gap-2">
            {canManage && (
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={bulkBusy}
                onClick={() => void handleBulkComplete()}
              >
                <Check className="mr-1 size-3" />
                Mark Done
              </Button>
            )}
            {canDelete && (
              <Button
                type="button"
                size="xs"
                variant="destructive"
                disabled={bulkBusy}
                onClick={handleBulkDelete}
              >
                <Trash2 className="mr-1 size-3" />
                Delete
              </Button>
            )}
            <Button
              type="button"
              size="xs"
              variant="ghost"
              onClick={() => setSelectedIds([])}
            >
              Clear
            </Button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
        {isInitialLoading ? (
          <Table>
            <TableHeader>
              <TableRow>
                {(canManage || canDelete) && <TableHead className="w-9" />}
                <TableHead className="w-10" />
                <TableHead>Task</TableHead>
                <TableHead>Assignee</TableHead>
                <TableHead>Due</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-24 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[0, 1, 2, 3, 4].map((idx) => (
                <TableRow key={idx}>
                  {(canManage || canDelete) && (
                    <TableCell>
                      <Skeleton className="size-4 rounded" />
                    </TableCell>
                  )}
                  <TableCell>
                    <Skeleton className="size-4 rounded" />
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <Skeleton className="h-3.5 w-48 max-w-full" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-3.5 w-24" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-3.5 w-20" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-3.5 w-14" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-5 w-18 rounded-full" />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex gap-1">
                      <Skeleton className="size-7 rounded-md" />
                      <Skeleton className="size-7 rounded-md" />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : filtered.length === 0 ? (
          <Empty className="py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ListTodo />
              </EmptyMedia>
              <EmptyTitle>No tasks found</EmptyTitle>
              <EmptyDescription>
                {mode === "overdue"
                  ? "Great! No overdue tasks right now."
                  : mode === "my"
                    ? "You have no tasks matching the active filters."
                    : "Create tasks to track follow-ups, inquiries, and checklists."}
              </EmptyDescription>
            </EmptyHeader>
            {canManage && mode !== "overdue" && (
              <Button size="sm" onClick={openCreate}>
                <Plus className="mr-1.5 size-4" />
                New Task
              </Button>
            )}
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  {(canManage || canDelete) && (
                    <TableHead className="w-9">
                      <Checkbox
                        checked={allVisibleSelected}
                        onCheckedChange={toggleSelectAll}
                        aria-label="Select all visible tasks"
                      />
                    </TableHead>
                  )}
                  <TableHead className="w-10" />
                  <TableHead>Task</TableHead>
                  <TableHead>Assignee</TableHead>
                  <TableHead>Due</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-24 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((t) => {
                  const id = Number(t.id);
                  const st = t.status as TaskStatus;
                  const done = st === "completed";
                  const overdue = isTaskOverdue(t.dueDate, st);
                  const daysLeft = t.dueDate ? diffDaysFromToday(t.dueDate) : 0;
                  const stMeta = TASK_STATUS_META[st];
                  const prioMeta = TASK_PRIORITY_META[t.priority as TaskPriority];
                  const typeMeta = TASK_TYPE_META[t.type as TaskType];
                  const recurrence = (t.recurrence as TaskRecurrence) || "none";
                  const assigneeId = extractRelationId(t.assignee);
                  const assigneeName = empMap.get(assigneeId);
                  const subCount = subtaskCounts.get(id);
                  const comCount = commentCounts.get(id) ?? 0;
                  const canToggle =
                    canManage || (currentUserId > 0 && assigneeId === currentUserId);
                  const isSelected = selectedIds.includes(id);

                  return (
                    <TableRow
                      key={id}
                      className={canManage ? "cursor-pointer" : undefined}
                      onClick={() => {
                        if (canManage) openEdit(t);
                      }}
                    >
                      {(canManage || canDelete) && (
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => toggleSelectOne(id)}
                            aria-label={`Select ${t.title}`}
                          />
                        </TableCell>
                      )}
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          disabled={!canToggle}
                          onClick={() => void handleToggleDone(t)}
                          className={`flex size-4 items-center justify-center rounded border transition-colors ${
                            done
                              ? "border-emerald-500 bg-emerald-500 text-white"
                              : "border-muted-foreground/40 hover:border-primary"
                          } ${!canToggle ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
                        >
                          {done && <Check className="size-3" />}
                        </button>
                      </TableCell>
                      <TableCell>
                        <div
                          className={`text-xs font-medium ${
                            done ? "text-muted-foreground line-through" : ""
                          }`}
                        >
                          {t.title}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                          <span>{typeMeta?.label ?? t.type}</span>
                          {t.sourceApp && t.sourceApp !== "tasks" && (
                            <Badge variant="outline" className="h-4 px-1.5 text-[9px]">
                              {TASK_SOURCE_APP_LABELS[t.sourceApp] ?? t.sourceApp}
                            </Badge>
                          )}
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
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {assigneeName || "—"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs">
                        {t.dueDate ? (
                          <>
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
                          </>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell
                        className={`text-xs font-medium ${prioMeta?.className ?? ""}`}
                      >
                        {prioMeta?.label ?? t.priority}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={`whitespace-nowrap text-[10px] ${stMeta?.className ?? ""}`}
                        >
                          {stMeta?.label ?? st}
                        </Badge>
                      </TableCell>
                      <TableCell
                        className="text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex gap-1">
                          {canManage && (
                            <Button
                              size="icon-xs"
                              variant="ghost"
                              title="Edit"
                              onClick={() => openEdit(t)}
                            >
                              <Pencil className="size-3.5" />
                            </Button>
                          )}
                          {canDelete && (
                            <Button
                              size="icon-xs"
                              variant="ghost"
                              title="Delete"
                              className="text-muted-foreground hover:text-destructive"
                              onClick={() => handleDelete(t)}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  );
}
