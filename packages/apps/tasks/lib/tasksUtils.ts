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

export const TASK_SOURCE_APP_LABELS: Record<string, string> = {
  tasks: "General",
  employees: "Employees",
  customers: "Customers",
  orders: "Orders",
  invoices: "Invoices",
  warranty: "Warranty",
  chat: "Chat",
};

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
