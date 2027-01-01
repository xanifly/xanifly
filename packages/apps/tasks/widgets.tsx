import { Check, ListTodo } from "lucide-react";
import { useSync } from "xansync";
import { Auth, type AppWidgetConfig, type AppWidgetContext } from "xanos";
import { Badge, Skeleton, toast } from "xanos/ui";
import { TaskModel, type TaskPriority, type TaskStatus } from "./db";
import { Tasks } from "./lib/tasks";
import {
  TASK_PRIORITY_META,
  formatShortDate,
  isTaskClosed,
  isTaskOverdue,
  resolveTaskAssignees,
} from "./lib/tasksUtils";
import { resolveUserTeamMemberId } from "./lib/teamMembers";

function MyTasksWidget({ context }: { context: AppWidgetContext }) {
  const userId = Auth.data()?.id ?? 0;

  const state = useSync(async () => {
    if (!context.orgId) return [] as any[];
    const [rows, assigneeMap, myTeamMemberId] = await Promise.all([
      TaskModel.find({
        where: { organization: context.orgId },
        select: {
          id: true,
          title: true,
          status: true,
          priority: true,
          dueDate: true,
        },
        order: { dueDate: "asc", id: "desc" },
        limit: { take: 100 },
        cache: true,
      }).catch(() => []),
      Tasks.listAssigneeMap(context.orgId),
      userId > 0
        ? resolveUserTeamMemberId(context.orgId, userId)
        : Promise.resolve(0),
    ]);
    return ((rows ?? []) as any[]).filter((r) => {
      if (isTaskClosed(r.status as TaskStatus)) return false;
      if (userId <= 0) return true;
      return (
        myTeamMemberId > 0 &&
        resolveTaskAssignees(r, assigneeMap).includes(myTeamMemberId)
      );
    });
  }, [context.orgId, userId]);

  const isInitialLoading = state.isLoading && !state.data;
  const tasks = state.data ?? [];
  const overdueCount = tasks.filter((t) =>
    isTaskOverdue(t.dueDate, t.status as TaskStatus),
  ).length;

  const handleToggle = async (task: any) => {
    try {
      await Tasks.toggleDone(Number(task.id), task.status as TaskStatus, task);
      toast.add({ title: "Task completed.", type: "success" });
      await state.reload();
    } catch {
      toast.add({ title: "Failed to update task.", type: "error" });
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden rounded-xl border bg-card p-4">
      <div className="flex shrink-0 items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ListTodo className="size-4 text-sky-500" />
          <span className="text-sm font-semibold">My Tasks</span>
        </div>
        <div className="flex items-center gap-1.5">
          {overdueCount > 0 && (
            <Badge variant="destructive" className="h-5 font-mono text-[10px]">
              {overdueCount} overdue
            </Badge>
          )}
          <Badge variant="secondary" className="h-5 font-mono text-[10px]">
            {isInitialLoading ? "…" : tasks.length}
          </Badge>
        </div>
      </div>

      {isInitialLoading ? (
        <div className="flex flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-9 w-full rounded-lg" />
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed py-6 text-xs text-muted-foreground">
          All caught up! No open tasks assigned to you.
        </div>
      ) : (
        <div className="min-h-0 flex-1 divide-y overflow-y-auto pr-1">
          {tasks.slice(0, 8).map((t) => {
            const overdue = isTaskOverdue(t.dueDate, t.status as TaskStatus);
            const prio = TASK_PRIORITY_META[t.priority as TaskPriority];
            return (
              <div
                key={t.id}
                className="flex items-center gap-2.5 py-2 first:pt-0 last:pb-0"
              >
                <button
                  type="button"
                  onClick={() => void handleToggle(t)}
                  className="flex size-4 shrink-0 cursor-pointer items-center justify-center rounded border border-muted-foreground/40 transition-colors hover:border-primary"
                >
                  <Check className="size-3 opacity-0 hover:opacity-50" />
                </button>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium">{t.title}</div>
                  {t.dueDate && (
                    <div
                      className={`text-[10px] ${
                        overdue
                          ? "font-medium text-rose-600 dark:text-rose-400"
                          : "text-muted-foreground"
                      }`}
                    >
                      {formatShortDate(t.dueDate)}
                    </div>
                  )}
                </div>
                <span className={`shrink-0 text-[10px] font-medium ${prio?.className ?? ""}`}>
                  {prio?.label}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export const tasksWidgets: readonly AppWidgetConfig[] = [
  {
    id: "tasks:my_tasks",
    title: "My Tasks",
    description: "Quick view of open and overdue tasks assigned to you.",
    category: "list",
    size: "1/3",
    defaultEnabled: true,
    order: 45,
    permission: "tasks:view",
    component: MyTasksWidget,
  },
];
