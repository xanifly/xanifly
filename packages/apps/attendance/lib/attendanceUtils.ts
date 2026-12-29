import type { AttendanceStatus } from "../db";

export const ATTENDANCE_STATUSES: readonly AttendanceStatus[] = [
  "present",
  "late",
  "absent",
  "leave",
];

export const ATTENDANCE_STATUS_META: Record<
  AttendanceStatus,
  {
    label: string;
    shortLabel: string;
    activeClass: string;
    badgeClass: string;
  }
> = {
  present: {
    label: "Present",
    shortLabel: "P",
    activeClass:
      "border-emerald-500/70 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
    badgeClass:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  late: {
    label: "Late",
    shortLabel: "L",
    activeClass:
      "border-amber-500/70 bg-amber-500/15 text-amber-700 dark:text-amber-400",
    badgeClass:
      "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
  absent: {
    label: "Absent",
    shortLabel: "A",
    activeClass:
      "border-rose-500/70 bg-rose-500/15 text-rose-700 dark:text-rose-400",
    badgeClass:
      "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300",
  },
  leave: {
    label: "Leave",
    shortLabel: "LV",
    activeClass:
      "border-sky-500/70 bg-sky-500/15 text-sky-700 dark:text-sky-400",
    badgeClass:
      "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  },
};

export interface ShiftTimingInput {
  startTime?: string | null;
  endTime?: string | null;
  graceMinutes?: number | null;
}

export function getTodayYmd(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function getCurrentYm(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function getCurrentHm(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

export function shiftDateYmd(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00`);
  if (Number.isNaN(d.getTime())) return getTodayYmd();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function formatReadableDate(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00`);
  if (Number.isNaN(d.getTime())) return ymd;
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function getMonthDateRange(ym: string): { start: string; end: string } {
  const [yStr, mStr] = ym.split("-");
  const year = Number(yStr) || new Date().getFullYear();
  const month = Number(mStr) || new Date().getMonth() + 1;
  const lastDay = new Date(year, month, 0).getDate();
  const paddedMonth = String(month).padStart(2, "0");
  return {
    start: `${year}-${paddedMonth}-01`,
    end: `${year}-${paddedMonth}-${String(lastDay).padStart(2, "0")}`,
  };
}

export function parseHmToMinutes(hm?: string | null): number | null {
  if (!hm) return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(hm.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function formatMinutesToHours(minutes?: number | null): string {
  const total = Math.max(0, Math.round(Number(minutes ?? 0)));
  if (total === 0) return "—";
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/**
 * Computes worked duration, late minutes, and suggested status based on
 * check-in/out times and the assigned shift configuration.
 */
export function computeAttendanceMetrics({
  checkInTime,
  checkOutTime,
  shift,
}: {
  checkInTime?: string | null;
  checkOutTime?: string | null;
  shift?: ShiftTimingInput | null;
}): {
  workMinutes: number;
  lateMinutes: number;
  suggestedStatus: AttendanceStatus | null;
} {
  const inMin = parseHmToMinutes(checkInTime);
  const outMin = parseHmToMinutes(checkOutTime);

  let workMinutes = 0;
  if (inMin !== null && outMin !== null) {
    let diff = outMin - inMin;
    // Handle overnight shifts (e.g. 22:00 -> 06:00)
    if (diff < 0) diff += 24 * 60;
    workMinutes = diff;
  }

  let lateMinutes = 0;
  let suggestedStatus: AttendanceStatus | null = null;

  if (inMin !== null && shift?.startTime) {
    const startMin = parseHmToMinutes(shift.startTime);
    const grace = Math.max(0, Number(shift.graceMinutes ?? 0));
    if (startMin !== null) {
      const diff = inMin - startMin;
      if (diff > grace) {
        lateMinutes = diff;
        suggestedStatus = "late";
      } else {
        suggestedStatus = "present";
      }
    }
  } else if (inMin !== null) {
    suggestedStatus = "present";
  }

  return { workMinutes, lateMinutes, suggestedStatus };
}

export interface OfficeHourEntry {
  id?: number;
  dayOfWeek: number; // 0=Sun..6=Sat
  isClosed: boolean;
  openTime: string;
  closeTime: string;
  graceMinutes: number;
  autoCheckout: boolean;
}

/** Ordered Saturday → Friday for the 7-day weekly office hours UI. */
export const WEEK_DAYS_ORDERED: ReadonlyArray<{
  dayOfWeek: number;
  label: string;
  short: string;
}> = [
  { dayOfWeek: 6, label: "Saturday", short: "Sat" },
  { dayOfWeek: 0, label: "Sunday", short: "Sun" },
  { dayOfWeek: 1, label: "Monday", short: "Mon" },
  { dayOfWeek: 2, label: "Tuesday", short: "Tue" },
  { dayOfWeek: 3, label: "Wednesday", short: "Wed" },
  { dayOfWeek: 4, label: "Thursday", short: "Thu" },
  { dayOfWeek: 5, label: "Friday", short: "Fri" },
];

export function buildDefaultOfficeHours(): OfficeHourEntry[] {
  return WEEK_DAYS_ORDERED.map((d) => ({
    dayOfWeek: d.dayOfWeek,
    isClosed: d.dayOfWeek === 5, // Friday closed by default
    openTime: "09:00",
    closeTime: "19:00",
    graceMinutes: 15,
    autoCheckout: true,
  }));
}

export function getDayOfWeekFromYmd(ymd: string): number {
  const d = new Date(`${ymd}T00:00:00`);
  return Number.isNaN(d.getTime()) ? new Date().getDay() : d.getDay();
}

export function formatTime12h(hm?: string | null): string {
  const mins = parseHmToMinutes(hm);
  if (mins === null) return "—";
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function formatMinutesAsTime12h(totalMinutes: number): string {
  const normalized = ((totalMinutes % (24 * 60)) + 24 * 60) % (24 * 60);
  const h24 = Math.floor(normalized / 60);
  const m = normalized % 60;
  return formatTime12h(
    `${String(h24).padStart(2, "0")}:${String(m).padStart(2, "0")}`,
  );
}

/**
 * Determines whether Check-In and Check-Out buttons should be active for a
 * given date based on office hours/shift timing:
 * - Check-In opens 60 minutes before `openTime` and closes at `closeTime`.
 * - Check-Out is available only while `now < closeTime` on today.
 */
export function getAttendanceWindowState({
  targetDate,
  openTime,
  closeTime,
  isClosed,
}: {
  targetDate: string;
  openTime?: string | null;
  closeTime?: string | null;
  isClosed?: boolean;
}): {
  canCheckIn: boolean;
  canCheckOut: boolean;
  opensAtLabel: string | null;
  isAfterClose: boolean;
  isFutureDate: boolean;
  isPastDate: boolean;
} {
  const today = getTodayYmd();
  if (isClosed) {
    return {
      canCheckIn: false,
      canCheckOut: false,
      opensAtLabel: null,
      isAfterClose: false,
      isFutureDate: targetDate > today,
      isPastDate: targetDate < today,
    };
  }
  if (targetDate > today) {
    return {
      canCheckIn: false,
      canCheckOut: false,
      opensAtLabel: null,
      isAfterClose: false,
      isFutureDate: true,
      isPastDate: false,
    };
  }
  if (targetDate < today) {
    return {
      canCheckIn: false,
      canCheckOut: false,
      opensAtLabel: null,
      isAfterClose: true,
      isFutureDate: false,
      isPastDate: true,
    };
  }

  const openMin = parseHmToMinutes(openTime || "09:00") ?? 9 * 60;
  const closeMin = parseHmToMinutes(closeTime || "19:00") ?? 19 * 60;
  const nowMin = parseHmToMinutes(getCurrentHm()) ?? 0;
  const earliestCheckIn = openMin - 60; // 1 hour before opening

  const isBeforeWindow = nowMin < earliestCheckIn;
  const isAfterClose = nowMin >= closeMin;

  return {
    canCheckIn: !isBeforeWindow && !isAfterClose,
    canCheckOut: !isAfterClose,
    opensAtLabel: isBeforeWindow
      ? formatMinutesAsTime12h(earliestCheckIn)
      : null,
    isAfterClose,
    isFutureDate: false,
    isPastDate: false,
  };
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ST";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}
