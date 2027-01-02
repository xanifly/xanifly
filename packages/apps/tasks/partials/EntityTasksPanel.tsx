import { useState } from "react";
import {
  Check,
  CheckSquare,
  ChevronRight,
  ExternalLink,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { useSync } from "xansync";
import { Drawer } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { Badge, Button, Input, toast } from "xanos/ui";
import type { TaskPriority, TaskStatus } from "../db";
import { Tasks } from "../lib/tasks";
import {
  TASK_PRIORITY_META,
  TASK_STATUS_META,
  formatShortDate,
  isTaskOverdue,
} from "../lib/tasksUtils";

export interface EntityTasksPanelProps {
  sourceApp: string;
  entityType: string;
  entityId: number;
  entityGroup?: string;
  defaultPriority?: TaskPriority;
  /** "tasks" creates one task per item (default); "checklist" keeps one task per entity with subtask items; "summary" shows compact task card(s) and opens full task drawer. */
  mode?: "tasks" | "checklist" | "summary";
  /** Title used when auto-creating the single parent task in "checklist" mode. */
  taskTitle?: string;
  title?: string;
  placeholder?: string;
  canManage?: boolean;
  canDelete?: boolean;
  className?: string;
}

/**
 * Drop-in universal tasks/checklist widget usable inside ANY app page or drawer.
 */
export function EntityTasksPanel({
  sourceApp,
  entityType,
  entityId,
  entityGroup,
  defaultPriority = "medium",
  mode = "tasks",
  taskTitle,
  title,
  placeholder = "Add a task and press Enter...",
  canManage = true,
  canDelete = true,
  className,
}: EntityTasksPanelProps) {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? 0;

  const [newTitle, setNewTitle] = useState("");
  const [adding, setAdding] = useState(false);

  const state = useSync(async () => {
    if (!orgId || !entityId) {
      return {
        parentTask: null as any,
        items: [] as any[],
        subtaskCounts: new Map<number, { done: number; total: number }>(),
      };
    }
    const taskRows = ((await Tasks.listForEntity({
      organization: orgId,
      sourceApp,
      entityType,
      entityId,
      entityGroup,
    })) ?? []) as any[];

    if (mode === "checklist") {
      const parentTask = taskRows[0] ?? null;
      const subtasks = parentTask
        ? (((await Tasks.listSubtasks(Number(parentTask.id))) ?? []) as any[])
        : [];
      return {
        parentTask,
        items: subtasks,
        subtaskCounts: new Map<number, { done: number; total: number }>(),
      };
    }

    if (mode === "summary") {
      const ids = taskRows
        .map((r) => Number(r.id))
        .filter((id) => Number.isFinite(id) && id > 0);
      const subtaskCounts =
        ids.length > 0
          ? await Tasks.listSubtaskCounts(orgId, ids)
          : new Map<number, { done: number; total: number }>();
      return { parentTask: null as any, items: taskRows, subtaskCounts };
    }

    return {
      parentTask: null as any,
      items: taskRows,
      subtaskCounts: new Map<number, { done: number; total: number }>(),
    };
  }, [orgId, sourceApp, entityType, entityId, entityGroup, mode]);

  const parentTask = state.data?.parentTask ?? null;
  const rows = state.data?.items ?? [];
  const subtaskCounts =
    state.data?.subtaskCounts ??
    new Map<number, { done: number; total: number }>();
  const doneCount =
    mode === "checklist"
      ? rows.filter((r) => Boolean(r.isDone)).length
      : rows.filter((r) => r.status === "completed").length;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !orgId || !branchId || !entityId) return;
    setAdding(true);
    try {
      if (mode === "checklist") {
        let taskId = Number(parentTask?.id ?? 0);
        if (!taskId) {
          const created = (await Tasks.create({
            organization: orgId,
            branch: branchId,
            title: (taskTitle?.trim() || `${entityType} #${entityId}`).slice(
              0,
              220,
            ),
            priority: defaultPriority,
            sourceApp,
            entityType,
            entityId,
            entityGroup: entityGroup ?? null,
          })) as any;
          const row = Array.isArray(created) ? created[0] : created;
          taskId = Number(row?.id ?? 0);
        }
        if (!taskId) {
          throw new Error("Failed to create parent task.");
        }
        await Tasks.addSubtask(orgId, taskId, newTitle.trim(), rows.length);
      } else {
        await Tasks.create({
          organization: orgId,
          branch: branchId,
          title: newTitle.trim(),
          priority: defaultPriority,
          sourceApp,
          entityType,
          entityId,
          entityGroup: entityGroup ?? null,
        });
      }
      setNewTitle("");
      await state.reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to add item.",
        type: "error",
      });
    } finally {
      setAdding(false);
    }
  };

  const handleToggle = async (row: any) => {
    if (!canManage) return;
    try {
      if (mode === "checklist") {
        await Tasks.toggleSubtask(Number(row.id), Boolean(row.isDone));
      } else {
        await Tasks.toggleDone(Number(row.id), row.status as TaskStatus);
      }
      await state.reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to update item.",
        type: "error",
      });
    }
  };

  const handleDelete = async (row: any) => {
    if (!canDelete) return;
    try {
      if (mode === "checklist") {
        await Tasks.deleteSubtask(Number(row.id));
      } else {
        await Tasks.delete(Number(row.id));
      }
      await state.reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to delete item.",
        type: "error",
      });
    }
  };

  const openParentTask = () => {
    if (!parentTask) return;
    Drawer.open(
      "tasks:task",
      {
        task: parentTask,
        defaultTab: "checklist",
        onChanged: () => void state.reload(),
      },
      {
        title: parentTask.title || "Task Details",
        onSuccess: () => void state.reload(),
      },
    );
  };

  const openTaskDrawer = (task: any) => {
    Drawer.open(
      "tasks:task",
      {
        task,
        defaultTab: "details",
        onChanged: () => void state.reload(),
      },
      {
        title: task.title || "Task Details",
        onSuccess: () => void state.reload(),
      },
    );
  };

  const openCreateTask = () => {
    Drawer.open(
      "tasks:task",
      {
        item: null,
        sourceApp,
        entityType,
        entityId,
        entityGroup,
        initialTitle: taskTitle,
        onChanged: () => void state.reload(),
      },
      {
        title: taskTitle || "New Task",
        onSuccess: () => void state.reload(),
      },
    );
  };

  if (mode === "summary") {
    return (
      <div className={className ?? "flex flex-col gap-2"}>
        <div className="flex items-center justify-between gap-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {title || "Tasks"}
            {rows.length > 0 && (
              <span className="ml-1.5 font-mono text-[10px] font-normal">
                ({doneCount}/{rows.length})
              </span>
            )}
          </div>
          {canManage && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="h-6 gap-1 px-2 text-[11px]"
              onClick={openCreateTask}
            >
              <Plus className="size-3" />
              {rows.length > 0 ? "Add Task" : "Create Task"}
            </Button>
          )}
        </div>

        {rows.length > 0 && (
          <div className="flex flex-col gap-1.5">
            {rows.map((row) => {
              const st = row.status as TaskStatus;
              const done = st === "completed";
              const stMeta = TASK_STATUS_META[st];
              const prioMeta =
                TASK_PRIORITY_META[row.priority as TaskPriority];
              const overdue = isTaskOverdue(row.dueDate, st);
              const sub = subtaskCounts.get(Number(row.id));

              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => openTaskDrawer(row)}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg border bg-card px-3 py-2 text-left transition-colors hover:bg-muted/40"
                >
                  <div className="min-w-0 flex-1">
                    <div
                      className={`truncate text-xs font-medium ${
                        done ? "text-muted-foreground line-through" : ""
                      }`}
                    >
                      {row.title}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
                      <Badge
                        variant="outline"
                        className={`h-4 px-1.5 text-[9px] leading-none ${stMeta?.className ?? ""}`}
                      >
                        {stMeta?.label ?? st}
                      </Badge>
                      {sub && sub.total > 0 && (
                        <span className="inline-flex items-center gap-0.5 font-mono">
                          <CheckSquare className="size-2.5" />
                          {sub.done}/{sub.total}
                        </span>
                      )}
                      {row.dueDate && (
                        <span
                          className={
                            overdue
                              ? "font-medium text-rose-600 dark:text-rose-400"
                              : ""
                          }
                        >
                          {formatShortDate(row.dueDate)}
                        </span>
                      )}
                      {(row.priority === "high" ||
                        row.priority === "urgent") && (
                        <span className={prioMeta?.className}>
                          {prioMeta?.label}
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={className ?? "flex flex-col gap-3"}>
      {(title || rows.length > 0 || (mode === "checklist" && parentTask)) && (
        <div className="flex items-center justify-between gap-2">
          {title && (
            <div className="text-xs font-semibold text-foreground">{title}</div>
          )}
          <div className="flex items-center gap-1.5">
            {rows.length > 0 && (
              <Badge variant="secondary" className="font-mono text-[10px]">
                {doneCount}/{rows.length}
              </Badge>
            )}
            {mode === "checklist" && parentTask && (
              <button
                type="button"
                onClick={openParentTask}
                className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                title="Open task details"
              >
                Open
                <ExternalLink className="size-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {rows.length > 0 && (
        <div className="divide-y rounded-xl border bg-card">
          {rows.map((row) => {
            const done =
              mode === "checklist"
                ? Boolean(row.isDone)
                : row.status === "completed";
            const overdue =
              mode !== "checklist" &&
              isTaskOverdue(row.dueDate, row.status as TaskStatus);
            const prioMeta =
              TASK_PRIORITY_META[row.priority as TaskPriority];

            return (
              <div
                key={row.id}
                className="flex items-center gap-2.5 px-3 py-2.5"
              >
                <button
                  type="button"
                  disabled={!canManage}
                  onClick={() => void handleToggle(row)}
                  className={`flex size-4 shrink-0 items-center justify-center rounded border transition-colors ${
                    done
                      ? "border-emerald-500 bg-emerald-500 text-white"
                      : "border-muted-foreground/40 hover:border-primary"
                  }`}
                >
                  {done && <Check className="size-3" />}
                </button>

                <div className="min-w-0 flex-1">
                  <div
                    className={`truncate text-xs font-medium ${
                      done ? "text-muted-foreground line-through" : ""
                    }`}
                  >
                    {row.title}
                  </div>
                  {mode !== "checklist" &&
                    (row.dueDate ||
                      row.priority === "high" ||
                      row.priority === "urgent") && (
                      <div className="mt-0.5 flex items-center gap-2 text-[10px]">
                        {row.dueDate && (
                          <span
                            className={
                              overdue
                                ? "font-medium text-rose-600 dark:text-rose-400"
                                : "text-muted-foreground"
                            }
                          >
                            {formatShortDate(row.dueDate)}
                          </span>
                        )}
                        {(row.priority === "high" ||
                          row.priority === "urgent") && (
                          <span className={prioMeta?.className}>
                            {prioMeta?.label}
                          </span>
                        )}
                      </div>
                    )}
                </div>

                {canDelete && (
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() => void handleDelete(row)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {canManage && (
        <form onSubmit={handleAdd} className="flex items-center gap-2">
          <Input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder={placeholder}
            className="h-8 flex-1 text-xs"
          />
          <Button
            type="submit"
            size="sm"
            className="h-8 gap-1 px-2.5 text-xs"
            disabled={adding || !newTitle.trim()}
          >
            {adding ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Plus className="size-3.5" />
            )}
            Add
          </Button>
        </form>
      )}
    </div>
  );
}
