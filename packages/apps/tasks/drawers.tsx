import { useState } from "react";
import { Calendar as CalendarIcon, Clock, Loader2, X } from "lucide-react";
import { useSync } from "xansync";
import {
  extractRelationId,
  type AppDrawerComponentProps,
  type AppDrawerConfig,
} from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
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
  Textarea,
  toast,
} from "xanos/ui";
import { fetchAssignableTaskMembers } from "./lib/teamMembers";
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  TASK_TYPES,
  TaskModel,
  type TaskPriority,
  type TaskStatus,
  type TaskType,
} from "./db";
import {
  TASK_PRIORITY_META,
  TASK_STATUS_META,
  TASK_TYPE_META,
} from "./lib/tasksUtils";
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
          </Button>
        }
      />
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
          </Button>
        }
      />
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

type TaskDrawerProps = {
  task?: any;
  item?: any;
  sourceApp?: string;
  entityType?: string;
  entityId?: number;
  groupKey?: string;
  defaultType?: TaskType;
};

function TaskDrawerContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<TaskDrawerProps>) {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const existing = props?.task ?? props?.item ?? null;
  const isEdit = Boolean(existing?.id);
  const canAssign = tasksPermission.has("assign");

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
  const [dueDate, setDueDate] = useState(String(existing?.dueDate ?? ""));
  const [dueTime, setDueTime] = useState(String(existing?.dueTime ?? ""));
  const [assigneeId, setAssigneeId] = useState(() => {
    const id = extractRelationId(existing?.assignee);
    return id > 0 ? String(id) : "";
  });
  const [groupKey, setGroupKey] = useState(
    String(existing?.groupKey ?? props?.groupKey ?? ""),
  );
  const resolvedSourceApp = String(
    existing?.sourceApp ?? props?.sourceApp ?? "tasks",
  );
  const [saving, setSaving] = useState(false);

  const membersState = useSync(
    () =>
      orgId && canAssign ? fetchAssignableTaskMembers(orgId) : Promise.resolve([]),
    [orgId, canAssign],
  );

  if (!workspace) return null;
  const members = membersState.data ?? [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.add({ title: "Task title is required.", type: "error" });
      return;
    }
    setSaving(true);
    try {
      const data = {
        organization: workspace.org.id,
        branch: workspace.branch.id,
        title: title.trim(),
        description: description.trim() || null,
        type,
        status,
        priority,
        dueDate: dueDate || null,
        dueTime: dueTime.trim() || null,
        completedAt: status === "completed" ? (existing?.completedAt ?? new Date()) : null,
        sourceApp: resolvedSourceApp,
        entityType: existing?.entityType ?? props?.entityType ?? null,
        entityId: existing?.entityId ?? props?.entityId ?? null,
        groupKey: groupKey.trim() || null,
        ...(canAssign
          ? { assignee: assigneeId ? Number(assigneeId) : null }
          : {}),
      };

      if (isEdit && existing?.id) {
        await TaskModel.update({ where: { id: existing.id }, data });
        toast.add({ title: "Task updated.", type: "success" });
      } else {
        await TaskModel.create({ data });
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

  return (
    <form
      onSubmit={handleSubmit}
      className="flex h-full min-h-0 flex-1 flex-col"
    >
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-4 p-5">
          <div className="space-y-1.5">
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
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select
                value={type}
                onValueChange={(v) => v && setType(v as TaskType)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>{TASK_TYPE_META[type]?.label ?? type}</SelectValue>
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
            <div className="space-y-1.5">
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
            <div className="space-y-1.5">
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

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Due Date</Label>
              <TaskDatePicker value={dueDate} onChange={setDueDate} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Due Time (optional)</Label>
              <TaskTimePicker value={dueTime} onChange={setDueTime} />
            </div>
          </div>

          {canAssign && (
            <div className="space-y-1.5">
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

          <div className="space-y-1.5">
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
  );
}

export const tasksDrawers: Record<string, AppDrawerConfig<any, any>> = {
  task: {
    title: "Task",
    description:
      "Create or update tasks, follow-ups, inquiries, and checklists.",
    size: "lg",
    permission: "manage",
    component: TaskDrawerContent,
  },
};
