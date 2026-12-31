import { useEffect, useState } from "react";
import {
  AlignLeft,
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  Circle,
  Clock,
  Flag,
  Layers,
  Link2,
  Loader2,
  MessageSquare,
  MoreHorizontal,
  Palette,
  Plus,
  Repeat,
  Send,
  Tag,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { useSync } from "xansync";
import {
  Auth,
  Confirm,
  extractRelationId,
  type AppDrawerComponentProps,
  type AppDrawerConfig,
} from "xanos";
import { getRegisteredApps } from "xanos/apps";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  Button,
  Calendar,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ScrollArea,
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
  TASK_COVER_COLORS,
  TASK_LABEL_COLOR_CLASSES,
  TASK_LABEL_PRESETS,
  TASK_PRIORITY_META,
  TASK_RECURRENCE_META,
  TASK_STATUS_META,
  TASK_TYPE_META,
  formatRelativeTime,
  formatShortDate,
  isTaskDueToday,
  isTaskOverdue,
  mergeTaskAppLabel,
  normalizeAssigneeIds,
  parseTaskLabels,
  type TaskLabelItem,
} from "./lib/tasksUtils";
import {
  fetchAssignableTaskMembers,
  fetchOrgTeamMembers,
  resolveUserTeamMemberId,
} from "./lib/teamMembers";
import { tasksPermission } from "./permission";
import type { TasksIntegrationConfig } from "./types";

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

function parseYmdDate(ymd?: string): Date | undefined {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return undefined;
  const d = new Date(`${ymd}T00:00:00`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function formatYmdDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function CoverColorGrid({
  value,
  onSelect,
}: {
  value: string;
  onSelect: (next: string) => void;
}) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {TASK_COVER_COLORS.map((c) => {
        const active = value === c.key;
        return (
          <button
            key={c.key}
            type="button"
            title={c.label}
            onClick={() => onSelect(active ? "" : c.key)}
            className={[
              "group relative flex h-10 cursor-pointer flex-col overflow-hidden rounded-lg border text-left transition-all hover:scale-[1.03]",
              active
                ? "border-foreground/50 ring-2 ring-foreground/40 ring-offset-2 ring-offset-popover"
                : "border-border/70 hover:border-foreground/30",
            ].join(" ")}
          >
            <span className={`h-2 w-full shrink-0 ${c.accent}`} />
            <span
              className={`flex flex-1 flex-col justify-center gap-1 px-1.5 ${c.swatch}`}
            >
              <span className="h-1 w-6 rounded-full bg-foreground/20" />
              <span className="h-1 w-4 rounded-full bg-foreground/12" />
            </span>
            {active && (
              <span className="absolute right-1 bottom-1 flex size-3.5 items-center justify-center rounded-full bg-foreground text-background shadow-2xs">
                <Check className="size-2.5" />
              </span>
            )}
          </button>
        );
      })}
    </div>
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
  defaultLabels?: TaskLabelItem[];
  defaultTab?: TaskDrawerTab;
  initialAssigneeIds?: number[];
  allowManage?: boolean;
  onChanged?: () => void;
};

interface DraftSubtask {
  id: number;
  title: string;
  isDone: boolean;
}

function TaskDrawerContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<TaskDrawerProps>) {
  const workspace = useUserBranchWorkspace();
  const authUser = Auth.data();
  const currentUserId = authUser?.id ?? 0;
  const orgId = workspace?.org.id ?? 0;
  const [createdTask, setCreatedTask] = useState<any | null>(null);
  const existing = createdTask ?? props?.task ?? props?.item ?? null;
  const taskId = Number(existing?.id ?? 0);
  const isEdit = taskId > 0;
  const canAssign = tasksPermission.has("assign") || Boolean(props?.allowManage);
  const canManage = tasksPermission.has("manage") || Boolean(props?.allowManage);
  const canComment = tasksPermission.has("comment") || canManage;
  const canDelete = tasksPermission.has("delete");

  const [activeTab, setActiveTab] = useState<TaskDrawerTab>(
    isEdit ? (props?.defaultTab ?? "details") : "details",
  );

  const [title, setTitle] = useState(String(existing?.title ?? ""));
  const [editingTitle, setEditingTitle] = useState(!isEdit);
  const [description, setDescription] = useState(
    String(existing?.description ?? ""),
  );
  const [editingDesc, setEditingDesc] = useState(!isEdit);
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
  const [duePopoverOpen, setDuePopoverOpen] = useState(false);
  const [assigneeIds, setAssigneeIds] = useState<number[]>(() =>
    normalizeAssigneeIds(props?.initialAssigneeIds),
  );
  const taskAppTargets =
    !isEdit && !props?.sourceApp && !props?.entityId
      ? getRegisteredApps()
          .filter((app) => Boolean(app.apps?.tasks))
          .map((app) => {
            const cfg = app.apps!.tasks!;
            return {
              sourceApp: app.id,
              entityType: String(cfg.entityType || app.id),
              label: String(cfg.label || app.name),
              defaultType: (cfg.defaultType as TaskType) || undefined,
              groups: Array.isArray(cfg.groups) ? cfg.groups : [],
              loadTargets: cfg.loadTargets,
            };
          })
      : [];
  const [sourceAppState, setSourceAppState] = useState<string>(
    String(existing?.sourceApp ?? props?.sourceApp ?? "tasks"),
  );
  const [entityTypeState, setEntityTypeState] = useState<string>(
    String(existing?.entityType ?? props?.entityType ?? ""),
  );
  const [entityIdState, setEntityIdState] = useState<number | null>(
    Number(existing?.entityId ?? props?.entityId ?? 0) || null,
  );
  const [entityTargetName, setEntityTargetName] = useState<string>("");
  const [targetSearch, setTargetSearch] = useState<string>("");
  const [debouncedTargetSearch, setDebouncedTargetSearch] = useState<string>("");
  const [targetPopoverOpen, setTargetPopoverOpen] = useState(false);
  const [groupKeyState, setGroupKeyState] = useState<string>(
    String(existing?.groupKey ?? props?.groupKey ?? ""),
  );

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedTargetSearch(targetSearch), 250);
    return () => clearTimeout(timer);
  }, [targetSearch]);

  const resolvedSourceApp = isEdit
    ? String(existing?.sourceApp ?? "tasks")
    : sourceAppState;
  const groupKey = isEdit
    ? String(existing?.groupKey ?? "")
    : groupKeyState;
  const activeTaskAppConfig = getRegisteredApps().find(
    (app) => app.id === resolvedSourceApp,
  )?.apps?.tasks as TasksIntegrationConfig | undefined;
  const activeTaskGroups = activeTaskAppConfig?.groups ?? [];
  const activeTargetLoader = activeTaskAppConfig?.loadTargets;

  const targetOptionsState = useSync(
    () =>
      !isEdit && !props?.entityId && activeTargetLoader && orgId
        ? activeTargetLoader({
            orgId,
            branchId: workspace?.branch.id,
            search: debouncedTargetSearch,
          })
        : Promise.resolve([]),
    [
      isEdit,
      props?.entityId,
      resolvedSourceApp,
      orgId,
      workspace?.branch.id,
      debouncedTargetSearch,
    ],
  );
  const targetOptions = targetOptionsState.data ?? [];

  const [labels, setLabels] = useState<TaskLabelItem[]>(() => {
    const base = mergeTaskAppLabel(
      parseTaskLabels(existing?.labels),
      isEdit ? null : resolvedSourceApp,
    );
    if (!isEdit && Array.isArray(props?.defaultLabels)) {
      for (const lbl of props.defaultLabels) {
        if (!base.some((x) => x.id === lbl.id)) {
          base.push(lbl);
        }
      }
    }
    return base;
  });

  const applyTaskGroupLabel = (
    nextGroupKey: string,
    groupsList: readonly { key: string; label: string; color?: string }[],
  ) => {
    const groupIdPrefix = "group:";
    setLabels((prev) => {
      const filtered = prev.filter(
        (l) =>
          !l.id.startsWith(groupIdPrefix) &&
          !l.id.startsWith("lifecycle:"),
      );
      const grp = groupsList.find((g) => g.key === nextGroupKey);
      if (!grp) return filtered;
      return [
        ...filtered,
        {
          id: `${groupIdPrefix}${grp.key}`,
          name: grp.label,
          color: (grp.color as any) || "sky",
        },
      ];
    });
  };

  const handleSelectTaskApp = (nextAppId: string) => {
    setSourceAppState(nextAppId);
    setEntityIdState(null);
    setEntityTargetName("");
    setGroupKeyState("");
    if (nextAppId === "tasks") {
      setEntityTypeState("");
      setLabels((prev) =>
        mergeTaskAppLabel(
          prev.filter(
            (l) => !l.id.startsWith("group:") && !l.id.startsWith("lifecycle:"),
          ),
          "tasks",
        ),
      );
      return;
    }
    const found = taskAppTargets.find((t) => t.sourceApp === nextAppId);
    if (found) {
      setEntityTypeState(found.entityType);
      if (found.defaultType) setType(found.defaultType);
      const firstGroup = found.groups[0];
      if (firstGroup) {
        setGroupKeyState(firstGroup.key);
        applyTaskGroupLabel(firstGroup.key, found.groups);
      }
      setLabels((prev) => mergeTaskAppLabel(prev, nextAppId));
    }
  };
  const [coverColor, setCoverColor] = useState<string>(
    String(existing?.coverColor ?? ""),
  );
  const [saving, setSaving] = useState(false);

  // Subtasks state (live in edit mode, staged drafts in create mode)
  const [newSubtask, setNewSubtask] = useState("");
  const [subtaskBusy, setSubtaskBusy] = useState(false);
  const [draftSubtasks, setDraftSubtasks] = useState<DraftSubtask[]>([]);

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

  const assigneesState = useSync(
    () => (isEdit ? Tasks.listTaskAssigneeDetails(taskId) : Promise.resolve([])),
    [isEdit, taskId],
  );

  useEffect(() => {
    if (!isEdit || !assigneesState.data) return;
    setAssigneeIds(assigneesState.data.map((d) => d.teamMemberId));
  }, [isEdit, assigneesState.data]);

  const subtasksState = useSync(
    () => (isEdit ? Tasks.listSubtasks(taskId) : Promise.resolve([])),
    [isEdit, taskId],
  );

  const commentsState = useSync(
    () => (isEdit ? Tasks.listComments(taskId) : Promise.resolve([])),
    [isEdit, taskId],
  );

  const myTeamState = useSync(
    () =>
      orgId && currentUserId > 0
        ? resolveUserTeamMemberId(orgId, currentUserId)
        : Promise.resolve(0),
    [orgId, currentUserId],
  );
  const myTeamMemberId = myTeamState.data ?? 0;

  if (!workspace) return null;

  const members = membersState.data ?? [];
  const teamNameMap = new Map<number, string>();
  const teamAvatarMap = new Map<number, string | null>();
  const teamUserIdMap = new Map<number, number | null>();
  const userNameMap = new Map<number, string>();
  const userAvatarMap = new Map<number, string | null>();
  for (const m of members) {
    teamNameMap.set(m.id, m.name);
    teamAvatarMap.set(m.id, m.avatar ?? null);
    teamUserIdMap.set(m.id, m.userId ?? null);
    if (m.userId) {
      userNameMap.set(m.userId, m.name);
      if (m.avatar) userAvatarMap.set(m.userId, m.avatar);
    }
  }
  for (const m of allTeamState.data ?? []) {
    teamNameMap.set(m.id, m.name);
    if (m.avatar) teamAvatarMap.set(m.id, m.avatar);
    teamUserIdMap.set(m.id, m.userId ?? null);
    if (m.userId) {
      userNameMap.set(m.userId, m.name);
      if (m.avatar) userAvatarMap.set(m.userId, m.avatar);
    }
  }
  const assignByMap = new Map<number, number>();
  for (const row of assigneesState.data ?? []) {
    if (row.assignById) assignByMap.set(row.teamMemberId, row.assignById);
  }
  const assignedMembers = assigneeIds
    .map((id) => {
      const assignById = assignByMap.get(id);
      const assignByName = assignById
        ? (userNameMap.get(assignById) ?? null)
        : null;
      return {
        id,
        name:
          teamNameMap.get(id) ??
          members.find((m) => m.id === id)?.name ??
          `Staff #${id}`,
        avatar: teamAvatarMap.get(id) ?? null,
        assignByName,
      };
    })
    .filter((m) => m.id > 0);
  const createdById = extractRelationId(existing?.createdBy);
  const creatorName = createdById > 0 ? userNameMap.get(createdById) : null;
  const creatorAvatar =
    createdById > 0 ? (userAvatarMap.get(createdById) ?? null) : null;

  const subtasks: any[] = isEdit
    ? ((subtasksState.data ?? []) as any[])
    : draftSubtasks;
  const doneSubtasks = subtasks.filter((s) => Boolean(s.isDone)).length;
  const subtaskPct =
    subtasks.length > 0 ? Math.round((doneSubtasks / subtasks.length) * 100) : 0;
  const comments = (commentsState.data ?? []) as any[];

  const canMoveOrComplete =
    !isEdit ||
    canManage ||
    (myTeamMemberId > 0 && assigneeIds.includes(myTeamMemberId));
  const isCompleted = status === "completed";
  const overdue = isTaskOverdue(dueDate, status);
  const dueToday = isTaskDueToday(dueDate, status);
  const activeCover = TASK_COVER_COLORS.find((c) => c.key === coverColor);

  const notifyParentChanged = () => {
    props?.onChanged?.();
  };

  const patchTask = async (
    patch: Record<string, any>,
    successMsg?: string,
  ) => {
    if (!isEdit) return;
    try {
      await TaskModel.update({ where: { id: taskId }, data: patch });
      if (successMsg) toast.add({ title: successMsg, type: "success" });
      notifyParentChanged();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to update task.",
        type: "error",
      });
    }
  };

  const handleStatusChange = async (next: TaskStatus) => {
    if (!canMoveOrComplete || next === status) return;
    if (!isEdit) {
      setStatus(next);
      return;
    }
    const prev = status;
    setStatus(next);
    try {
      const spawned = await Tasks.setStatus(taskId, next, {
        ...existing,
        status: prev,
        recurrence,
        dueDate,
        dueTime,
        assignees: assigneeIds,
        title,
        description,
      });
      if (next === "completed" && prev !== "completed" && createdById > 0) {
        Tasks.notifyCompleted({
          orgId: workspace.org.id,
          branchId: workspace.branch.id,
          orgOid: workspace.org.oid,
          branchBid: workspace.branch.bid,
          actorId: currentUserId,
          createdById,
          taskTitle: title,
        });
      }
      if (spawned) {
        toast.add({
          title: "Task completed. Next recurring task created.",
          type: "success",
        });
      }
      notifyParentChanged();
    } catch (err) {
      setStatus(prev);
      toast.add({
        title: err instanceof Error ? err.message : "Failed to change status.",
        type: "error",
      });
    }
  };

  const handleSaveTitle = async () => {
    if (!isEdit) return;
    setEditingTitle(false);
    const trimmed = title.trim();
    if (!trimmed) {
      setTitle(String(existing?.title ?? ""));
      return;
    }
    if (trimmed !== existing?.title) {
      await patchTask({ title: trimmed });
    }
  };

  const handleSaveDescription = async () => {
    if (!isEdit) return;
    setEditingDesc(false);
    const cleaned = description.trim() || null;
    if (cleaned !== (existing?.description ?? null)) {
      await patchTask({ description: cleaned });
    }
  };

  const handleToggleLabel = async (preset: TaskLabelItem) => {
    if (!canManage) return;
    const exists = labels.some((l) => l.id === preset.id);
    const next = exists
      ? labels.filter((l) => l.id !== preset.id)
      : [...labels, preset];
    setLabels(next);
    if (isEdit) {
      await patchTask({ labels: next });
    }
  };

  const handleToggleAssignee = async (memberId: number) => {
    if (!canAssign) return;
    const prev = assigneeIds;
    const exists = prev.includes(memberId);
    const next = exists
      ? prev.filter((id) => id !== memberId)
      : [...prev, memberId];
    setAssigneeIds(next);
    if (!isEdit) return;
    try {
      await Tasks.setAssignees(
        workspace.org.id,
        taskId,
        next,
        currentUserId > 0 ? currentUserId : null,
      );
      await assigneesState.reload();
      notifyParentChanged();
      const targetUserId = teamUserIdMap.get(memberId) ?? 0;
      if (!exists && targetUserId > 0) {
        Tasks.notifyAssigned({
          orgId: workspace.org.id,
          branchId: workspace.branch.id,
          orgOid: workspace.org.oid,
          branchBid: workspace.branch.bid,
          actorId: currentUserId,
          assigneeId: targetUserId,
          taskTitle: title,
        });
      }
    } catch (err) {
      setAssigneeIds(prev);
      toast.add({
        title:
          err instanceof Error ? err.message : "Failed to update assignees.",
        type: "error",
      });
    }
  };

  const handleClearAssignees = async () => {
    if (!canAssign || assigneeIds.length === 0) return;
    const prev = assigneeIds;
    setAssigneeIds([]);
    if (!isEdit) return;
    try {
      await Tasks.setAssignees(
        workspace.org.id,
        taskId,
        [],
        currentUserId > 0 ? currentUserId : null,
      );
      await assigneesState.reload();
      notifyParentChanged();
    } catch (err) {
      setAssigneeIds(prev);
      toast.add({
        title:
          err instanceof Error ? err.message : "Failed to clear assignees.",
        type: "error",
      });
    }
  };

  const handleDeleteTask = () => {
    if (!isEdit || !canDelete) return;
    void Confirm.danger({
      title: `Delete "${title}"?`,
      description:
        "This will permanently delete the task, checklist, and comments.",
      onConfirm: async () => {
        await Tasks.delete(taskId);
        toast.add({ title: "Task deleted.", type: "success" });
        success();
      },
    });
  };

  const handleCreateTask = async () => {
    if (!title.trim()) {
      setActiveTab("details");
      toast.add({ title: "Task title is required.", type: "error" });
      return;
    }
    setSaving(true);
    try {
      const created = await Tasks.create({
        organization: workspace.org.id,
        branch: workspace.branch.id,
        title: title.trim(),
        description: description.trim() || null,
        type,
        status,
        priority,
        recurrence,
        labels: mergeTaskAppLabel(labels, resolvedSourceApp),
        coverColor: coverColor || null,
        dueDate: dueDate || null,
        dueTime: dueTime.trim() || null,
        sourceApp: resolvedSourceApp,
        entityType: entityTypeState.trim() || null,
        entityId: entityIdState ?? null,
        groupKey: groupKey.trim() || null,
        ...(canAssign
          ? {
              assignees: assigneeIds,
              assignBy: currentUserId > 0 ? currentUserId : null,
            }
          : {}),
        ...(currentUserId > 0 ? { createdBy: currentUserId } : {}),
      });
      if (status === "completed" && (created as any)?.id) {
        await TaskModel.update({
          where: { id: Number((created as any).id) },
          data: { completedAt: new Date() },
        });
      }
      const newTaskId = Number((created as any)?.id ?? 0);
      if (newTaskId > 0 && draftSubtasks.length > 0) {
        for (let i = 0; i < draftSubtasks.length; i++) {
          const item = draftSubtasks[i]!;
          const sub = await Tasks.addSubtask(
            workspace.org.id,
            newTaskId,
            item.title,
            i,
          );
          if (item.isDone && (sub as any)?.id) {
            await Tasks.toggleSubtask(Number((sub as any).id), false);
          }
        }
      }
      if (canAssign && assigneeIds.length > 0) {
        for (const memberId of assigneeIds) {
          const targetUserId = teamUserIdMap.get(memberId) ?? 0;
          if (targetUserId > 0) {
            Tasks.notifyAssigned({
              orgId: workspace.org.id,
              branchId: workspace.branch.id,
              orgOid: workspace.org.oid,
              branchBid: workspace.branch.bid,
              actorId: currentUserId,
              assigneeId: targetUserId,
              taskTitle: title.trim(),
            });
          }
        }
      }
      setDraftSubtasks([]);
      const createdRow = Array.isArray(created) ? created[0] : created;
      setCreatedTask(createdRow);
      setEditingTitle(false);
      setEditingDesc(false);
      notifyParentChanged();
      toast.add({ title: "Task created.", type: "success" });
      success(createdRow);
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to create task.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAddSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = newSubtask.trim();
    if (!text) return;
    if (!isEdit) {
      setDraftSubtasks((prev) => [
        ...prev,
        { id: Date.now(), title: text, isDone: false },
      ]);
      setNewSubtask("");
      return;
    }
    setSubtaskBusy(true);
    try {
      await Tasks.addSubtask(workspace.org.id, taskId, text, subtasks.length);
      setNewSubtask("");
      await subtasksState.reload();
      notifyParentChanged();
    } catch (err) {
      toast.add({
        title:
          err instanceof Error ? err.message : "Failed to add checklist item.",
        type: "error",
      });
    } finally {
      setSubtaskBusy(false);
    }
  };

  const handleToggleSubtask = async (sub: any) => {
    if (!isEdit) {
      setDraftSubtasks((prev) =>
        prev.map((s) =>
          s.id === sub.id ? { ...s, isDone: !s.isDone } : s,
        ),
      );
      return;
    }
    try {
      await Tasks.toggleSubtask(Number(sub.id), Boolean(sub.isDone));
      await subtasksState.reload();
      notifyParentChanged();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to update item.",
        type: "error",
      });
    }
  };

  const handleDeleteSubtask = async (sub: any) => {
    if (!isEdit) {
      setDraftSubtasks((prev) => prev.filter((s) => s.id !== sub.id));
      return;
    }
    try {
      await Tasks.deleteSubtask(Number(sub.id));
      await subtasksState.reload();
      notifyParentChanged();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to delete item.",
        type: "error",
      });
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !isEdit || !canComment) return;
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
      notifyParentChanged();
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
      notifyParentChanged();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to delete comment.",
        type: "error",
      });
    }
  };

  const selectedDueObj = parseYmdDate(dueDate);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      {/* Unified Drawer Header with Card Cover Color Background */}
      <div
        className={[
          "flex shrink-0 items-start justify-between gap-3 px-5 py-4 transition-colors",
          activeCover ? activeCover.banner : "border-b",
        ].join(" ")}
      >
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base font-semibold leading-tight text-foreground">
            {title.trim() || (isEdit ? "Task Details" : "New Task")}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {isEdit
              ? "View or update task details, labels, checklists, and comments."
              : "Set task details, cover color, labels, and checklist inside the drawer."}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {canManage && (
            <Popover>
              <PopoverTrigger
                render={
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    title="Card color cover"
                    className="size-7 rounded-md text-muted-foreground hover:bg-background/60 hover:text-foreground"
                  />
                }
              >
                <Palette className="size-4" />
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72 p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-xs font-semibold">Card Cover</span>
                  <span className="text-[11px] text-muted-foreground">
                    {activeCover ? activeCover.label : "Default"}
                  </span>
                </div>
                <CoverColorGrid
                  value={coverColor}
                  onSelect={(next) => {
                    setCoverColor(next);
                    if (isEdit) {
                      void patchTask({ coverColor: next || null });
                    }
                  }}
                />
                {coverColor && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    className="mt-2.5 w-full text-xs text-muted-foreground hover:text-foreground"
                    onClick={() => {
                      setCoverColor("");
                      if (isEdit) {
                        void patchTask({ coverColor: null });
                      }
                    }}
                  >
                    <X className="mr-1 size-3" />
                    Remove cover
                  </Button>
                )}
              </PopoverContent>
            </Popover>
          )}

          {(canManage || (isEdit && canDelete)) && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    title="Task options"
                    className="size-7 rounded-md text-muted-foreground hover:bg-background/60 hover:text-foreground"
                  />
                }
              >
                <MoreHorizontal className="size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {canManage &&
                  TASK_TYPES.map((t) => (
                    <DropdownMenuItem
                      key={t}
                      onClick={() => {
                        setType(t);
                        if (isEdit) {
                          void patchTask({ type: t });
                        }
                      }}
                    >
                      <span className="text-xs">
                        {TASK_TYPE_META[t].label}
                      </span>
                      {type === t && (
                        <Check className="ml-auto size-3.5 text-primary" />
                      )}
                    </DropdownMenuItem>
                  ))}
                {isEdit && canDelete && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={handleDeleteTask}
                    >
                      <Trash2 className="mr-2 size-3.5" />
                      Delete Task
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label="Close"
            onClick={close}
            className="size-7 rounded-md text-muted-foreground hover:bg-background/60 hover:text-foreground"
          >
            <X className="size-4" />
          </Button>
        </div>
      </div>

      {/* Unified Tabs Bar */}
      <div className="border-b px-5 pt-2">
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as TaskDrawerTab)}
        >
          <TabsList variant="line">
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="checklist">
              Checklist
              {subtasks.length > 0 && (
                <Badge
                  variant="secondary"
                  className="ml-1.5 h-4 px-1.5 font-mono text-[10px]"
                >
                  {doneSubtasks}/{subtasks.length}
                </Badge>
              )}
            </TabsTrigger>
            {isEdit && (
              <TabsTrigger value="comments">
                Comments
                {comments.length > 0 && (
                  <Badge
                    variant="secondary"
                    className="ml-1.5 h-4 px-1.5 font-mono text-[10px]"
                  >
                    {comments.length}
                  </Badge>
                )}
              </TabsTrigger>
            )}
          </TabsList>
        </Tabs>
      </div>

      {activeTab === "checklist" ? (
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

              {isEdit && subtasksState.isLoading && !subtasksState.data ? (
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
                          disabled={!canMoveOrComplete}
                          onClick={() => void handleToggleSubtask(sub)}
                          className={`flex size-4 shrink-0 cursor-pointer items-center justify-center rounded border transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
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

          <div className="flex items-center justify-between border-t p-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setActiveTab("details")}
            >
              Back to Details
            </Button>
            {isEdit ? (
              <Button type="button" variant="outline" size="sm" onClick={close}>
                Close
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={close}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={saving || !title.trim()}
                  onClick={() => void handleCreateTask()}
                >
                  {saving && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                  Create Task
                </Button>
              </div>
            )}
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
                  const authorAvatar =
                    authorId > 0 ? (teamAvatarMap.get(authorId) ?? null) : null;
                  const canRemove =
                    canDelete || (currentUserId > 0 && authorId === currentUserId);

                  return (
                    <div key={c.id} className="flex items-start gap-2.5">
                      <Avatar className="mt-0.5 size-7 shrink-0">
                        {authorAvatar && (
                          <AvatarImage src={authorAvatar} alt={authorName} />
                        )}
                        <AvatarFallback
                          className={`text-[10px] font-semibold ${getAvatarTone(authorName)}`}
                        >
                          {getInitials(authorName)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1 rounded-xl border bg-muted/25 p-3">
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
                    </div>
                  );
                })
              )}
            </div>
          </ScrollArea>

          {canComment ? (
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
          ) : (
            <div className="flex items-center justify-between gap-2 border-t p-4">
              <span className="text-xs text-muted-foreground">
                You don&apos;t have permission to post comments.
              </span>
              <Button type="button" variant="outline" size="sm" onClick={close}>
                Close
              </Button>
            </div>
          )}
        </div>
      ) : (
        /* UNIFIED DETAILS VIEW (Both Create & Edit inside our main drawer!) */
        <div className="flex min-h-0 flex-1 flex-col">
          <ScrollArea className="min-h-0 flex-1">
            <div className="flex flex-col gap-5 p-5">
              {/* Complete toggle + Title */}
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  disabled={!canMoveOrComplete}
                  title={isCompleted ? "Reopen task" : "Mark completed"}
                  onClick={() =>
                    void handleStatusChange(isCompleted ? "todo" : "completed")
                  }
                  className="mt-1.5 shrink-0 cursor-pointer text-muted-foreground transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isCompleted ? (
                    <CheckCircle2 className="size-5 text-emerald-500" />
                  ) : (
                    <Circle className="size-5" />
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  {(!isEdit || (editingTitle && canManage)) ? (
                    <Input
                      autoFocus={!isEdit || editingTitle}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      onBlur={() => void handleSaveTitle()}
                      onKeyDown={(e) => {
                        if (!isEdit) return;
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void handleSaveTitle();
                        } else if (e.key === "Escape") {
                          setTitle(String(existing?.title ?? ""));
                          setEditingTitle(false);
                        }
                      }}
                      placeholder="Enter task title..."
                      className="h-9 text-base font-semibold"
                    />
                  ) : (
                    <h2
                      onClick={() => canManage && setEditingTitle(true)}
                      className={[
                        "text-base font-semibold leading-snug tracking-tight",
                        canManage
                          ? "cursor-text rounded px-1 -mx-1 hover:bg-muted/60"
                          : "",
                        isCompleted ? "text-muted-foreground line-through" : "",
                      ].join(" ")}
                    >
                      {title}
                    </h2>
                  )}
                </div>
              </div>

              {/* Action Chips Row (Status, Labels, Dates, Priority, Members, Repeat, Type) */}
              {(canManage || canMoveOrComplete) && (
                <div className="flex flex-wrap items-center gap-2 pl-8">
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      disabled={!canMoveOrComplete}
                      render={
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          className="h-7 gap-1.5 text-xs"
                        />
                      }
                    >
                      <span>{TASK_STATUS_META[status]?.label ?? status}</span>
                      <ChevronDown className="size-3.5 text-muted-foreground" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start">
                      {TASK_STATUSES.map((s) => (
                        <DropdownMenuItem
                          key={s}
                          onClick={() => void handleStatusChange(s)}
                        >
                          <span>{TASK_STATUS_META[s].label}</span>
                          {s === status && (
                            <Check className="ml-auto size-3.5 text-primary" />
                          )}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>

                  {canManage && (
                    <>
                      {/* Labels Popover */}
                      <Popover>
                        <PopoverTrigger
                          render={
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              className="h-7 gap-1.5 text-xs"
                            />
                          }
                        >
                          <Tag className="size-3.5" />
                          Labels
                        </PopoverTrigger>
                        <PopoverContent align="start" className="w-60 p-3">
                          <div className="mb-2 text-xs font-semibold">
                            Labels
                          </div>
                          <div className="flex flex-col gap-1.5">
                            {[
                              ...TASK_LABEL_PRESETS,
                              ...labels.filter(
                                (l) =>
                                  !TASK_LABEL_PRESETS.some((p) => p.id === l.id),
                              ),
                            ].map((preset) => {
                              const active = labels.some(
                                (l) => l.id === preset.id,
                              );
                              const cls =
                                TASK_LABEL_COLOR_CLASSES[preset.color];
                              return (
                                <button
                                  key={preset.id}
                                  type="button"
                                  onClick={() => void handleToggleLabel(preset)}
                                  className={`flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs font-medium transition-opacity hover:opacity-90 ${cls.pill}`}
                                >
                                  <span>{preset.name}</span>
                                  {active && <Check className="size-3.5" />}
                                </button>
                              );
                            })}
                          </div>
                        </PopoverContent>
                      </Popover>

                      {/* Dates Popover */}
                      <Popover
                        open={duePopoverOpen}
                        onOpenChange={setDuePopoverOpen}
                      >
                        <PopoverTrigger
                          render={
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              className="h-7 gap-1.5 text-xs"
                            />
                          }
                        >
                          <CalendarIcon className="size-3.5" />
                          Dates
                        </PopoverTrigger>
                        <PopoverContent align="start" className="w-auto p-0">
                          <Calendar
                            selected={selectedDueObj}
                            defaultMonth={selectedDueObj}
                            onSelect={(d) => {
                              const nextDate = d ? formatYmdDate(d) : "";
                              setDueDate(nextDate);
                              if (isEdit) {
                                void patchTask({ dueDate: nextDate || null });
                              }
                              setDuePopoverOpen(false);
                            }}
                          />
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t px-3 py-2">
                            <div className="flex items-center gap-1">
                              <Clock className="mr-1 size-3.5 text-muted-foreground" />
                              {(
                                ["09:00", "12:00", "15:00", "18:00"] as const
                              ).map((preset) => {
                                const presetLabels: Record<string, string> = {
                                  "09:00": "9 AM",
                                  "12:00": "12 PM",
                                  "15:00": "3 PM",
                                  "18:00": "6 PM",
                                };
                                const active = dueTime === preset;
                                return (
                                  <button
                                    key={preset}
                                    type="button"
                                    onClick={() => {
                                      const next = active ? "" : preset;
                                      setDueTime(next);
                                      if (isEdit) {
                                        void patchTask({
                                          dueTime: next || null,
                                        });
                                      }
                                    }}
                                    className={`rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
                                      active
                                        ? "bg-primary text-primary-foreground"
                                        : "bg-muted text-muted-foreground hover:text-foreground"
                                    }`}
                                  >
                                    {presetLabels[preset]}
                                  </button>
                                );
                              })}
                            </div>
                            {dueDate && (
                              <Button
                                type="button"
                                size="xs"
                                variant="ghost"
                                onClick={() => {
                                  setDueDate("");
                                  setDueTime("");
                                  if (isEdit) {
                                    void patchTask({
                                      dueDate: null,
                                      dueTime: null,
                                    });
                                  }
                                  setDuePopoverOpen(false);
                                }}
                              >
                                Clear
                              </Button>
                            )}
                          </div>
                        </PopoverContent>
                      </Popover>

                      {/* Priority Dropdown */}
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              className="h-7 gap-1.5 text-xs"
                            />
                          }
                        >
                          <Flag className="size-3.5" />
                          Priority
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start">
                          {TASK_PRIORITIES.map((p) => (
                            <DropdownMenuItem
                              key={p}
                              onClick={() => {
                                setPriority(p);
                                if (isEdit) {
                                  void patchTask({ priority: p });
                                }
                              }}
                            >
                              <span className={TASK_PRIORITY_META[p].className}>
                                {TASK_PRIORITY_META[p].label}
                              </span>
                              {priority === p && (
                                <Check className="ml-auto size-3.5 text-primary" />
                              )}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>

                      {/* Members Multi-Select Popover */}
                      {canAssign && (
                        <Popover>
                          <PopoverTrigger
                            render={
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                className="h-7 gap-1.5 text-xs"
                              />
                            }
                          >
                            <UserPlus className="size-3.5" />
                            Members
                            {assigneeIds.length > 0 && (
                              <span className="rounded bg-muted px-1 font-mono text-[10px]">
                                {assigneeIds.length}
                              </span>
                            )}
                          </PopoverTrigger>
                          <PopoverContent align="start" className="w-64 p-3">
                            <div className="mb-2 flex items-center justify-between">
                              <span className="text-xs font-semibold">
                                Assign Members
                              </span>
                              {assigneeIds.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => void handleClearAssignees()}
                                  className="text-[11px] text-muted-foreground hover:text-foreground"
                                >
                                  Clear
                                </button>
                              )}
                            </div>
                            <div className="flex max-h-56 flex-col gap-1 overflow-y-auto">
                              {members.length === 0 ? (
                                <div className="py-3 text-center text-xs text-muted-foreground">
                                  No team members found
                                </div>
                              ) : (
                                members.map((m) => {
                                  const checked = assigneeIds.includes(m.id);
                                  return (
                                    <button
                                      key={m.id}
                                      type="button"
                                      onClick={() =>
                                        void handleToggleAssignee(m.id)
                                      }
                                      className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors ${
                                        checked
                                          ? "bg-primary/10"
                                          : "hover:bg-muted/60"
                                      }`}
                                    >
                                      <Avatar className="size-6 shrink-0">
                                        {m.avatar && (
                                          <AvatarImage
                                            src={m.avatar}
                                            alt={m.name}
                                          />
                                        )}
                                        <AvatarFallback
                                          className={`text-[10px] font-semibold ${getAvatarTone(m.name)}`}
                                        >
                                          {getInitials(m.name)}
                                        </AvatarFallback>
                                      </Avatar>
                                      <div className="min-w-0 flex-1">
                                        <div className="truncate text-xs font-medium">
                                          {m.name}
                                        </div>
                                        {(m.designationTitle ||
                                          m.departmentName) && (
                                          <div className="truncate text-[10px] text-muted-foreground">
                                            {[
                                              m.designationTitle,
                                              m.departmentName,
                                            ]
                                              .filter(Boolean)
                                              .join(" / ")}
                                          </div>
                                        )}
                                      </div>
                                      <span
                                        className={`flex size-4 shrink-0 items-center justify-center rounded border ${
                                          checked
                                            ? "border-primary bg-primary text-primary-foreground"
                                            : "border-muted-foreground/40"
                                        }`}
                                      >
                                        {checked && (
                                          <Check className="size-3" />
                                        )}
                                      </span>
                                    </button>
                                  );
                                })
                              )}
                            </div>
                          </PopoverContent>
                        </Popover>
                      )}

                      {/* Repeat Dropdown */}
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              className="h-7 gap-1.5 text-xs"
                            />
                          }
                        >
                          <Repeat className="size-3.5" />
                          Repeat
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start">
                          {TASK_RECURRENCES.map((r) => (
                            <DropdownMenuItem
                              key={r}
                              onClick={() => {
                                setRecurrence(r);
                                if (isEdit) {
                                  void patchTask({ recurrence: r });
                                }
                              }}
                            >
                              <span>{TASK_RECURRENCE_META[r].label}</span>
                              {recurrence === r && (
                                <Check className="ml-auto size-3.5 text-primary" />
                              )}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>

                      {/* Type Dropdown */}
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              className="h-7 gap-1.5 text-xs"
                            />
                          }
                        >
                          <Layers className="size-3.5" />
                          {TASK_TYPE_META[type]?.label ?? "Type"}
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start">
                          {TASK_TYPES.map((t) => (
                            <DropdownMenuItem
                              key={t}
                              onClick={() => {
                                setType(t);
                                if (isEdit) {
                                  void patchTask({ type: t });
                                }
                              }}
                            >
                              <span>{TASK_TYPE_META[t].label}</span>
                              {type === t && (
                                <Check className="ml-auto size-3.5 text-primary" />
                              )}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>

                      {/* Dynamic App / Group / Target from AppConfig.apps.tasks */}
                      {!isEdit && taskAppTargets.length > 0 && (
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                className="h-7 gap-1.5 text-xs"
                              />
                            }
                          >
                            <Link2 className="size-3.5" />
                            {resolvedSourceApp === "tasks"
                              ? "Related To"
                              : (taskAppTargets.find(
                                  (t) => t.sourceApp === resolvedSourceApp,
                                )?.label ?? resolvedSourceApp)}
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start">
                            <DropdownMenuItem
                              onClick={() => handleSelectTaskApp("tasks")}
                            >
                              <span>None</span>
                              {resolvedSourceApp === "tasks" && (
                                <Check className="ml-auto size-3.5 text-primary" />
                              )}
                            </DropdownMenuItem>
                            {taskAppTargets.map((t) => (
                              <DropdownMenuItem
                                key={t.sourceApp}
                                onClick={() => handleSelectTaskApp(t.sourceApp)}
                              >
                                <span>{t.label}</span>
                                {resolvedSourceApp === t.sourceApp && (
                                  <Check className="ml-auto size-3.5 text-primary" />
                                )}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}

                      {!isEdit && activeTaskGroups.length > 0 && (
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                className="h-7 gap-1.5 text-xs"
                              />
                            }
                          >
                            <span>
                              {activeTaskGroups.find((g) => g.key === groupKey)
                                ?.label ?? "Group"}
                            </span>
                            <ChevronDown className="size-3 opacity-60" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start">
                            {activeTaskGroups.map((g) => (
                              <DropdownMenuItem
                                key={g.key}
                                onClick={() => {
                                  setGroupKeyState(g.key);
                                  applyTaskGroupLabel(g.key, activeTaskGroups);
                                }}
                              >
                                <span>{g.label}</span>
                                {groupKey === g.key && (
                                  <Check className="ml-auto size-3.5 text-primary" />
                                )}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}

                      {!isEdit && !props?.entityId && activeTargetLoader && (
                        <Popover
                          open={targetPopoverOpen}
                          onOpenChange={setTargetPopoverOpen}
                        >
                          <PopoverTrigger
                            render={
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                className="h-7 gap-1.5 text-xs"
                              />
                            }
                          >
                            <span>
                              {entityTargetName ||
                                `Select ${activeTaskAppConfig?.label || "Target"}`}
                            </span>
                            <ChevronDown className="size-3 opacity-60" />
                          </PopoverTrigger>
                          <PopoverContent align="start" className="w-64 p-2">
                            <Input
                              value={targetSearch}
                              onChange={(e) => setTargetSearch(e.target.value)}
                              placeholder={`Search ${(activeTaskAppConfig?.label || "target").toLowerCase()}...`}
                              className="mb-2 h-8 text-xs"
                            />
                            <div className="flex max-h-48 flex-col gap-0.5 overflow-y-auto">
                              {targetOptionsState.isLoading &&
                              targetOptions.length === 0 ? (
                                <div className="py-3 text-center text-xs text-muted-foreground">
                                  Searching...
                                </div>
                              ) : targetOptions.length === 0 ? (
                                <div className="py-3 text-center text-xs text-muted-foreground">
                                  No results found
                                </div>
                              ) : (
                                targetOptions.map((opt) => (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => {
                                      setEntityIdState(opt.id);
                                      setEntityTargetName(opt.name);
                                      setTargetPopoverOpen(false);
                                    }}
                                    className={`flex items-center justify-between rounded-md px-2 py-1.5 text-left text-xs ${
                                      entityIdState === opt.id
                                        ? "bg-primary/10 font-medium"
                                        : "hover:bg-muted/60"
                                    }`}
                                  >
                                    <span className="truncate">{opt.name}</span>
                                    {entityIdState === opt.id && (
                                      <Check className="size-3.5 shrink-0 text-primary" />
                                    )}
                                  </button>
                                ))
                              )}
                            </div>
                          </PopoverContent>
                        </Popover>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* Active Meta Summary (Members, Labels, Due Date, Priority, Type, Repeat) */}
              <div className="flex flex-wrap items-center gap-4 pl-8">
                {assignedMembers.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Members
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {assignedMembers.map((m) => (
                        <div
                          key={m.id}
                          title={
                            m.assignByName
                              ? `Assigned by ${m.assignByName}`
                              : undefined
                          }
                          className="group flex items-center gap-1.5 rounded-md border bg-muted/30 py-0.5 pl-1.5 pr-2"
                        >
                          <Avatar className="size-4.5">
                            {m.avatar && (
                              <AvatarImage src={m.avatar} alt={m.name} />
                            )}
                            <AvatarFallback
                              className={`text-[8px] font-semibold ${getAvatarTone(m.name)}`}
                            >
                              {getInitials(m.name)}
                            </AvatarFallback>
                          </Avatar>
                          <span className="text-xs font-medium">{m.name}</span>
                          {m.assignByName && (
                            <span className="text-[10px] text-muted-foreground">
                              by {m.assignByName}
                            </span>
                          )}
                          {canAssign && (
                            <button
                              type="button"
                              aria-label={`Remove ${m.name}`}
                              onClick={() => void handleToggleAssignee(m.id)}
                              className="ml-0.5 text-muted-foreground hover:text-foreground"
                            >
                              <X className="size-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {labels.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Labels
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {labels.map((lbl) => (
                        <span
                          key={lbl.id}
                          className={`inline-flex h-6 items-center rounded-md px-2 text-xs font-medium ${TASK_LABEL_COLOR_CLASSES[lbl.color]?.pill ?? ""}`}
                        >
                          {lbl.name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {dueDate && (
                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Due date
                    </span>
                    <div className="flex h-6 items-center gap-1.5 rounded-md border bg-muted/30 px-2 text-xs font-medium">
                      <CalendarIcon className="size-3.5 text-muted-foreground" />
                      <span>
                        {formatShortDate(dueDate)}
                        {dueTime ? ` · ${dueTime}` : ""}
                      </span>
                      {overdue && (
                        <span className="ml-1 rounded bg-rose-500/12 px-1.5 py-0.5 text-[10px] font-medium text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                          Overdue
                        </span>
                      )}
                      {dueToday && !overdue && (
                        <span className="ml-1 rounded bg-amber-500/12 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                          Due Today
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    Priority
                  </span>
                  <div className="flex h-6 items-center rounded-md border bg-muted/30 px-2 text-xs font-medium">
                    <span className={TASK_PRIORITY_META[priority].className}>
                      {TASK_PRIORITY_META[priority].label}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    Type
                  </span>
                  <div className="flex h-6 items-center rounded-md border bg-muted/30 px-2 text-xs font-medium">
                    <span>{TASK_TYPE_META[type]?.label ?? type}</span>
                  </div>
                </div>

                {recurrence !== "none" && (
                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Repeat
                    </span>
                    <div className="flex h-6 items-center gap-1 rounded-md border bg-muted/30 px-2 text-xs font-medium">
                      <Repeat className="size-3 text-muted-foreground" />
                      <span>{TASK_RECURRENCE_META[recurrence].label}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Description Section */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5 text-sm font-semibold">
                    <AlignLeft className="size-4 text-muted-foreground" />
                    <span>Description</span>
                  </div>
                  {isEdit && canManage && !editingDesc && (
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      className="text-xs"
                      onClick={() => setEditingDesc(true)}
                    >
                      Edit
                    </Button>
                  )}
                </div>

                <div className="pl-6.5">
                  {(!isEdit || (editingDesc && canManage)) ? (
                    <div className="flex flex-col gap-2">
                      <Textarea
                        autoFocus={isEdit && editingDesc}
                        rows={4}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Add a more detailed description..."
                        className="text-xs leading-relaxed"
                      />
                      {isEdit && (
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            size="xs"
                            onClick={() => void handleSaveDescription()}
                          >
                            Save
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            variant="ghost"
                            onClick={() => {
                              setDescription(
                                String(existing?.description ?? ""),
                              );
                              setEditingDesc(false);
                            }}
                          >
                            Cancel
                          </Button>
                        </div>
                      )}
                    </div>
                  ) : description ? (
                    <div
                      onClick={() => canManage && setEditingDesc(true)}
                      className={[
                        "whitespace-pre-wrap rounded-lg text-xs leading-relaxed text-foreground/90",
                        canManage
                          ? "cursor-pointer hover:bg-muted/40 p-2 -m-2"
                          : "",
                      ].join(" ")}
                    >
                      {description}
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!canManage}
                      onClick={() => setEditingDesc(true)}
                      className="w-full rounded-lg border border-dashed bg-muted/25 px-3 py-2.5 text-left text-xs text-muted-foreground transition-colors hover:bg-muted/45 disabled:cursor-default"
                    >
                      Add a more detailed description...
                    </button>
                  )}
                </div>
              </div>

              {/* Quick Activity Footer Meta */}
              {isEdit && existing?.createdAt && (
                <div className="flex items-center gap-2.5 border-t pt-4 text-[11px] text-muted-foreground">
                  <Avatar className="size-6 shrink-0">
                    {creatorAvatar && (
                      <AvatarImage
                        src={creatorAvatar}
                        alt={creatorName || "Creator"}
                      />
                    )}
                    <AvatarFallback className="bg-muted text-[9px] font-semibold">
                      {getInitials(creatorName || "SY")}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <span className="font-medium text-foreground">
                      {creatorName || "Team"}
                    </span>{" "}
                    created this task ·{" "}
                    <span>{formatRelativeTime(existing.createdAt)}</span>
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>

          <div className="flex items-center justify-between border-t p-4">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActiveTab("checklist")}
              >
                <CheckSquare className="mr-1.5 size-3.5" />
                Checklist
                {subtasks.length > 0 && (
                  <span className="ml-1.5 font-mono text-[11px] text-muted-foreground">
                    {doneSubtasks}/{subtasks.length}
                  </span>
                )}
              </Button>
              {isEdit && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveTab("comments")}
                >
                  <MessageSquare className="mr-1.5 size-3.5" />
                  Comments
                  {comments.length > 0 && (
                    <span className="ml-1.5 font-mono text-[11px] text-muted-foreground">
                      {comments.length}
                    </span>
                  )}
                </Button>
              )}
            </div>
            {isEdit ? (
              <Button type="button" variant="outline" size="sm" onClick={close}>
                Close
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={close}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={saving || !title.trim()}
                  onClick={() => void handleCreateTask()}
                >
                  {saving && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                  Create Task
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export const tasksDrawers: Record<string, AppDrawerConfig<any, any>> = {
  task: {
    title: "Task",
    description:
      "View or update task details, labels, checklists, and comments.",
    size: "lg",
    hideHeader: true,
    showCloseButton: false,
    permission: "manage",
    component: TaskDrawerContent,
  },
};
