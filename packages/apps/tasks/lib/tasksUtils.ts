import type {
  TaskPriority,
  TaskRecurrence,
  TaskStatus,
  TaskType,
} from "../db";

export const TASK_RECURRENCE_META: Record<TaskRecurrence, { label: string }> = {
  none: { label: "Does not repeat" },
  daily: { label: "Daily" },
  weekly: { label: "Weekly" },
  monthly: { label: "Monthly" },
};

export const TASK_TYPE_META: Record<TaskType, { label: string }> = {
  general: { label: "General" },
  follow_up: { label: "Follow Up" },
  inquiry: { label: "Inquiry" },
  checklist: { label: "Checklist" },
  reminder: { label: "Reminder" },
  call: { label: "Call" },
  meeting: { label: "Meeting" },
};

export const TASK_STATUS_META: Record<
  TaskStatus,
  { label: string; className: string; isClosed: boolean }
> = {
  todo: {
    label: "To Do",
    className:
      "border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300",
    isClosed: false,
  },
  in_progress: {
    label: "In Progress",
    className:
      "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400",
    isClosed: false,
  },
  waiting: {
    label: "Waiting",
    className:
      "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
    isClosed: false,
  },
  completed: {
    label: "Completed",
    className:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    isClosed: true,
  },
  cancelled: {
    label: "Cancelled",
    className: "border-muted-foreground/30 bg-muted text-muted-foreground",
    isClosed: true,
  },
};

export const TASK_PRIORITY_META: Record<
  TaskPriority,
  { label: string; className: string }
> = {
  low: {
    label: "Low",
    className: "text-muted-foreground",
  },
  medium: {
    label: "Medium",
    className: "text-sky-600 dark:text-sky-400",
  },
  high: {
    label: "High",
    className: "text-amber-600 dark:text-amber-400",
  },
  urgent: {
    label: "Urgent",
    className: "text-rose-600 dark:text-rose-400",
  },
};

export type TaskLabelColor =
  | "emerald"
  | "sky"
  | "amber"
  | "rose"
  | "violet"
  | "indigo";

export interface TaskLabelItem {
  id: string;
  name: string;
  color: TaskLabelColor;
}

export const TASK_LABEL_PRESETS: readonly TaskLabelItem[] = [
  { id: "urgent_fix", name: "Urgent", color: "rose" },
  { id: "follow_up", name: "Follow Up", color: "amber" },
  { id: "client", name: "Client", color: "sky" },
  { id: "feature", name: "Improvement", color: "violet" },
  { id: "ready", name: "Ready", color: "emerald" },
  { id: "ops", name: "Operations", color: "indigo" },
];

export const TASK_LABEL_COLOR_CLASSES: Record<
  TaskLabelColor,
  { pill: string; bar: string; swatch: string }
> = {
  emerald: {
    pill: "bg-emerald-500/12 text-emerald-700 ring-1 ring-inset ring-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/25",
    bar: "bg-emerald-500/60 dark:bg-emerald-400/50",
    swatch: "bg-emerald-500/75 dark:bg-emerald-400/65",
  },
  sky: {
    pill: "bg-sky-500/12 text-sky-700 ring-1 ring-inset ring-sky-500/20 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-400/25",
    bar: "bg-sky-500/60 dark:bg-sky-400/50",
    swatch: "bg-sky-500/75 dark:bg-sky-400/65",
  },
  amber: {
    pill: "bg-amber-500/12 text-amber-700 ring-1 ring-inset ring-amber-500/25 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/25",
    bar: "bg-amber-500/60 dark:bg-amber-400/50",
    swatch: "bg-amber-500/75 dark:bg-amber-400/65",
  },
  rose: {
    pill: "bg-rose-500/12 text-rose-700 ring-1 ring-inset ring-rose-500/20 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/25",
    bar: "bg-rose-500/60 dark:bg-rose-400/50",
    swatch: "bg-rose-500/75 dark:bg-rose-400/65",
  },
  violet: {
    pill: "bg-violet-500/12 text-violet-700 ring-1 ring-inset ring-violet-500/20 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-400/25",
    bar: "bg-violet-500/60 dark:bg-violet-400/50",
    swatch: "bg-violet-500/75 dark:bg-violet-400/65",
  },
  indigo: {
    pill: "bg-indigo-500/12 text-indigo-700 ring-1 ring-inset ring-indigo-500/20 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/25",
    bar: "bg-indigo-500/60 dark:bg-indigo-400/50",
    swatch: "bg-indigo-500/75 dark:bg-indigo-400/65",
  },
};

export type TaskCoverColorKey =
  | "sky"
  | "cyan"
  | "teal"
  | "emerald"
  | "lime"
  | "amber"
  | "orange"
  | "rose"
  | "pink"
  | "violet"
  | "indigo"
  | "slate";

export const TASK_COVER_COLORS: readonly {
  key: TaskCoverColorKey;
  label: string;
  banner: string;
  strip: string;
  swatch: string;
  accent: string;
}[] = [
  {
    key: "sky",
    label: "Sky",
    banner:
      "border-b border-sky-500/20 bg-sky-500/12 dark:border-sky-400/20 dark:bg-sky-500/15",
    strip: "bg-sky-500/60 dark:bg-sky-400/50",
    swatch: "bg-sky-500/12 dark:bg-sky-500/18",
    accent: "bg-sky-500/75 dark:bg-sky-400/70",
  },
  {
    key: "cyan",
    label: "Cyan",
    banner:
      "border-b border-cyan-500/20 bg-cyan-500/12 dark:border-cyan-400/20 dark:bg-cyan-500/15",
    strip: "bg-cyan-500/60 dark:bg-cyan-400/50",
    swatch: "bg-cyan-500/12 dark:bg-cyan-500/18",
    accent: "bg-cyan-500/75 dark:bg-cyan-400/70",
  },
  {
    key: "teal",
    label: "Teal",
    banner:
      "border-b border-teal-500/20 bg-teal-500/12 dark:border-teal-400/20 dark:bg-teal-500/15",
    strip: "bg-teal-500/60 dark:bg-teal-400/50",
    swatch: "bg-teal-500/12 dark:bg-teal-500/18",
    accent: "bg-teal-500/75 dark:bg-teal-400/70",
  },
  {
    key: "emerald",
    label: "Emerald",
    banner:
      "border-b border-emerald-500/20 bg-emerald-500/12 dark:border-emerald-400/20 dark:bg-emerald-500/15",
    strip: "bg-emerald-500/60 dark:bg-emerald-400/50",
    swatch: "bg-emerald-500/12 dark:bg-emerald-500/18",
    accent: "bg-emerald-500/75 dark:bg-emerald-400/70",
  },
  {
    key: "lime",
    label: "Lime",
    banner:
      "border-b border-lime-500/20 bg-lime-500/12 dark:border-lime-400/20 dark:bg-lime-500/15",
    strip: "bg-lime-500/60 dark:bg-lime-400/50",
    swatch: "bg-lime-500/12 dark:bg-lime-500/18",
    accent: "bg-lime-500/75 dark:bg-lime-400/70",
  },
  {
    key: "amber",
    label: "Amber",
    banner:
      "border-b border-amber-500/25 bg-amber-500/12 dark:border-amber-400/20 dark:bg-amber-500/15",
    strip: "bg-amber-500/60 dark:bg-amber-400/50",
    swatch: "bg-amber-500/12 dark:bg-amber-500/18",
    accent: "bg-amber-500/75 dark:bg-amber-400/70",
  },
  {
    key: "orange",
    label: "Orange",
    banner:
      "border-b border-orange-500/20 bg-orange-500/12 dark:border-orange-400/20 dark:bg-orange-500/15",
    strip: "bg-orange-500/60 dark:bg-orange-400/50",
    swatch: "bg-orange-500/12 dark:bg-orange-500/18",
    accent: "bg-orange-500/75 dark:bg-orange-400/70",
  },
  {
    key: "rose",
    label: "Rose",
    banner:
      "border-b border-rose-500/20 bg-rose-500/12 dark:border-rose-400/20 dark:bg-rose-500/15",
    strip: "bg-rose-500/60 dark:bg-rose-400/50",
    swatch: "bg-rose-500/12 dark:bg-rose-500/18",
    accent: "bg-rose-500/75 dark:bg-rose-400/70",
  },
  {
    key: "pink",
    label: "Pink",
    banner:
      "border-b border-pink-500/20 bg-pink-500/12 dark:border-pink-400/20 dark:bg-pink-500/15",
    strip: "bg-pink-500/60 dark:bg-pink-400/50",
    swatch: "bg-pink-500/12 dark:bg-pink-500/18",
    accent: "bg-pink-500/75 dark:bg-pink-400/70",
  },
  {
    key: "violet",
    label: "Violet",
    banner:
      "border-b border-violet-500/20 bg-violet-500/12 dark:border-violet-400/20 dark:bg-violet-500/15",
    strip: "bg-violet-500/60 dark:bg-violet-400/50",
    swatch: "bg-violet-500/12 dark:bg-violet-500/18",
    accent: "bg-violet-500/75 dark:bg-violet-400/70",
  },
  {
    key: "indigo",
    label: "Indigo",
    banner:
      "border-b border-indigo-500/20 bg-indigo-500/12 dark:border-indigo-400/20 dark:bg-indigo-500/15",
    strip: "bg-indigo-500/60 dark:bg-indigo-400/50",
    swatch: "bg-indigo-500/12 dark:bg-indigo-500/18",
    accent: "bg-indigo-500/75 dark:bg-indigo-400/70",
  },
  {
    key: "slate",
    label: "Slate",
    banner:
      "border-b border-slate-500/20 bg-slate-500/10 dark:border-slate-400/20 dark:bg-slate-400/12",
    strip: "bg-slate-400/70 dark:bg-slate-400/50",
    swatch: "bg-slate-500/10 dark:bg-slate-400/15",
    accent: "bg-slate-500/70 dark:bg-slate-400/65",
  },
];

export function parseTaskLabels(raw: unknown): TaskLabelItem[] {
  let list: unknown = raw;
  if (typeof raw === "string" && raw.trim()) {
    try {
      list = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  const validColors = new Set<string>([
    "emerald",
    "sky",
    "amber",
    "rose",
    "violet",
    "indigo",
  ]);
  const out: TaskLabelItem[] = [];
  for (const item of list) {
    if (typeof item === "string") {
      const preset = TASK_LABEL_PRESETS.find((p) => p.id === item);
      if (preset) out.push(preset);
    } else if (item && typeof item === "object") {
      const rec = item as Record<string, unknown>;
      const name = String(rec.name ?? "").trim();
      const color = String(rec.color ?? "sky");
      if (name) {
        out.push({
          id: String(rec.id ?? name.toLowerCase()),
          name,
          color: (validColors.has(color) ? color : "sky") as TaskLabelColor,
        });
      }
    }
  }
  return out;
}

const APP_LABEL_FALLBACK_COLORS: readonly TaskLabelColor[] = [
  "sky",
  "emerald",
  "amber",
  "violet",
  "indigo",
  "rose",
];

function formatAppLabelName(appId: string): string {
  return appId
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

/**
 * Builds a label object identifying an external source app generically.
 * Returns `null` for standalone `"tasks"` items.
 */
export function buildTaskAppLabel(
  sourceApp?: string | null,
): TaskLabelItem | null {
  const key = String(sourceApp ?? "").trim().toLowerCase();
  if (!key || key === "tasks") return null;

  let sum = 0;
  for (let i = 0; i < key.length; i++) sum += key.charCodeAt(i);
  const color =
    APP_LABEL_FALLBACK_COLORS[sum % APP_LABEL_FALLBACK_COLORS.length] ?? "sky";

  return {
    id: `app:${key}`,
    name: formatAppLabelName(key),
    color,
  };
}

/**
 * Ensures an external `sourceApp` is represented inside `labels` without duplicating it.
 */
export function mergeTaskAppLabel(
  labels: TaskLabelItem[],
  sourceApp?: string | null,
): TaskLabelItem[] {
  const appLabel = buildTaskAppLabel(sourceApp);
  if (!appLabel) return labels;
  if (
    labels.some(
      (l) =>
        l.id === appLabel.id ||
        l.name.toLowerCase() === appLabel.name.toLowerCase(),
    )
  ) {
    return labels;
  }
  return [appLabel, ...labels];
}

/**
 * Collects unique labels across tasks plus presets for filter dropdowns.
 */
export function collectUniqueTaskLabels(tasks: readonly any[]): TaskLabelItem[] {
  const map = new Map<string, TaskLabelItem>();
  for (const preset of TASK_LABEL_PRESETS) {
    map.set(preset.id, preset);
  }
  for (const t of tasks) {
    for (const lbl of parseTaskLabels(t?.labels)) {
      if (!map.has(lbl.id)) {
        map.set(lbl.id, lbl);
      }
    }
  }
  return Array.from(map.values());
}

function extractUserIdLike(val: unknown): number {
  if (typeof val === "number" && Number.isFinite(val) && val > 0) {
    return Math.trunc(val);
  }
  if (typeof val === "string" && /^\d+$/.test(val.trim())) {
    const n = Number(val.trim());
    return n > 0 ? n : 0;
  }
  if (val && typeof val === "object" && "id" in (val as Record<string, unknown>)) {
    return extractUserIdLike((val as Record<string, unknown>).id);
  }
  return 0;
}

/**
 * Deduplicates and normalizes positive user IDs for task assignees.
 */
export function normalizeAssigneeIds(ids?: readonly number[] | null): number[] {
  const seen = new Set<number>();
  const out: number[] = [];
  if (Array.isArray(ids)) {
    for (const item of ids) {
      const id = extractUserIdLike(item);
      if (id > 0 && !seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
  }
  return out;
}

/**
 * Resolves assigned user IDs for a task from the relational `task_assignees` map.
 */
export function resolveTaskAssignees(
  task: any,
  assigneeMap?: ReadonlyMap<number, number[]>,
): number[] {
  const taskId = Number(task?.id ?? 0);
  if (taskId <= 0 || !assigneeMap) return [];
  return normalizeAssigneeIds(assigneeMap.get(taskId));
}

export function getTodayYmd(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function diffDaysFromToday(ymd: string): number {
  const target = new Date(`${ymd}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 0;
  const today = new Date(`${getTodayYmd()}T00:00:00`);
  return Math.round(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );
}

export function isTaskClosed(status: TaskStatus): boolean {
  return Boolean(TASK_STATUS_META[status]?.isClosed);
}

export function isTaskOverdue(
  dueDate: string | null | undefined,
  status: TaskStatus,
): boolean {
  if (!dueDate || isTaskClosed(status)) return false;
  return diffDaysFromToday(dueDate) < 0;
}

export function isTaskDueToday(
  dueDate: string | null | undefined,
  status: TaskStatus,
): boolean {
  if (!dueDate || isTaskClosed(status)) return false;
  return dueDate === getTodayYmd();
}

export function getNextRecurringDate(
  ymd: string | null | undefined,
  recurrence: TaskRecurrence,
): string | null {
  if (!recurrence || recurrence === "none") return null;
  const baseStr = ymd && /^\d{4}-\d{2}-\d{2}$/.test(ymd) ? ymd : getTodayYmd();
  const d = new Date(`${baseStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  if (recurrence === "daily") d.setDate(d.getDate() + 1);
  else if (recurrence === "weekly") d.setDate(d.getDate() + 7);
  else if (recurrence === "monthly") d.setMonth(d.getMonth() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function formatShortDate(ymd?: string | null): string {
  if (!ymd) return "—";
  const d = new Date(`${ymd}T00:00:00`);
  if (Number.isNaN(d.getTime())) return ymd;
  return d.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatRelativeTime(input?: string | Date | null): string {
  if (!input) return "";
  const dt = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(dt.getTime())) return "";
  const diffSec = Math.floor((Date.now() - dt.getTime()) / 1000);
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return dt.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
