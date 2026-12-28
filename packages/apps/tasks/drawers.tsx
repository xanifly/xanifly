import { useState } from "react";
import {
  Calendar as CalendarIcon,
  Check,
  Clock,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { useSync } from "xansync";
import {
  Auth,
  extractRelationId,
  type AppDrawerComponentProps,
  type AppDrawerConfig,
} from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Calendar,
  Input,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Tabs,
  TabsList,
  TabsTrigger,
  Textarea,
  toast,
} from "xanos/ui";
import {
  TASK_PRIORITIES,
  TASK_RECURRENCES,
  TASK_STATUSES,
  TASK_TYPES,
  TaskModel,
  type TaskPriority,
  type TaskRecurrence,
  type TaskStatus,
  type TaskType,
} from "./db";
import { Tasks } from "./lib/tasks";
import {
  TASK_PRIORITY_META,
  TASK_RECURRENCE_META,
  TASK_STATUS_META,
  TASK_TYPE_META,
  formatRelativeTime,
} from "./lib/tasksUtils";
import {
  fetchAssignableTaskMembers,
  fetchOrgTeamMembers,
} from "./lib/teamMembers";
import { tasksPermission } from "./permission";

function parseYmdDate(ymd?: string): Date | undefined {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return undefined;
  const d = new Date(`${ymd}T00:00:00`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function formatYmdDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatDisplayDate(ymd?: string): string {
  const d = parseYmdDate(ymd);
  if (!d) return "";
  return d.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function TaskDatePicker({
  value,
  onChange,
  placeholder = "Select due date",
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = parseYmdDate(value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            className="h-9 w-full justify-between px-3 text-left text-sm font-normal shadow-xs"
          />
        }
      >
        <span className={selected ? "text-foreground" : "text-muted-foreground"}>
          {selected ? formatDisplayDate(value) : placeholder}
        </span>
        <span className="ml-auto flex shrink-0 items-center gap-1">
          {selected && (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear date"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
              }}
              onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
                onChange("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.stopPropagation();
                  e.preventDefault();
                  onChange("");
                }
              }}
              className="flex size-4 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-3.5" />
            </span>
          )}
          <CalendarIcon className="size-4 text-muted-foreground" />
        </span>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          selected={selected}
          defaultMonth={selected}
          onSelect={(d) => {
            onChange(d ? formatYmdDate(d) : "");
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

const HOURS_12 = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTES_5 = Array.from({ length: 12 }, (_, i) => i * 5);

function parseTime24(val?: string): { hour12: number; minute: number; period: "AM" | "PM" } {
  if (!val || !/^\d{2}:\d{2}$/.test(val)) {
    return { hour12: 9, minute: 0, period: "AM" };
  }
  const [hStr, mStr] = val.split(":");
  const h24 = Number(hStr);
  const minute = Number(mStr);
  const period: "AM" | "PM" = h24 >= 12 ? "PM" : "AM";
  const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { hour12, minute, period };
}

function formatTime24(hour12: number, minute: number, period: "AM" | "PM"): string {
  let h24 = hour12 % 12;
  if (period === "PM") h24 += 12;
  return `${String(h24).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function formatDisplayTime(val?: string): string {
  if (!val || !/^\d{2}:\d{2}$/.test(val)) return "";
  const { hour12, minute, period } = parseTime24(val);
  return `${String(hour12).padStart(2, "0")}:${String(minute).padStart(2, "0")} ${period}`;
}

function TaskTimePicker({
  value,
  onChange,
  placeholder = "Select time",
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const hasValue = Boolean(value && /^\d{2}:\d{2}$/.test(value));
  const parsed = parseTime24(value);

  const apply = (hour12: number, minute: number, period: "AM" | "PM") => {
    onChange(formatTime24(hour12, minute, period));
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            className="h-9 w-full justify-between px-3 text-left text-sm font-normal shadow-xs"
          />
        }
      >
        <span className={hasValue ? "font-mono text-foreground" : "text-muted-foreground"}>
          {hasValue ? formatDisplayTime(value) : placeholder}
        </span>
        <span className="ml-auto flex shrink-0 items-center gap-1">
          {hasValue && (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear time"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
              }}
              onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
                onChange("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.stopPropagation();
                  e.preventDefault();
                  onChange("");
                }
              }}
              className="flex size-4 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-3.5" />
            </span>
          )}
          <Clock className="size-4 text-muted-foreground" />
        </span>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-56 p-2">
        <div className="grid grid-cols-3 gap-1">
          <div className="flex max-h-48 flex-col gap-0.5 overflow-y-auto pr-0.5">
            {HOURS_12.map((h) => {
              const active = hasValue && parsed.hour12 === h;
              return (
                <button
                  key={h}
                  type="button"
                  onClick={() => apply(h, hasValue ? parsed.minute : 0, parsed.period)}
                  className={`rounded-md py-1.5 text-center font-mono text-xs transition-colors ${
                    active
                      ? "bg-primary font-semibold text-primary-foreground"
                      : "hover:bg-accent hover:text-accent-foreground"
                  }`}
                >
                  {String(h).padStart(2, "0")}
                </button>
              );
            })}
          </div>
          <div className="flex max-h-48 flex-col gap-0.5 overflow-y-auto border-x px-1">
            {MINUTES_5.map((m) => {
              const active = hasValue && parsed.minute === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => apply(parsed.hour12, m, parsed.period)}
                  className={`rounded-md py-1.5 text-center font-mono text-xs transition-colors ${
                    active
                      ? "bg-primary font-semibold text-primary-foreground"
                      : "hover:bg-accent hover:text-accent-foreground"
                  }`}
                >
                  {String(m).padStart(2, "0")}
                </button>
              );
            })}
          </div>
          <div className="flex flex-col gap-1 pl-0.5">
            {(["AM", "PM"] as const).map((p) => {
              const active = hasValue && parsed.period === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => apply(parsed.hour12, hasValue ? parsed.minute : 0, p)}
                  className={`rounded-md py-2 text-center text-xs font-medium transition-colors ${
                    active
                      ? "bg-primary font-semibold text-primary-foreground"
                      : "hover:bg-accent hover:text-accent-foreground"
                  }`}
                >
                  {p}
                </button>
              );
            })}
          </div>
        </div>
        <div className="mt-2 border-t pt-2">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="w-full text-[11px]"
            onClick={() => setOpen(false)}
          >
            Done
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

type TaskDrawerTab = "details" | "checklist" | "comments";

type TaskDrawerProps = {
  task?: any;
  item?: any;
  sourceApp?: string;
  entityType?: string;
  entityId?: number;
  groupKey?: string;
  defaultType?: TaskType;
  defaultTab?: TaskDrawerTab;
};

function TaskDrawerContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<TaskDrawerProps>) {
  const workspace = useUserBranchWorkspace();
  const authUser = Auth.data();
  const currentUserId = authUser?.id ?? 0;
  const orgId = workspace?.org.id ?? 0;
  const existing = props?.task ?? props?.item ?? null;
  const taskId = Number(existing?.id ?? 0);
  const isEdit = taskId > 0;
  const canAssign = tasksPermission.has("assign");
  const canManage = tasksPermission.has("manage");
  const canDelete = tasksPermission.has("delete");

  const [activeTab, setActiveTab] = useState<TaskDrawerTab>(
    isEdit ? (props?.defaultTab ?? "details") : "details",
  );

  const [title, setTitle] = useState(String(existing?.title ?? ""));
  const [description, setDescription] = useState(
    String(existing?.description ?? ""),
  );
  const [type, setType] = useState<TaskType>(
    (existing?.type as TaskType) || props?.defaultType || "general",
  );
  const [status, setStatus] = useState<TaskStatus>(
    (existing?.status as TaskStatus) || "todo",
  );
  const [priority, setPriority] = useState<TaskPriority>(
    (existing?.priority as TaskPriority) || "medium",
  );
  const [recurrence, setRecurrence] = useState<TaskRecurrence>(
    (existing?.recurrence as TaskRecurrence) || "none",
  );
  const [dueDate, setDueDate] = useState(String(existing?.dueDate ?? ""));
  const [dueTime, setDueTime] = useState(String(existing?.dueTime ?? ""));
  const prevAssigneeId = extractRelationId(existing?.assignee);
  const [assigneeId, setAssigneeId] = useState(
    prevAssigneeId > 0 ? String(prevAssigneeId) : "",
  );
  const [groupKey, setGroupKey] = useState(
    String(existing?.groupKey ?? props?.groupKey ?? ""),
  );
  const resolvedSourceApp = String(
    existing?.sourceApp ?? props?.sourceApp ?? "tasks",
  );
  const [saving, setSaving] = useState(false);

  // Subtasks state
  const [newSubtask, setNewSubtask] = useState("");
  const [subtaskBusy, setSubtaskBusy] = useState(false);

  // Comments state
  const [newComment, setNewComment] = useState("");
  const [commentBusy, setCommentBusy] = useState(false);

  const membersState = useSync(
    () =>
      orgId && canAssign ? fetchAssignableTaskMembers(orgId) : Promise.resolve([]),
    [orgId, canAssign],
  );

  const allTeamState = useSync(
    () => (orgId && isEdit ? fetchOrgTeamMembers(orgId) : Promise.resolve([])),
    [orgId, isEdit],
  );

  const subtasksState = useSync(
    () => (isEdit ? Tasks.listSubtasks(taskId) : Promise.resolve([])),
    [isEdit, taskId],
  );

  const commentsState = useSync(
    () => (isEdit ? Tasks.listComments(taskId) : Promise.resolve([])),
    [isEdit, taskId],
  );

  if (!workspace) return null;

  const members = membersState.data ?? [];
  const teamNameMap = new Map<number, string>();
  for (const m of allTeamState.data ?? []) {
    teamNameMap.set(m.id, m.name);
  }
  const subtasks = (subtasksState.data ?? []) as any[];
  const doneSubtasks = subtasks.filter((s) => Boolean(s.isDone)).length;
  const subtaskPct =
    subtasks.length > 0 ? Math.round((doneSubtasks / subtasks.length) * 100) : 0;
  const comments = (commentsState.data ?? []) as any[];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setActiveTab("details");
      toast.add({ title: "Task title is required.", type: "error" });
      return;
    }
    setSaving(true);
    try {
      const nextAssigneeId = assigneeId ? Number(assigneeId) : null;
      const data = {
        organization: workspace.org.id,
        branch: workspace.branch.id,
        title: title.trim(),
        description: description.trim() || null,
        type,
        status,
        priority,
        recurrence,
        dueDate: dueDate || null,
        dueTime: dueTime.trim() || null,
        completedAt:
          status === "completed"
            ? (existing?.completedAt ?? new Date())
            : null,
        sourceApp: resolvedSourceApp,
        entityType: existing?.entityType ?? props?.entityType ?? null,
        entityId: existing?.entityId ?? props?.entityId ?? null,
        groupKey: groupKey.trim() || null,
        ...(canAssign ? { assignee: nextAssigneeId } : {}),
        ...(!isEdit && currentUserId > 0 ? { createdBy: currentUserId } : {}),
      };

      if (isEdit && existing?.id) {
        const wasCompleted = existing.status === "completed";
        await TaskModel.update({ where: { id: taskId }, data });

        if (canAssign && nextAssigneeId && nextAssigneeId !== prevAssigneeId) {
          Tasks.notifyAssigned({
            orgId: workspace.org.id,
            branchId: workspace.branch.id,
            orgOid: workspace.org.oid,
            branchBid: workspace.branch.bid,
            actorId: currentUserId,
            assigneeId: nextAssigneeId,
            taskTitle: title.trim(),
          });
        }

        if (status === "completed" && !wasCompleted) {
          const createdById = extractRelationId(existing.createdBy);
          if (createdById > 0) {
            Tasks.notifyCompleted({
              orgId: workspace.org.id,
              branchId: workspace.branch.id,
              orgOid: workspace.org.oid,
              branchBid: workspace.branch.bid,
              actorId: currentUserId,
              createdById,
              taskTitle: title.trim(),
            });
          }
          if (recurrence !== "none") {
            const spawned = await Tasks.spawnNextRecurrence({
              ...existing,
              ...data,
            });
            if (spawned) {
              toast.add({
                title: "Task completed. Next recurring task created.",
                type: "success",
              });
              success();
              return;
            }
          }
        }

        toast.add({ title: "Task updated.", type: "success" });
      } else {
        await TaskModel.create({ data });
        if (canAssign && nextAssigneeId) {
          Tasks.notifyAssigned({
            orgId: workspace.org.id,
            branchId: workspace.branch.id,
            orgOid: workspace.org.oid,
            branchBid: workspace.branch.bid,
            actorId: currentUserId,
            assigneeId: nextAssigneeId,
            taskTitle: title.trim(),
          });
        }
        toast.add({ title: "Task created.", type: "success" });
      }
      success();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to save task.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAddSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubtask.trim() || !isEdit) return;
    setSubtaskBusy(true);
    try {
      await Tasks.addSubtask(
        workspace.org.id,
        taskId,
        newSubtask.trim(),
        subtasks.length,
      );
      setNewSubtask("");
      await subtasksState.reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to add checklist item.",
        type: "error",
      });
    } finally {
      setSubtaskBusy(false);
    }
  };

  const handleToggleSubtask = async (sub: any) => {
    try {
      await Tasks.toggleSubtask(Number(sub.id), Boolean(sub.isDone));
      await subtasksState.reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to update item.",
        type: "error",
      });
    }
  };

  const handleDeleteSubtask = async (sub: any) => {
    try {
      await Tasks.deleteSubtask(Number(sub.id));
      await subtasksState.reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to delete item.",
        type: "error",
      });
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !isEdit) return;
    setCommentBusy(true);
    try {
      await Tasks.addComment({
        organization: workspace.org.id,
        task: taskId,
        author: currentUserId > 0 ? currentUserId : null,
        body: newComment.trim(),
      });
      setNewComment("");
      await commentsState.reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to post comment.",
        type: "error",
      });
    } finally {
      setCommentBusy(false);
    }
  };

  const handleDeleteComment = async (comment: any) => {
    try {
      await Tasks.deleteComment(Number(comment.id));
      await commentsState.reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to delete comment.",
        type: "error",
      });
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      {isEdit && (
        <div className="border-b px-5 pt-2.5">
          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as TaskDrawerTab)}
          >
            <TabsList variant="line">
              <TabsTrigger value="details">Details</TabsTrigger>
              <TabsTrigger value="checklist">
                Checklist
                {subtasks.length > 0 && (
                  <Badge variant="secondary" className="ml-1.5 h-4 px-1.5 font-mono text-[10px]">
                    {doneSubtasks}/{subtasks.length}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="comments">
                Comments
                {comments.length > 0 && (
                  <Badge variant="secondary" className="ml-1.5 h-4 px-1.5 font-mono text-[10px]">
                    {comments.length}
                  </Badge>
                )}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      )}

      {activeTab === "checklist" && isEdit ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <ScrollArea className="min-h-0 flex-1">
            <div className="flex flex-col gap-4 p-5">
              {subtasks.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-muted-foreground">
                      Progress
                    </span>
                    <span className="font-mono font-semibold">
                      {doneSubtasks}/{subtasks.length} ({subtaskPct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-200"
                      style={{ width: `${subtaskPct}%` }}
                    />
                  </div>
                </div>
              )}

              {subtasksState.isLoading && !subtasksState.data ? (
                <div className="flex flex-col gap-2">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className="h-9 w-full rounded-lg" />
                  ))}
                </div>
              ) : subtasks.length === 0 ? (
                <div className="rounded-xl border border-dashed bg-muted/20 p-6 text-center text-xs text-muted-foreground">
                  No checklist items yet. Break this task into smaller steps below.
                </div>
              ) : (
                <div className="divide-y rounded-xl border bg-card">
                  {subtasks.map((sub) => {
                    const done = Boolean(sub.isDone);
                    return (
                      <div
                        key={sub.id}
                        className="flex items-center gap-2.5 px-3 py-2.5"
                      >
                        <button
                          type="button"
                          disabled={!canManage}
                          onClick={() => void handleToggleSubtask(sub)}
                          className={`flex size-4 shrink-0 cursor-pointer items-center justify-center rounded border transition-colors ${
                            done
                              ? "border-emerald-500 bg-emerald-500 text-white"
                              : "border-muted-foreground/40 hover:border-primary"
                          }`}
                        >
                          {done && <Check className="size-3" />}
                        </button>
                        <span
                          className={`min-w-0 flex-1 text-xs ${
                            done
                              ? "text-muted-foreground line-through"
                              : "font-medium"
                          }`}
                        >
                          {sub.title}
                        </span>
                        {(canManage || canDelete) && (
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() => void handleDeleteSubtask(sub)}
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
                <form
                  onSubmit={(e) => void handleAddSubtask(e)}
                  className="flex items-center gap-2"
                >
                  <Input
                    value={newSubtask}
                    onChange={(e) => setNewSubtask(e.target.value)}
                    placeholder="Add a checklist item and press Enter..."
                    className="h-9 flex-1 text-xs"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    className="h-9"
                    disabled={subtaskBusy || !newSubtask.trim()}
                  >
                    {subtaskBusy ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Plus className="mr-1 size-3.5" />
                    )}
                    Add
                  </Button>
                </form>
              )}
            </div>
          </ScrollArea>

          <div className="flex justify-end border-t p-4">
            <Button type="button" variant="outline" onClick={close}>
              Close
            </Button>
          </div>
        </div>
      ) : activeTab === "comments" && isEdit ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <ScrollArea className="min-h-0 flex-1">
            <div className="flex flex-col gap-3 p-5">
              {commentsState.isLoading && !commentsState.data ? (
                <div className="flex flex-col gap-2.5">
                  {[0, 1].map((i) => (
                    <Skeleton key={i} className="h-16 w-full rounded-xl" />
                  ))}
                </div>
              ) : comments.length === 0 ? (
                <div className="flex flex-col items-center gap-1.5 rounded-xl border border-dashed bg-muted/20 p-6 text-center text-xs text-muted-foreground">
                  <MessageSquare className="size-5 opacity-60" />
                  <span>No comments yet. Add follow-up updates or notes below.</span>
                </div>
              ) : (
                comments.map((c) => {
                  const authorId = extractRelationId(c.author);
                  const authorName =
                    (authorId > 0 ? teamNameMap.get(authorId) : null) ??
                    (authorId === currentUserId
                      ? (authUser?.name ?? "You")
                      : "Team Member");
                  const canRemove =
                    canDelete || (currentUserId > 0 && authorId === currentUserId);

                  return (
                    <div
                      key={c.id}
                      className="rounded-xl border bg-muted/25 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold">{authorName}</span>
                          <span className="text-[11px] text-muted-foreground">
                            {formatRelativeTime(c.createdAt)}
                          </span>
                        </div>
                        {canRemove && (
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() => void handleDeleteComment(c)}
                          >
                            <Trash2 className="size-3" />
                          </Button>
                        )}
                      </div>
                      <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-foreground">
                        {c.body}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </ScrollArea>

          <form
            onSubmit={(e) => void handleAddComment(e)}
            className="flex flex-col gap-2 border-t p-4"
          >
            <Textarea
              rows={2}
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Write a comment or follow-up update..."
              className="text-xs"
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={close}>
                Close
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={commentBusy || !newComment.trim()}
              >
                {commentBusy ? (
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                ) : (
                  <Send className="mr-1.5 size-3.5" />
                )}
                Post
              </Button>
            </div>
          </form>
        </div>
      ) : (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex min-h-0 flex-1 flex-col"
        >
          <ScrollArea className="min-h-0 flex-1">
            <div className="flex flex-col gap-4 p-5">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="task-title">Title *</Label>
                <Input
                  id="task-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Follow up with customer about quotation"
                  required
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="flex flex-col gap-1.5">
                  <Label>Type</Label>
                  <Select
                    value={type}
                    onValueChange={(v) => v && setType(v as TaskType)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {TASK_TYPE_META[type]?.label ?? type}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {TASK_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {TASK_TYPE_META[t].label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Priority</Label>
                  <Select
                    value={priority}
                    onValueChange={(v) => v && setPriority(v as TaskPriority)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {TASK_PRIORITY_META[priority]?.label ?? priority}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {TASK_PRIORITIES.map((p) => (
                        <SelectItem key={p} value={p}>
                          {TASK_PRIORITY_META[p].label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Status</Label>
                  <Select
                    value={status}
                    onValueChange={(v) => v && setStatus(v as TaskStatus)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {TASK_STATUS_META[status]?.label ?? status}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {TASK_STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {TASK_STATUS_META[s].label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="flex flex-col gap-1.5">
                  <Label>Due Date</Label>
                  <TaskDatePicker value={dueDate} onChange={setDueDate} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Due Time</Label>
                  <TaskTimePicker value={dueTime} onChange={setDueTime} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Repeat</Label>
                  <Select
                    value={recurrence}
                    onValueChange={(v) => v && setRecurrence(v as TaskRecurrence)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {TASK_RECURRENCE_META[recurrence]?.label ?? recurrence}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {TASK_RECURRENCES.map((r) => (
                        <SelectItem key={r} value={r}>
                          {TASK_RECURRENCE_META[r].label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {canAssign && (
                <div className="flex flex-col gap-1.5">
                  <Label>Assignee</Label>
                  <Select
                    value={assigneeId || null}
                    onValueChange={(v) => setAssigneeId(v ? String(v) : "")}
                  >
                    <SelectTrigger
                      className="w-full"
                      onClear={assigneeId ? () => setAssigneeId("") : undefined}
                      clearLabel="Clear assignee"
                    >
                      <SelectValue placeholder="Select team member">
                        {assigneeId
                          ? (members.find((m) => String(m.id) === assigneeId)?.name ??
                            "Select team member")
                          : "Select team member"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {members.map((m) => (
                        <SelectItem key={m.id} value={String(m.id)}>
                          <span>{m.name}</span>
                          {(m.designationTitle || m.departmentName) && (
                            <span className="ml-1.5 text-[11px] text-muted-foreground">
                              · {[m.designationTitle, m.departmentName].filter(Boolean).join(" / ")}
                            </span>
                          )}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="task-group">Group / Tag (optional)</Label>
                <Input
                  id="task-group"
                  value={groupKey}
                  onChange={(e) => setGroupKey(e.target.value)}
                  placeholder="e.g. onboarding, follow_up"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="task-desc">Description</Label>
                <Textarea
                  id="task-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Add details or notes..."
                />
              </div>
            </div>
          </ScrollArea>

          <div className="flex justify-end gap-2 border-t p-4">
            <Button type="button" variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
              {isEdit ? "Save Changes" : "Create Task"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

export const tasksDrawers: Record<string, AppDrawerConfig<any, any>> = {
  task: {
    title: "Task",
    description:
      "Create or update tasks, checklists, follow-ups, and comments.",
    size: "lg",
    permission: "manage",
    component: TaskDrawerContent,
  },
};
