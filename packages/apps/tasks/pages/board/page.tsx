import { Plus } from "lucide-react";
import { useSync } from "xansync";
import { Auth, Drawer, extractRelationId } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { Badge, Button, SectionPageHeader, toast } from "xanos/ui";
import { fetchOrgTeamMembers } from "../../lib/teamMembers";
import { TaskModel, type TaskPriority, type TaskStatus } from "../../db";
import { Tasks } from "../../lib/tasks";
import {
  TASK_PRIORITY_META,
  TASK_SOURCE_APP_LABELS,
  TASK_STATUS_META,
  formatShortDate,
  isTaskOverdue,
} from "../../lib/tasksUtils";
import { tasksPermission } from "../../permission";

const BOARD_COLUMNS: TaskStatus[] = ["todo", "in_progress", "waiting", "completed"];

export default function TasksBoardPage() {
  const workspace = useUserBranchWorkspace();
  const currentUserId = Auth.data()?.id ?? 0;
  const orgId = workspace?.org.id ?? 0;
  const canManage = tasksPermission.has("manage");

  const state = useSync(async () => {
    if (!orgId) return { tasks: [], empMap: new Map<number, string>() };
    const [tasks, members] = await Promise.all([
      TaskModel.find({
        where: { organization: orgId },
        order: { sortOrder: "asc", id: "desc" },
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

  if (!workspace) return null;

  const moveStatus = async (taskId: number, status: TaskStatus) => {
    try {
      await Tasks.setStatus(taskId, status);
      await state.reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to move task.",
        type: "error",
      });
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Task Board"
        description="Track task progress across workflow stages."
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

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {BOARD_COLUMNS.map((col) => {
          const items = tasks.filter((t) => t.status === col);
          const meta = TASK_STATUS_META[col];
          return (
            <div
              key={col}
              className="flex min-h-[380px] flex-col gap-2.5 rounded-xl border bg-muted/20 p-3"
            >
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-semibold">{meta.label}</span>
                <Badge variant="secondary" className="h-5 font-mono text-[10px]">
                  {items.length}
                </Badge>
              </div>

              <div className="flex flex-col gap-2">
                {items.map((t) => {
                  const overdue = isTaskOverdue(t.dueDate, col);
                  const prio = TASK_PRIORITY_META[t.priority as TaskPriority];
                  const assigneeId = extractRelationId(t.assignee);
                  const assignee = empMap.get(assigneeId);
                  const canMove =
                    canManage || (currentUserId > 0 && assigneeId === currentUserId);

                  return (
                    <div
                      key={t.id}
                      onClick={() => {
                        if (!canManage) return;
                        Drawer.open(
                          "tasks:task",
                          { task: t },
                          {
                            title: "Edit Task",
                            onSuccess: () => void state.reload(),
                          },
                        );
                      }}
                      className="cursor-pointer rounded-lg border bg-card p-3 shadow-xs transition-colors hover:border-primary/40"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-xs font-medium leading-snug">
                          {t.title}
                        </div>
                        <span
                          className={`shrink-0 text-[10px] font-medium ${prio?.className ?? ""}`}
                        >
                          {prio?.label}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
                        <Badge variant="outline" className="h-4 px-1.5 text-[9px]">
                          {TASK_SOURCE_APP_LABELS[t.sourceApp] ?? t.sourceApp}
                        </Badge>
                        {assignee && <span>{assignee}</span>}
                        {t.dueDate && (
                          <span
                            className={
                              overdue
                                ? "font-medium text-rose-600 dark:text-rose-400"
                                : ""
                            }
                          >
                            {formatShortDate(t.dueDate)}
                          </span>
                        )}
                      </div>

                      {canMove && (
                        <div
                          className="mt-2.5 flex flex-wrap gap-1 border-t pt-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {BOARD_COLUMNS.filter((next) => next !== col).map(
                            (next) => (
                              <button
                                key={next}
                                type="button"
                                onClick={() => void moveStatus(Number(t.id), next)}
                                className="rounded border px-1.5 py-0.5 text-[9px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                              >
                                → {TASK_STATUS_META[next].label}
                              </button>
                            ),
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
