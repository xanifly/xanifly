import { useState } from "react";
import { Check, Loader2, Plus, Trash2 } from "lucide-react";
import { useSync } from "xansync";
import { useUserBranchWorkspace } from "xanos/hooks";
import { Badge, Button, Input, toast } from "xanos/ui";
import type { TaskPriority, TaskStatus, TaskType } from "../db";
import { Tasks } from "../lib/tasks";
import {
  TASK_PRIORITY_META,
  formatShortDate,
  isTaskOverdue,
} from "../lib/tasksUtils";

export interface EntityTasksPanelProps {
  sourceApp: string;
  entityType: string;
  entityId: number;
  groupKey?: string;
  defaultType?: TaskType;
  defaultPriority?: TaskPriority;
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
  groupKey,
  defaultType = "checklist",
  defaultPriority = "medium",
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
    if (!orgId || !entityId) return [];
    return Tasks.listForEntity({
      organization: orgId,
      sourceApp,
      entityType,
      entityId,
      groupKey,
    });
  }, [orgId, sourceApp, entityType, entityId, groupKey]);

  const rows = (state.data ?? []) as any[];
  const doneCount = rows.filter((r) => r.status === "completed").length;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !orgId || !branchId || !entityId) return;
    setAdding(true);
    try {
      await Tasks.create({
        organization: orgId,
        branch: branchId,
        title: newTitle.trim(),
        type: defaultType,
        priority: defaultPriority,
        sourceApp,
        entityType,
        entityId,
        groupKey: groupKey ?? null,
        sortOrder: rows.length,
      });
      setNewTitle("");
      await state.reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to add task.",
        type: "error",
      });
    } finally {
      setAdding(false);
    }
  };

  const handleToggle = async (row: any) => {
    if (!canManage) return;
    try {
      await Tasks.toggleDone(Number(row.id), row.status as TaskStatus);
      await state.reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to update task.",
        type: "error",
      });
    }
  };

  const handleDelete = async (row: any) => {
    if (!canDelete) return;
    try {
      await Tasks.delete(Number(row.id));
      await state.reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to delete task.",
        type: "error",
      });
    }
  };

  return (
    <div className={className ?? "flex flex-col gap-3"}>
      {(title || rows.length > 0) && (
        <div className="flex items-center justify-between gap-2">
          {title && (
            <div className="text-xs font-semibold text-foreground">{title}</div>
          )}
          {rows.length > 0 && (
            <Badge variant="secondary" className="font-mono text-[10px]">
              {doneCount}/{rows.length}
            </Badge>
          )}
        </div>
      )}

      {rows.length > 0 && (
        <div className="divide-y rounded-xl border bg-card">
          {rows.map((row) => {
            const done = row.status === "completed";
            const overdue = isTaskOverdue(
              row.dueDate,
              row.status as TaskStatus,
            );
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
                  {(row.dueDate || row.priority === "high" || row.priority === "urgent") && (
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
                      {(row.priority === "high" || row.priority === "urgent") && (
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
