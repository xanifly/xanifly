import { extractRelationId } from "xanos";
import { OrganizationOfficeHourModel } from "xanos/db";
import { AttendanceModel } from "../db";
import {
  WEEK_DAYS_ORDERED,
  buildDefaultOfficeHours,
  computeAttendanceMetrics,
  getCurrentHm,
  getDayOfWeekFromYmd,
  getTodayYmd,
  parseHmToMinutes,
  type OfficeHourEntry,
  type ShiftTimingInput,
} from "./attendanceUtils";

export async function loadOfficeHours(orgId: number): Promise<OfficeHourEntry[]> {
  const defaults = buildDefaultOfficeHours();
  if (!orgId) return defaults;

  const rows = (await OrganizationOfficeHourModel.find({
    where: { organization: orgId },
    limit: { take: 20 },
  }).catch(() => [])) as any[];

  const byDay = new Map<number, any>();
  for (const r of rows ?? []) {
    byDay.set(Number(r.dayOfWeek), r);
  }

  return WEEK_DAYS_ORDERED.map((d) => {
    const existing = byDay.get(d.dayOfWeek);
    if (!existing) {
      return defaults.find((x) => x.dayOfWeek === d.dayOfWeek)!;
    }
    return {
      id: Number(existing.id),
      dayOfWeek: d.dayOfWeek,
      isClosed: Boolean(existing.isClosed),
      openTime: String(existing.openTime || "09:00"),
      closeTime: String(existing.closeTime || "19:00"),
      graceMinutes: Number(existing.graceMinutes ?? 15),
      autoCheckout: existing.autoCheckout !== false,
    };
  });
}

export async function saveOfficeHours(
  orgId: number,
  entries: readonly OfficeHourEntry[],
): Promise<OfficeHourEntry[]> {
  if (!orgId) return [...entries];

  const existingRows = (await OrganizationOfficeHourModel.find({
    where: { organization: orgId },
    limit: { take: 20 },
  }).catch(() => [])) as any[];
  const byDay = new Map<number, number>();
  for (const r of existingRows ?? []) {
    byDay.set(Number(r.dayOfWeek), Number(r.id));
  }

  for (const entry of entries) {
    const payload = {
      organization: orgId,
      dayOfWeek: entry.dayOfWeek,
      isClosed: Boolean(entry.isClosed),
      openTime: entry.openTime || "09:00",
      closeTime: entry.closeTime || "19:00",
      graceMinutes: Math.max(0, Math.round(Number(entry.graceMinutes) || 0)),
      autoCheckout: Boolean(entry.autoCheckout),
    };
    const existingId = entry.id ?? byDay.get(entry.dayOfWeek);
    if (existingId && existingId > 0) {
      await OrganizationOfficeHourModel.update({
        where: { id: existingId },
        data: payload,
      });
    } else {
      await OrganizationOfficeHourModel.create({ data: payload });
    }
  }

  return loadOfficeHours(orgId);
}

/**
 * Automatically checks out any open attendance records on `targetDate` once the
 * configured office closing time (or shift end time) has passed.
 */
export async function autoCheckoutClosedEntries({
  orgId,
  targetDate,
  officeHours,
  shiftMap,
  attendanceRows,
}: {
  orgId: number;
  targetDate: string;
  officeHours: readonly OfficeHourEntry[];
  shiftMap: ReadonlyMap<number, ShiftTimingInput>;
  attendanceRows: readonly any[];
}): Promise<number> {
  if (!orgId || !attendanceRows.length) return 0;

  const today = getTodayYmd();
  if (targetDate > today) return 0;

  const dow = getDayOfWeekFromYmd(targetDate);
  const oh = officeHours.find((h) => h.dayOfWeek === dow) ?? null;
  const nowMin = parseHmToMinutes(getCurrentHm()) ?? 0;

  let updatedCount = 0;

  for (const row of attendanceRows) {
    const checkIn = typeof row.checkInTime === "string" ? row.checkInTime.trim() : "";
    const checkOut = typeof row.checkOutTime === "string" ? row.checkOutTime.trim() : "";
    if (!checkIn || checkOut) continue;

    const shiftId = extractRelationId(row.shift);
    const shift = shiftId > 0 ? shiftMap.get(shiftId) ?? null : null;

    const autoEnabled = oh ? oh.autoCheckout : true;
    if (!autoEnabled) continue;

    const closeTime = oh?.closeTime || shift?.endTime || "19:00";
    const closeMin = parseHmToMinutes(closeTime);
    if (closeMin === null) continue;

    const isPastDay = targetDate < today;
    const isPastCloseToday = targetDate === today && nowMin >= closeMin;
    if (!isPastDay && !isPastCloseToday) continue;

    const timingSource: ShiftTimingInput = {
      startTime: shift?.startTime ?? oh?.openTime ?? "09:00",
      endTime: closeTime,
      graceMinutes: shift?.graceMinutes ?? oh?.graceMinutes ?? 15,
    };

    const metrics = computeAttendanceMetrics({
      checkInTime: checkIn,
      checkOutTime: closeTime,
      shift: timingSource,
    });

    const existingNote = typeof row.note === "string" ? row.note.trim() : "";
    const nextNote = existingNote
      ? existingNote.toLowerCase().includes("auto check-out")
        ? existingNote
        : `${existingNote} · Auto check-out`
      : "Auto check-out";

    await AttendanceModel.update({
      where: { id: Number(row.id) },
      data: {
        checkOutTime: closeTime,
        workMinutes: metrics.workMinutes,
        lateMinutes: metrics.lateMinutes,
        note: nextNote,
      },
    });

    row.checkOutTime = closeTime;
    row.workMinutes = metrics.workMinutes;
    row.lateMinutes = metrics.lateMinutes;
    row.note = nextNote;
    updatedCount += 1;
  }

  return updatedCount;
}

/**
 * Automatically ensures approved leaves and post-close/past-day no-shows are
 * persisted without requiring manual status clicks.
 */
export async function autoSyncDailyStatuses({
  orgId,
  defaultBranchId,
  targetDate,
  officeHours,
  employees,
  existingByEmployee,
  approvedLeaves,
}: {
  orgId: number;
  defaultBranchId: number;
  targetDate: string;
  officeHours: readonly OfficeHourEntry[];
  employees: ReadonlyArray<{ id: number; branch?: number | null }>;
  existingByEmployee: Map<number, any>;
  approvedLeaves: ReadonlyMap<number, { type: string }>;
}): Promise<number> {
  if (!orgId || !employees.length) return 0;

  const today = getTodayYmd();
  if (targetDate > today) return 0;

  const dow = getDayOfWeekFromYmd(targetDate);
  const oh = officeHours.find((h) => h.dayOfWeek === dow) ?? null;
  if (oh?.isClosed) return 0;

  const nowMin = parseHmToMinutes(getCurrentHm()) ?? 0;
  const closeMin = parseHmToMinutes(oh?.closeTime || "19:00") ?? 19 * 60;
  const shouldMarkAbsent =
    targetDate < today || (targetDate === today && nowMin >= closeMin);

  let createdCount = 0;

  for (const emp of employees) {
    const empId = Number(emp.id);
    if (existingByEmployee.has(empId)) continue;

    const leaveInfo = approvedLeaves.get(empId);
    if (leaveInfo) {
      const created: any = await AttendanceModel.create({
        data: {
          organization: orgId,
          branch: Number(emp.branch) || defaultBranchId,
          employee: empId,
          date: targetDate,
          status: "leave",
          note: `Approved ${leaveInfo.type} leave`,
        },
      });
      const row = Array.isArray(created) ? created[0] : created;
      if (row) existingByEmployee.set(empId, row);
      createdCount += 1;
      continue;
    }

    if (shouldMarkAbsent) {
      const created: any = await AttendanceModel.create({
        data: {
          organization: orgId,
          branch: Number(emp.branch) || defaultBranchId,
          employee: empId,
          date: targetDate,
          status: "absent",
          note: "Auto absent (no check-in)",
        },
      });
      const row = Array.isArray(created) ? created[0] : created;
      if (row) existingByEmployee.set(empId, row);
      createdCount += 1;
    }
  }

  return createdCount;
}
