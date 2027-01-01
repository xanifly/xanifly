import { useState } from "react";
import { CalendarCheck, Loader2, LogIn, LogOut } from "lucide-react";
import { useSync } from "xansync";
import {
  Auth,
  Confirm,
  extractRelationId,
  type AppWidgetConfig,
  type AppWidgetContext,
} from "xanos";
import { Badge, Button, Skeleton, toast } from "xanos/ui";
import { loadOrgStaff } from "@xanos/employees/lib";
import { AttendanceModel, type AttendanceStatus } from "./db";
import {
  ATTENDANCE_STATUS_META,
  computeAttendanceMetrics,
  formatMinutesToHours,
  formatTime12h,
  getAttendanceWindowState,
  getCurrentHm,
  getDayOfWeekFromYmd,
  getTodayYmd,
} from "./lib/attendanceUtils";
import { loadOfficeHours } from "./lib/officeHours";

function TodayAttendanceWidget({ context }: { context: AppWidgetContext }) {
  const today = getTodayYmd();

  const state = useSync(async () => {
    if (!context.orgId) {
      return { total: 0, present: 0, late: 0, absent: 0, leave: 0 };
    }
    const [staff, rows] = await Promise.all([
      loadOrgStaff(context.orgId, { branchId: context.branchId }),
      AttendanceModel.find({
        where: {
          organization: context.orgId,
          ...(context.branchId ? { branch: context.branchId } : {}),
          date: today,
        },
        select: {
          employee: true,
          status: true,
        },
        limit: { take: 500 },
        cache: true,
      }).catch(() => []),
    ]);
    const activeIds = new Set(
      staff
        .filter((s) => s.status === "active" || s.status === "on_leave")
        .map((s) => s.teamId),
    );
    let present = 0;
    let late = 0;
    let absent = 0;
    let leave = 0;
    for (const r of (rows ?? []) as any[]) {
      const empId = extractRelationId(r.employee);
      if (!activeIds.has(empId)) continue;
      if (r.status === "present") present += 1;
      else if (r.status === "late") late += 1;
      else if (r.status === "absent") absent += 1;
      else if (r.status === "leave") leave += 1;
    }
    return {
      total: activeIds.size,
      present,
      late,
      absent,
      leave,
    };
  }, [context.orgId, context.branchId, today]);

  const isLoading = state.isLoading && !state.data;
  const d = state.data ?? {
    total: 0,
    present: 0,
    late: 0,
    absent: 0,
    leave: 0,
  };
  const checkedIn = d.present + d.late;

  return (
    <div className="flex h-full min-h-0 flex-col justify-between gap-3 overflow-hidden rounded-xl border bg-card p-4">
      <div className="flex shrink-0 items-center justify-between gap-2">
        <span className="text-sm font-semibold">Today&apos;s Attendance</span>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-400">
          <CalendarCheck className="size-4" />
        </span>
      </div>
      <div>
        {isLoading ? (
          <Skeleton className="h-7 w-20" />
        ) : (
          <div className="font-mono text-2xl font-bold">
            {checkedIn}
            <span className="ml-1 text-xs font-normal text-muted-foreground">
              / {d.total}
            </span>
          </div>
        )}
        <div className="mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[11px] text-muted-foreground">
          <span className="text-emerald-600 dark:text-emerald-400">
            Present: {d.present}
          </span>
          <span className="text-amber-600 dark:text-amber-400">
            Late: {d.late}
          </span>
          <span className="text-rose-600 dark:text-rose-400">
            Absent: {d.absent}
          </span>
          <span className="text-sky-600 dark:text-sky-400">
            Leave: {d.leave}
          </span>
        </div>
      </div>
    </div>
  );
}

function MyCheckInWidget({ context }: { context: AppWidgetContext }) {
  const today = getTodayYmd();
  const currentUserId = Auth.data()?.id ?? 0;
  const [saving, setSaving] = useState(false);

  const state = useSync(async () => {
    if (!context.orgId || !currentUserId) {
      return { emp: null as any, record: null as any, oh: null as any };
    }
    const [staff, officeHours] = await Promise.all([
      loadOrgStaff(context.orgId, { branchId: context.branchId }),
      loadOfficeHours(context.orgId),
    ]);
    const emp =
      staff.find(
        (s) =>
          s.userId === currentUserId &&
          (s.status === "active" || s.status === "on_leave"),
      ) ?? null;

    const dow = getDayOfWeekFromYmd(today);
    const oh = officeHours.find((h) => h.dayOfWeek === dow) ?? null;

    if (!emp) return { emp: null, record: null, oh };

    const rows = (await AttendanceModel.find({
      where: {
        organization: context.orgId,
        employee: emp.teamId,
        date: today,
      },
      limit: { take: 1 },
    }).catch(() => [])) as any[];

    return { emp, record: rows?.[0] ?? null, oh };
  }, [context.orgId, context.branchId, currentUserId, today]);

  const isLoading = state.isLoading && !state.data;
  const emp = state.data?.emp;
  const rec = state.data?.record;
  const oh = state.data?.oh;

  const windowState = getAttendanceWindowState({
    targetDate: today,
    openTime: oh?.openTime,
    closeTime: oh?.closeTime,
    isClosed: oh?.isClosed,
  });

  const handleAction = (mode: "in" | "out") => {
    if (!emp) return;
    const nowHm = getCurrentHm();
    void Confirm.open({
      title: mode === "in" ? "Confirm Check In" : "Confirm Check Out",
      description:
        mode === "in"
          ? `Check in now at ${formatTime12h(nowHm)}?`
          : `Check out now at ${formatTime12h(nowHm)}?`,
      confirmText: mode === "in" ? "Check In" : "Check Out",
      cancelText: "Cancel",
      onConfirm: async () => {
        setSaving(true);
        try {
          const nextIn =
            mode === "in" ? nowHm : String(rec?.checkInTime ?? "");
          const nextOut =
            mode === "out" ? nowHm : String(rec?.checkOutTime ?? "");
          const metrics = computeAttendanceMetrics({
            checkInTime: nextIn || null,
            checkOutTime: nextOut || null,
            shift: oh
              ? {
                  startTime: oh.openTime,
                  endTime: oh.closeTime,
                  graceMinutes: oh.graceMinutes,
                }
              : null,
          });
          const status: AttendanceStatus =
            metrics.suggestedStatus ?? (rec?.status as AttendanceStatus) ?? "present";

          if (rec?.id) {
            await AttendanceModel.update({
              where: { id: Number(rec.id) },
              data: {
                checkInTime: nextIn || null,
                checkOutTime: nextOut || null,
                workMinutes: metrics.workMinutes,
                lateMinutes: metrics.lateMinutes,
                status,
              },
            });
          } else {
            await AttendanceModel.create({
              data: {
                organization: context.orgId,
                branch: emp.branchId || context.branchId || 0,
                employee: emp.teamId,
                date: today,
                checkInTime: nextIn || null,
                checkOutTime: nextOut || null,
                workMinutes: metrics.workMinutes,
                lateMinutes: metrics.lateMinutes,
                status,
                markedBy: currentUserId > 0 ? currentUserId : null,
              },
            });
          }
          toast.add({
            title:
              mode === "in"
                ? `Checked in at ${formatTime12h(nowHm)}.`
                : `Checked out at ${formatTime12h(nowHm)}.`,
            type: "success",
          });
          await state.reload();
        } catch (err) {
          toast.add({
            title: err instanceof Error ? err.message : "Action failed.",
            type: "error",
          });
        } finally {
          setSaving(false);
        }
      },
    });
  };

  const statusMeta = rec?.status
    ? ATTENDANCE_STATUS_META[rec.status as AttendanceStatus]
    : null;

  return (
    <div className="flex h-full min-h-0 flex-col justify-between gap-3 overflow-hidden rounded-xl border bg-card p-4">
      <div className="flex shrink-0 items-center justify-between gap-2">
        <span className="text-sm font-semibold">My Attendance</span>
        {statusMeta ? (
          <Badge
            variant="outline"
            className={`text-[10px] ${statusMeta.badgeClass}`}
          >
            {statusMeta.label}
          </Badge>
        ) : (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <LogIn className="size-3.5" />
          </span>
        )}
      </div>

      {isLoading ? (
        <Skeleton className="h-9 w-full rounded-lg" />
      ) : !emp ? (
        <p className="text-xs text-muted-foreground">
          No staff profile linked.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span className="font-mono">
              In: {rec?.checkInTime ? formatTime12h(rec.checkInTime) : "—"}
            </span>
            <span className="font-mono">
              {rec?.workMinutes > 0
                ? formatMinutesToHours(rec.workMinutes)
                : rec?.checkOutTime
                  ? `Out: ${formatTime12h(rec.checkOutTime)}`
                  : "—"}
            </span>
          </div>

          {rec?.status === "leave" ? (
            <span className="text-xs text-muted-foreground">On leave today</span>
          ) : !rec?.checkInTime ? (
            oh?.isClosed ? (
              <span className="text-xs text-muted-foreground">Day off</span>
            ) : windowState.canCheckIn ? (
              <Button
                type="button"
                size="sm"
                disabled={saving}
                className="h-8 w-full gap-1.5 bg-emerald-600 text-xs text-white hover:bg-emerald-700"
                onClick={() => handleAction("in")}
              >
                {saving ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <LogIn className="size-3.5" />
                )}
                Check In
              </Button>
            ) : windowState.opensAtLabel ? (
              <span className="text-xs text-muted-foreground">
                Opens {windowState.opensAtLabel}
              </span>
            ) : (
              <span className="text-xs text-muted-foreground">Closed</span>
            )
          ) : !rec.checkOutTime && windowState.canCheckOut ? (
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={saving}
              className="h-8 w-full gap-1.5 text-xs"
              onClick={() => handleAction("out")}
            >
              {saving ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <LogOut className="size-3.5" />
              )}
              Check Out
            </Button>
          ) : (
            <span className="text-xs text-muted-foreground">
              {rec.checkOutTime
                ? `Out at ${formatTime12h(rec.checkOutTime)}`
                : "Shift ended"}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export const attendanceWidgets: readonly AppWidgetConfig[] = [
  {
    id: "attendance:today",
    title: "Today's Attendance",
    description: "Daily check-in count and status summary.",
    category: "kpi",
    size: "1/4",
    defaultEnabled: true,
    order: 62,
    permission: "attendance:view",
    component: TodayAttendanceWidget,
  },
  {
    id: "attendance:my_checkin",
    title: "My Attendance",
    description: "Quick self check-in and check-out card for staff.",
    category: "kpi",
    size: "1/4",
    defaultEnabled: true,
    order: 63,
    permission: "attendance:view",
    component: MyCheckInWidget,
  },
];
