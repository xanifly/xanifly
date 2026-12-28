import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  Check,
  CheckCircle2,
  ListTodo,
  Pencil,
  Plus,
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
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Input,
  SectionPageHeader,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "xanos/ui";
import { fetchOrgTeamMembers } from "../lib/teamMembers";
import { TaskModel, type TaskPriority, type TaskStatus, type TaskType } from "../db";
import { Tasks } from "../lib/tasks";
import {
  TASK_PRIORITY_META,
  TASK_SOURCE_APP_LABELS,
  TASK_STATUS_META,
  TASK_TYPE_META,
  diffDaysFromToday,
  formatShortDate,
  isTaskClosed,
  isTaskDueToday,
  isTaskOverdue,
} from "../lib/tasksUtils";
import { tasksPermission } from "../permission";

export type TasksViewMode = "all" | "today" | "overdue";

interface TasksListViewProps {
  mode: TasksViewMode;
  title: string;
  description: string;
}

export function TasksListView({ mode, title, description }: TasksListViewProps) {
  const workspace = useUserBranchWorkspace();
  const currentUserId = Auth.data()?.id ?? 0;
  const orgId = workspace?.org.id ?? 0;
  const canManage = tasksPermission.has("manage");
  const canDelete = tasksPermission.has("delete");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "closed">(
    mode === "all" ? "all" : "open",
  );
  const [sourceFilter, setSourceFilter] = useState<string>("all");

  const state = useSync(async () => {
    if (!orgId) return { tasks: [], empMap: new Map<number, string>() };
    const [tasks, members] = await Promise.all([
      TaskModel.find({
        where: { organization: orgId },
        order: { id: "desc" },
        limit: { take: 500 },
      }),
      fetchOrgTeamMembers(orgId),
    ]);
    const empMap = new Map<number, string>();
    for (const m of members) {
      empMap.set(m.id, m.name);
    }
    return { tasks: (tasks ?? []) as any[], empMap };
  }, [orgId]);

  const tasks = state.data?.tasks ?? [];
  const empMap = state.data?.empMap ?? new Map<number, string>();

  const stats = useMemo(() => {
    let open = 0;
    let today = 0;
    let overdue = 0;
    let completed = 0;
    for (const t of tasks) {
      const st = t.status as TaskStatus;
      if (st === "completed") completed += 1;
      if (!isTaskClosed(st)) {
        open += 1;
        if (isTaskDueToday(t.dueDate, st)) today += 1;
        if (isTaskOverdue(t.dueDate, st)) overdue += 1;
      }
    }
    return { open, today, overdue, completed };
  }, [tasks]);

  const sourceApps = useMemo(() => {
    const set = new Set<string>();
    for (const t of tasks) {
      if (t.sourceApp) set.add(String(t.sourceApp));
    }
    return Array.from(set);
  }, [tasks]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      const st = t.status as TaskStatus;
      const closed = isTaskClosed(st);

      if (mode === "today") {
        if (!isTaskDueToday(t.dueDate, st) && !isTaskOverdue(t.dueDate, st)) {
          return false;
        }
      } else if (mode === "overdue") {
        if (!isTaskOverdue(t.dueDate, st)) return false;
      } else {
        if (statusFilter === "open" && closed) return false;
        if (statusFilter === "closed" && !closed) return false;
        if (sourceFilter !== "all" && t.sourceApp !== sourceFilter) return false;
      }

      if (!q) return true;
      const assigneeName = empMap.get(extractRelationId(t.assignee)) ?? "";
      return [t.title, t.description, t.sourceApp, t.groupKey, assigneeName]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [tasks, mode, search, statusFilter, sourceFilter, empMap]);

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

  const openEdit = (task: any) => {
    Drawer.open(
      "tasks:task",
      { task },
      {
        title: `Edit Task`,
        onSuccess: () => void state.reload(),
      },
    );
  };

  const handleToggleDone = async (task: any) => {
    const isAssignee =
      currentUserId > 0 && extractRelationId(task.assignee) === currentUserId;
    if (!canManage && !isAssignee) return;
    try {
      const next = await Tasks.toggleDone(
        Number(task.id),
        task.status as TaskStatus,
      );
      toast.add({
        title: next === "completed" ? "Task completed." : "Task reopened.",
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
      onConfirm: async () => {
        await Tasks.delete(Number(task.id));
        toast.add({ title: "Task deleted.", type: "success" });
        await state.reload();
      },
    });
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
              <p className="mt-1 font-mono text-2xl font-semibold">
                {stats.open}
              </p>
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
              <p className="mt-1 font-mono text-2xl font-semibold">
                {stats.today}
              </p>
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
              <p className="mt-1 font-mono text-2xl font-semibold text-rose-600 dark:text-rose-400">
                {stats.overdue}
              </p>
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
              <p className="mt-1 font-mono text-2xl font-semibold">
                {stats.completed}
              </p>
            </div>
            <div className="rounded-lg bg-emerald-500/10 p-2 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="size-4" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks, assignee, app..."
            className="pl-8"
          />
        </div>

        {mode === "all" && (
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["all", "All"],
                ["open", "Open"],
                ["closed", "Done"],
              ] as const
            ).map(([k, label]) => (
              <Button
                key={k}
                type="button"
                size="sm"
                variant={statusFilter === k ? "default" : "outline"}
                className="h-8 text-xs"
                onClick={() => setStatusFilter(k)}
              >
                {label}
              </Button>
            ))}

            {sourceApps.length > 1 && (
              <>
                <span className="mx-1 h-4 w-px bg-border" />
                <Button
                  type="button"
                  size="sm"
                  variant={sourceFilter === "all" ? "secondary" : "ghost"}
                  className="h-8 text-xs"
                  onClick={() => setSourceFilter("all")}
                >
                  All Apps
                </Button>
                {sourceApps.map((app) => (
                  <Button
                    key={app}
                    type="button"
                    size="sm"
                    variant={sourceFilter === app ? "secondary" : "ghost"}
                    className="h-8 text-xs"
                    onClick={() => setSourceFilter(app)}
                  >
                    {TASK_SOURCE_APP_LABELS[app] ?? app}
                  </Button>
                ))}
              </>
            )}
          </div>
        )}
      </div>

      {/* Table */}
      <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
        {state.isLoading ? (
          <div className="space-y-3 p-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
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
                  : "Create tasks to track follow-ups, inquiries, and checklists across all apps."}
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
                  <TableHead className="w-10" />
                  <TableHead>Task</TableHead>
                  <TableHead>App / Group</TableHead>
                  <TableHead>Assignee</TableHead>
                  <TableHead>Due</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-24 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((t) => {
                  const st = t.status as TaskStatus;
                  const done = st === "completed";
                  const overdue = isTaskOverdue(t.dueDate, st);
                  const daysLeft = t.dueDate ? diffDaysFromToday(t.dueDate) : 0;
                  const stMeta = TASK_STATUS_META[st];
                  const prioMeta = TASK_PRIORITY_META[t.priority as TaskPriority];
                  const typeMeta = TASK_TYPE_META[t.type as TaskType];
                  const assigneeId = extractRelationId(t.assignee);
                  const assigneeName = empMap.get(assigneeId);
                  const canToggle =
                    canManage || (currentUserId > 0 && assigneeId === currentUserId);

                  return (
                    <TableRow key={t.id}>
                      <TableCell>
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
                        <div className="text-[11px] text-muted-foreground">
                          {typeMeta?.label ?? t.type}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-[10px]">
                          {TASK_SOURCE_APP_LABELS[t.sourceApp] ?? t.sourceApp}
                        </Badge>
                        {t.groupKey && (
                          <div className="mt-0.5 text-[10px] capitalize text-muted-foreground">
                            {String(t.groupKey).replace(/_/g, " ")}
                          </div>
                        )}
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
                      <TableCell className="text-right">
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
