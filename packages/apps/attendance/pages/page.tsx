import { useEffect, useMemo, useState } from "react";
import {
  Calendar as CalendarIcon,
  CalendarCheck,
  CalendarOff,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  LogIn,
  LogOut,
  MessageSquareText,
  MoreHorizontal,
  Pencil,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { useSync } from "xansync";
import { Auth, Confirm, Drawer, extractRelationId } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  Button,
  Calendar,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Input,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger,
  SectionPageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
  Textarea,
  TimePicker,
  toast,
} from "xanos/ui";
import { EmployeeLeaveModel } from "@xanos/employees/db";
import { loadOrgStaff } from "@xanos/employees/lib";
import {
  AttendanceModel,
  AttendanceShiftModel,
  type AttendanceStatus,
} from "../db";
import {
  ATTENDANCE_STATUS_META,
  computeAttendanceMetrics,
  formatMinutesToHours,
  formatReadableDate,
  formatTime12h,
  getAttendanceWindowState,
  getCurrentHm,
  getDayOfWeekFromYmd,
  getInitials,
  getTodayYmd,
  parseHmToMinutes,
  shiftDateYmd,
  type OfficeHourEntry,
} from "../lib/attendanceUtils";
import {
  autoCheckoutClosedEntries,
  autoSyncDailyStatuses,
  loadOfficeHours,
} from "../lib/officeHours";
import { attendancePermission } from "../permission";

type AttendanceRecord = {
  id: number;
  shiftId: number | null;
  checkInTime: string;
  checkOutTime: string;
  workMinutes: number;
  lateMinutes: number;
  status: AttendanceStatus;
  note: string;
};

type ShiftItem = {
  id: number;
  name: string;
  startTime: string;
  endTime: string;
  graceMinutes: number;
};

type ApprovedLeaveInfo = {
  type: string;
  startDate: string;
  endDate: string;
};

type FilterKey = "all" | "present" | "late" | "absent" | "leave" | "pending";

export default function AttendanceDailyLogPage() {
  const workspace = useUserBranchWorkspace();
  const currentUserId = Auth.data()?.id ?? 0;
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? null;
  const canManage = attendancePermission.has("manage");
  const canDelete = attendancePermission.has("delete");

  const today = useMemo(() => getTodayYmd(), []);
  const [date, setDate] = useState(today);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [localRecords, setLocalRecords] = useState<
    Map<number, AttendanceRecord>
  >(() => new Map());
  const [savingIds, setSavingIds] = useState<Set<number>>(() => new Set());
  const [noteOpenId, setNoteOpenId] = useState<number | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [timeEditId, setTimeEditId] = useState<number | null>(null);
  const [editCheckIn, setEditCheckIn] = useState("");
  const [editCheckOut, setEditCheckOut] = useState("");

  const state = useSync(async () => {
    if (!orgId) {
      return {
        employees: [] as any[],
        shifts: [] as ShiftItem[],
        officeHours: [] as OfficeHourEntry[],
        records: new Map<number, AttendanceRecord>(),
        approvedLeaves: new Map<number, ApprovedLeaveInfo>(),
      };
    }

    const [staff, shiftsRaw, officeHours, attendanceRows, approvedLeaveRows] =
      await Promise.all([
        loadOrgStaff(orgId, {
          branchId,
        }),
        AttendanceShiftModel.find({
          where: { organization: orgId, status: "active" },
          order: { id: "asc" },
        }).catch(() => []),
        loadOfficeHours(orgId),
        AttendanceModel.find({
          where: { organization: orgId, date },
          limit: { take: 500 },
        }).catch(() => []),
        EmployeeLeaveModel.find({
          where: { organization: orgId, status: "approved" },
          limit: { take: 500 },
        }).catch(() => []),
      ]);

    const activeStaff = staff.filter(
      (s) => s.status === "active" || s.status === "on_leave",
    );
    const teamIds = new Set(activeStaff.map((s) => s.teamId));

    const shifts: ShiftItem[] = ((shiftsRaw ?? []) as any[]).map((sh) => ({
      id: Number(sh.id),
      name: String(sh.name ?? "Shift"),
      startTime: String(sh.startTime ?? "09:00"),
      endTime: String(sh.endTime ?? "18:00"),
      graceMinutes: Number(sh.graceMinutes ?? 15),
    }));

    const shiftLookup = new Map<number, ShiftItem>();
    for (const s of shifts) shiftLookup.set(s.id, s);

    const employees = activeStaff.map((s) => ({
      id: s.teamId,
      teamId: s.teamId,
      userId: s.userId,
      branch: s.branchId,
      name: s.name,
      avatar: s.avatar,
      roleTitle: s.designationTitle,
      department: s.departmentName,
      staffStatus: s.status,
    }));

    const approvedLeaves = new Map<number, ApprovedLeaveInfo>();
    for (const lv of (approvedLeaveRows ?? []) as any[]) {
      const start = String(lv.startDate ?? "");
      const end = String(lv.endDate ?? "");
      if (start && end && date >= start && date <= end) {
        const empId = extractRelationId(lv.employee);
        if (teamIds.has(empId)) {
          approvedLeaves.set(empId, {
            type: String(lv.type ?? "leave"),
            startDate: start,
            endDate: end,
          });
        }
      }
    }

    const rowList = (attendanceRows ?? []) as any[];
    await autoCheckoutClosedEntries({
      orgId,
      targetDate: date,
      officeHours,
      shiftMap: shiftLookup,
      attendanceRows: rowList,
    }).catch(() => 0);

    const rawByEmp = new Map<number, any>();
    for (const a of rowList) {
      const empId = extractRelationId(a.employee);
      if (teamIds.has(empId)) rawByEmp.set(empId, a);
    }

    await autoSyncDailyStatuses({
      orgId,
      defaultBranchId: workspace?.branch.id ?? 0,
      targetDate: date,
      officeHours,
      employees,
      existingByEmployee: rawByEmp,
      approvedLeaves,
    }).catch(() => 0);

    const records = new Map<number, AttendanceRecord>();
    for (const [empId, a] of rawByEmp.entries()) {
      const shiftId = extractRelationId(a.shift);
      records.set(empId, {
        id: Number(a.id),
        shiftId: shiftId > 0 ? shiftId : null,
        checkInTime: typeof a.checkInTime === "string" ? a.checkInTime : "",
        checkOutTime: typeof a.checkOutTime === "string" ? a.checkOutTime : "",
        workMinutes: Number(a.workMinutes ?? 0),
        lateMinutes: Number(a.lateMinutes ?? 0),
        status: ((a.status as AttendanceStatus) || "present") as AttendanceStatus,
        note: typeof a.note === "string" ? a.note : "",
      });
    }

    return { employees, shifts, officeHours, records, approvedLeaves };
  }, [orgId, branchId, date]);

  useEffect(() => {
    if (state.data?.records) {
      setLocalRecords(new Map(state.data.records));
    }
  }, [state.data?.records]);

  const employees = state.data?.employees ?? [];
  const shifts = state.data?.shifts ?? [];
  const officeHours = state.data?.officeHours ?? [];
  const selectedDow = getDayOfWeekFromYmd(date);
  const todayOfficeHour =
    officeHours.find((h) => h.dayOfWeek === selectedDow) ?? null;

  const shiftMap = useMemo(() => {
    const map = new Map<number, ShiftItem>();
    for (const s of shifts) map.set(s.id, s);
    return map;
  }, [shifts]);
  const defaultShift = shifts[0] ?? null;
  const approvedLeaves =
    state.data?.approvedLeaves ?? new Map<number, ApprovedLeaveInfo>();
  const isLoading = state.isLoading && !state.data;

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((emp: any) => {
      const rec = localRecords.get(Number(emp.id));
      if (filter === "pending" && rec) return false;
      if (filter !== "all" && filter !== "pending" && rec?.status !== filter) {
        return false;
      }
      if (!q) return true;
      const haystack =
        `${emp.name ?? ""} ${emp.roleTitle ?? ""} ${emp.department ?? ""}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [employees, localRecords, search, filter]);

  const setSaving = (empId: number, active: boolean) => {
    setSavingIds((prev) => {
      const next = new Set(prev);
      if (active) next.add(empId);
      else next.delete(empId);
      return next;
    });
  };

  const resolveTiming = (shiftId: number | null) => {
    const shiftObj = shiftId ? shiftMap.get(shiftId) ?? null : null;
    if (shiftObj) return shiftObj;
    if (todayOfficeHour) {
      return {
        startTime: todayOfficeHour.openTime,
        endTime: todayOfficeHour.closeTime,
        graceMinutes: todayOfficeHour.graceMinutes,
      };
    }
    return null;
  };

  const upsertAttendance = async (
    emp: any,
    patch: Partial<{
      shiftId: number | null;
      checkInTime: string;
      checkOutTime: string;
      status: AttendanceStatus;
      note: string;
    }>,
    options?: { autoStatusFromTimes?: boolean },
  ) => {
    const isSelf =
      currentUserId > 0 && Number(emp.userId ?? 0) === currentUserId;
    if ((!canManage && !isSelf) || !workspace) return;
    const empId = Number(emp.id);
    const prevRec = localRecords.get(empId);

    const nextShiftId =
      patch.shiftId !== undefined
        ? patch.shiftId
        : (prevRec?.shiftId ?? defaultShift?.id ?? null);
    const nextCheckIn =
      patch.checkInTime !== undefined
        ? patch.checkInTime
        : (prevRec?.checkInTime ?? "");
    const nextCheckOut =
      patch.checkOutTime !== undefined
        ? patch.checkOutTime
        : (prevRec?.checkOutTime ?? "");

    const metrics = computeAttendanceMetrics({
      checkInTime: nextCheckIn || null,
      checkOutTime: nextCheckOut || null,
      shift: resolveTiming(nextShiftId),
    });

    const nextStatus: AttendanceStatus =
      patch.status ??
      (options?.autoStatusFromTimes && metrics.suggestedStatus
        ? metrics.suggestedStatus
        : (prevRec?.status ?? "present"));

    const nextNote =
      patch.note !== undefined ? patch.note : (prevRec?.note ?? "");

    const optimistic: AttendanceRecord = {
      id: prevRec?.id ?? -empId,
      shiftId: nextShiftId,
      checkInTime: nextCheckIn,
      checkOutTime: nextCheckOut,
      workMinutes: metrics.workMinutes,
      lateMinutes: metrics.lateMinutes,
      status: nextStatus,
      note: nextNote,
    };

    setLocalRecords((prev) => {
      const next = new Map(prev);
      next.set(empId, optimistic);
      return next;
    });

    setSaving(empId, true);
    try {
      const payload = {
        organization: orgId,
        branch: Number(emp.branch) || workspace.branch.id,
        employee: empId,
        shift: nextShiftId,
        date,
        checkInTime: nextCheckIn || null,
        checkOutTime: nextCheckOut || null,
        workMinutes: metrics.workMinutes,
        lateMinutes: metrics.lateMinutes,
        status: nextStatus,
        note: nextNote.trim() || null,
        markedBy: currentUserId > 0 ? currentUserId : null,
      };

      if (prevRec && prevRec.id > 0) {
        await AttendanceModel.update({
          where: { id: prevRec.id },
          data: payload,
        });
      } else {
        const created: any = await AttendanceModel.create({ data: payload });
        const createdRow = Array.isArray(created) ? created[0] : created;
        const newId = Number(createdRow?.id ?? 0);
        if (newId > 0) {
          setLocalRecords((prev) => {
            const next = new Map(prev);
            const cur = next.get(empId);
            if (cur) next.set(empId, { ...cur, id: newId });
            return next;
          });
        }
      }
    } catch (err) {
      setLocalRecords((prev) => {
        const next = new Map(prev);
        if (prevRec) next.set(empId, prevRec);
        else next.delete(empId);
        return next;
      });
      toast.add({
        title:
          err instanceof Error ? err.message : "Failed to save attendance.",
        type: "error",
      });
    } finally {
      setSaving(empId, false);
    }
  };

  const confirmCheckIn = (emp: any) => {
    const nowHm = getCurrentHm();
    const isSelf =
      currentUserId > 0 && Number(emp.userId ?? 0) === currentUserId;
    void Confirm.open({
      title: "Confirm Check In",
      description: isSelf
        ? `Check in now at ${formatTime12h(nowHm)}?`
        : `Check in ${emp.name} at ${formatTime12h(nowHm)}?`,
      confirmText: "Check In",
      cancelText: "Cancel",
      onConfirm: async () => {
        await upsertAttendance(
          emp,
          { checkInTime: nowHm },
          { autoStatusFromTimes: true },
        );
        toast.add({
          title: `Checked in at ${formatTime12h(nowHm)}.`,
          type: "success",
        });
      },
    });
  };

  const confirmCheckOut = (emp: any) => {
    const nowHm = getCurrentHm();
    const isSelf =
      currentUserId > 0 && Number(emp.userId ?? 0) === currentUserId;
    void Confirm.open({
      title: "Confirm Check Out",
      description: isSelf
        ? `Check out now at ${formatTime12h(nowHm)}?`
        : `Check out ${emp.name} at ${formatTime12h(nowHm)}?`,
      confirmText: "Check Out",
      cancelText: "Cancel",
      onConfirm: async () => {
        await upsertAttendance(
          emp,
          { checkOutTime: nowHm },
          { autoStatusFromTimes: true },
        );
        toast.add({
          title: `Checked out at ${formatTime12h(nowHm)}.`,
          type: "success",
        });
      },
    });
  };

  const openLeaveDrawer = (emp?: any) => {
    Drawer.open(
      "employees:leave",
      {
        item: emp
          ? { employee: emp.id, startDate: date, endDate: date }
          : { startDate: date, endDate: date },
      },
      {
        title: "Request Leave",
        onSuccess: () => void state.reload(),
      },
    );
  };

  if (!workspace) return null;

  const selectedDateObj = new Date(`${date}T00:00:00`);
  const activeTimeEditEmp = timeEditId
    ? employees.find((e: any) => Number(e.id) === timeEditId)
    : null;
  const activeNoteEmp = noteOpenId
    ? employees.find((e: any) => Number(e.id) === noteOpenId)
    : null;

  const selfEmp = useMemo(
    () =>
      employees.find(
        (e: any) =>
          currentUserId > 0 && Number(e.userId ?? 0) === currentUserId,
      ) ?? null,
    [employees, currentUserId],
  );

  // Regular staff view: no full list — only their own attendance & Check In / Out
  if (!canManage) {
    const empId = selfEmp ? Number(selfEmp.id) : 0;
    const rec = empId ? localRecords.get(empId) : undefined;
    const leaveInfo = empId ? approvedLeaves.get(empId) : undefined;
    const isSaving = empId ? savingIds.has(empId) : false;
    const activeShiftId = rec?.shiftId ?? defaultShift?.id ?? null;
    const timing = resolveTiming(activeShiftId);
    const windowState = getAttendanceWindowState({
      targetDate: date,
      openTime: timing?.startTime,
      closeTime: timing?.endTime,
      isClosed: todayOfficeHour?.isClosed,
    });
    const statusMeta = rec ? ATTENDANCE_STATUS_META[rec.status] : null;
    const isAutoOut = Boolean(
      rec?.note?.toLowerCase().includes("auto check-out"),
    );

    return (
      <div className="flex flex-col gap-5">
        <SectionPageHeader
          title="My Attendance"
          description={`Check in & check out for ${formatReadableDate(date)}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center rounded-lg border bg-card">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setDate((d) => shiftDateYmd(d, -1))}
                  aria-label="Previous day"
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <span className="px-2.5 text-xs font-medium">
                  {formatReadableDate(date)}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setDate((d) => shiftDateYmd(d, 1))}
                  aria-label="Next day"
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
              {date !== today && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => setDate(today)}
                >
                  Today
                </Button>
              )}
              {selfEmp ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openLeaveDrawer(selfEmp)}
                >
                  <CalendarOff className="mr-1.5 size-3.5" />
                  Request Leave
                </Button>
              ) : null}
            </div>
          }
        />

        {isLoading ? (
          <Card className="mx-auto w-full max-w-xl">
            <CardContent className="space-y-4 p-6">
              <div className="flex items-center gap-3">
                <Skeleton className="size-12 rounded-full" />
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
              <Skeleton className="h-10 w-full rounded-lg" />
            </CardContent>
          </Card>
        ) : !selfEmp ? (
          <Empty className="border bg-card py-14">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Users />
              </EmptyMedia>
              <EmptyTitle>No staff profile linked</EmptyTitle>
              <EmptyDescription>
                Ask your manager to link your account to an employee profile in
                this branch to use self check-in.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <Card className="mx-auto w-full max-w-xl">
            <CardHeader className="flex flex-row items-center justify-between gap-3 border-b pb-4">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar className="size-11 shrink-0 border">
                  {selfEmp.avatar && (
                    <AvatarImage src={selfEmp.avatar} alt={selfEmp.name} />
                  )}
                  <AvatarFallback className="text-sm font-semibold">
                    {getInitials(selfEmp.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <CardTitle className="truncate text-base">
                    {selfEmp.name}
                  </CardTitle>
                  <p className="truncate text-xs text-muted-foreground">
                    {[selfEmp.roleTitle, selfEmp.department]
                      .filter(Boolean)
                      .join(" · ") || "Staff"}
                  </p>
                </div>
              </div>

              {statusMeta ? (
                <Badge
                  variant="outline"
                  className={`whitespace-nowrap text-xs ${statusMeta.badgeClass}`}
                >
                  {statusMeta.label}
                </Badge>
              ) : todayOfficeHour?.isClosed ? (
                <Badge variant="secondary" className="text-xs">
                  Day Off
                </Badge>
              ) : (
                <Badge
                  variant="outline"
                  className="text-xs text-muted-foreground"
                >
                  Pending
                </Badge>
              )}
            </CardHeader>

            <CardContent className="flex flex-col gap-5 p-6">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-lg bg-muted/40 p-3">
                  <div className="text-[11px] text-muted-foreground">
                    Check In
                  </div>
                  <div className="mt-1 font-mono text-sm font-semibold">
                    {rec?.checkInTime ? formatTime12h(rec.checkInTime) : "—"}
                  </div>
                </div>
                <div className="rounded-lg bg-muted/40 p-3">
                  <div className="text-[11px] text-muted-foreground">
                    Check Out
                  </div>
                  <div className="mt-1 font-mono text-sm font-semibold">
                    {rec?.checkOutTime ? formatTime12h(rec.checkOutTime) : "—"}
                    {isAutoOut && (
                      <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                        (Auto)
                      </span>
                    )}
                  </div>
                </div>
                <div className="rounded-lg bg-muted/40 p-3">
                  <div className="text-[11px] text-muted-foreground">Hours</div>
                  <div className="mt-1 font-mono text-sm font-semibold">
                    {formatMinutesToHours(rec?.workMinutes)}
                  </div>
                </div>
              </div>

              {rec && rec.lateMinutes > 0 && (
                <p className="text-center text-xs font-medium text-amber-600 dark:text-amber-400">
                  Late by {rec.lateMinutes} minutes
                </p>
              )}

              {rec?.status === "leave" ? (
                <div className="rounded-lg border bg-muted/30 py-3 text-center text-xs text-muted-foreground">
                  {leaveInfo
                    ? `You are on approved ${leaveInfo.type} leave today.`
                    : "You are marked on leave today."}
                </div>
              ) : rec?.status === "absent" && !rec.checkInTime ? (
                <div className="rounded-lg border bg-muted/30 py-3 text-center text-xs text-muted-foreground">
                  No check-in recorded for this day.
                </div>
              ) : !rec?.checkInTime ? (
                todayOfficeHour?.isClosed ? (
                  <div className="rounded-lg border bg-muted/30 py-3 text-center text-xs text-muted-foreground">
                    Today is a day off.
                  </div>
                ) : windowState.canCheckIn ? (
                  <Button
                    type="button"
                    size="lg"
                    disabled={isSaving}
                    className="w-full gap-2 bg-emerald-600 text-white hover:bg-emerald-700"
                    onClick={() => confirmCheckIn(selfEmp)}
                  >
                    {isSaving ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <LogIn className="size-4" />
                    )}
                    Check In
                  </Button>
                ) : windowState.opensAtLabel ? (
                  <div className="rounded-lg border bg-muted/30 py-3 text-center text-xs text-muted-foreground">
                    Check-in opens at {windowState.opensAtLabel}
                  </div>
                ) : null
              ) : !rec.checkOutTime && windowState.canCheckOut ? (
                <Button
                  type="button"
                  size="lg"
                  disabled={isSaving}
                  variant="destructive"
                  className="w-full gap-2"
                  onClick={() => confirmCheckOut(selfEmp)}
                >
                  {isSaving ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <LogOut className="size-4" />
                  )}
                  Check Out
                </Button>
              ) : rec.checkOutTime ? (
                <div className="rounded-lg border bg-muted/30 py-3 text-center text-xs text-muted-foreground">
                  Attendance completed for {formatReadableDate(date)}.
                </div>
              ) : null}

              {timing?.startTime && timing?.endTime && (
                <p className="text-center text-[11px] text-muted-foreground">
                  Office hours: {formatTime12h(timing.startTime)} –{" "}
                  {formatTime12h(timing.endTime)}
                </p>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Daily Log"
        description={`Check-in & check-out attendance for ${formatReadableDate(date)}`}
        actions={
          <Button size="sm" variant="outline" onClick={() => openLeaveDrawer()}>
            <CalendarOff className="mr-1.5 size-3.5" />
            Request Leave
          </Button>
        }
      />

      {/* Toolbar matching standard app tables */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          value={filter}
          onValueChange={(v) => v && setFilter(v as FilterKey)}
        >
          <TabsList variant="line">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="present">Present</TabsTrigger>
            <TabsTrigger value="late">Late</TabsTrigger>
            <TabsTrigger value="absent">Absent</TabsTrigger>
            <TabsTrigger value="leave">Leave</TabsTrigger>
            <TabsTrigger value="pending">Pending</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-44 flex-1 sm:w-52 sm:flex-none">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee..."
              className="h-8 bg-card pl-8 text-xs"
            />
          </div>

          <div className="inline-flex items-center rounded-lg border bg-card">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => setDate((d) => shiftDateYmd(d, -1))}
              aria-label="Previous day"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
              <PopoverTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 gap-1.5 rounded-none px-2.5 text-xs font-medium"
                  />
                }
              >
                <CalendarIcon className="size-3.5 text-muted-foreground" />
                {formatReadableDate(date)}
              </PopoverTrigger>
              <PopoverContent align="end" className="w-auto p-0">
                <Calendar
                  mode="day"
                  selected={
                    Number.isNaN(selectedDateObj.getTime())
                      ? new Date()
                      : selectedDateObj
                  }
                  onSelect={(d) => {
                    if (d) {
                      setDate(
                        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`,
                      );
                      setDatePickerOpen(false);
                    }
                  }}
                />
              </PopoverContent>
            </Popover>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => setDate((d) => shiftDateYmd(d, 1))}
              aria-label="Next day"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
          {date !== today && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              onClick={() => setDate(today)}
            >
              Today
            </Button>
          )}
        </div>
      </div>

      {/* Clean Data Table */}
      {isLoading ? (
        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Check In / Out</TableHead>
                <TableHead>Hours</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-12 text-right" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {[0, 1, 2, 3].map((i) => (
                <TableRow key={i}>
                  <TableCell>
                    <Skeleton className="h-8 w-40" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-7 w-32" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-16" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-5 w-16 rounded-full" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="ml-auto size-7 rounded-md" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : employees.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Users />
            </EmptyMedia>
            <EmptyTitle>No active employees</EmptyTitle>
            <EmptyDescription>
              Add active staff members in Employees or Settings → Team to track
              attendance.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : filteredEmployees.length === 0 ? (
        <Empty className="border bg-card py-12">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CalendarCheck />
            </EmptyMedia>
            <EmptyTitle>No matching employees</EmptyTitle>
            <EmptyDescription>
              Try clearing your search or switching the status tab.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                {shifts.length > 0 && (
                  <TableHead className="w-36">Shift</TableHead>
                )}
                <TableHead className="w-60">Check In / Out</TableHead>
                <TableHead className="w-28">Hours</TableHead>
                <TableHead className="w-28">Status</TableHead>
                <TableHead className="w-12 text-right" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredEmployees.map((emp: any) => {
                const empId = Number(emp.id);
                const rec = localRecords.get(empId);
                const leaveInfo = approvedLeaves.get(empId);
                const isSaving = savingIds.has(empId);
                const activeShiftId =
                  rec?.shiftId ?? defaultShift?.id ?? null;
                const timing = resolveTiming(activeShiftId);
                const windowState = getAttendanceWindowState({
                  targetDate: date,
                  openTime: timing?.startTime,
                  closeTime: timing?.endTime,
                  isClosed: todayOfficeHour?.isClosed,
                });
                const isAutoOut = Boolean(
                  rec?.note?.toLowerCase().includes("auto check-out"),
                );

                const statusMeta = rec
                  ? ATTENDANCE_STATUS_META[rec.status]
                  : null;

                return (
                  <TableRow key={empId}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <Avatar className="size-8 shrink-0 border">
                          {emp.avatar && (
                            <AvatarImage src={emp.avatar} alt={emp.name} />
                          )}
                          <AvatarFallback className="text-xs font-semibold">
                            {getInitials(emp.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-medium">
                              {emp.name}
                            </span>
                            {rec?.note && (
                              <span title={rec.note} className="inline-flex">
                                <MessageSquareText className="size-3 shrink-0 text-muted-foreground/70" />
                              </span>
                            )}
                          </div>
                          <div className="truncate text-[10px] text-muted-foreground">
                            {[emp.roleTitle, emp.department]
                              .filter(Boolean)
                              .join(" · ") || "Staff"}
                          </div>
                        </div>
                      </div>
                    </TableCell>

                    {shifts.length > 0 && (
                      <TableCell>
                        <Select
                          value={activeShiftId ? String(activeShiftId) : ""}
                          onValueChange={(v) => {
                            if (v) {
                              void upsertAttendance(
                                emp,
                                { shiftId: Number(v) },
                                { autoStatusFromTimes: true },
                              );
                            }
                          }}
                          disabled={!canManage}
                        >
                          <SelectTrigger size="sm" className="h-7 w-32 text-xs">
                            <SelectValue placeholder="Shift">
                              {activeShiftId
                                ? (shiftMap.get(activeShiftId)?.name ?? "Shift")
                                : "Shift"}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {shifts.map((sh) => (
                              <SelectItem key={sh.id} value={String(sh.id)}>
                                {sh.name} ({formatTime12h(sh.startTime)})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                    )}

                    {/* Time-gated Check In / Check Out */}
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        {rec?.status === "leave" ? (
                          <span className="text-xs text-muted-foreground">
                            {leaveInfo
                              ? `Approved ${leaveInfo.type}`
                              : "On leave"}
                          </span>
                        ) : rec?.status === "absent" && !rec.checkInTime ? (
                          <span className="text-xs text-muted-foreground">
                            No check-in
                          </span>
                        ) : !rec?.checkInTime ? (
                          todayOfficeHour?.isClosed ? (
                            <span className="text-xs text-muted-foreground">
                              Day off
                            </span>
                          ) : windowState.canCheckIn && canManage ? (
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              disabled={isSaving}
                              className="h-7 gap-1 border-emerald-500/40 text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-400"
                              onClick={() => confirmCheckIn(emp)}
                            >
                              {isSaving ? (
                                <Loader2 className="size-3 animate-spin" />
                              ) : (
                                <LogIn className="size-3" />
                              )}
                              Check In
                            </Button>
                          ) : windowState.opensAtLabel ? (
                            <span className="text-[11px] text-muted-foreground">
                              Opens {windowState.opensAtLabel}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              —
                            </span>
                          )
                        ) : !rec.checkOutTime ? (
                          <>
                            <Badge
                              variant="secondary"
                              className="h-7 gap-1 px-2 font-mono text-[11px]"
                            >
                              <LogIn className="size-3 text-emerald-600 dark:text-emerald-400" />
                              {formatTime12h(rec.checkInTime)}
                            </Badge>
                            {canManage && windowState.canCheckOut && (
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                disabled={isSaving}
                                className="h-7 gap-1 border-rose-500/40 text-rose-700 hover:bg-rose-500/10 dark:text-rose-400"
                                onClick={() => confirmCheckOut(emp)}
                              >
                                {isSaving ? (
                                  <Loader2 className="size-3 animate-spin" />
                                ) : (
                                  <LogOut className="size-3" />
                                )}
                                Check Out
                              </Button>
                            )}
                          </>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <span className="whitespace-nowrap font-mono text-[11px] text-foreground">
                              {formatTime12h(rec.checkInTime)} –{" "}
                              {formatTime12h(rec.checkOutTime)}
                            </span>
                            {isAutoOut && (
                              <Badge
                                variant="outline"
                                className="h-4 px-1 text-[9px] text-muted-foreground"
                              >
                                Auto
                              </Badge>
                            )}
                          </div>
                        )}
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="flex flex-col gap-0.5">
                        <span className="inline-flex items-center gap-1 font-mono text-xs">
                          {rec && rec.workMinutes > 0 && (
                            <Clock className="size-3 text-muted-foreground" />
                          )}
                          {formatMinutesToHours(rec?.workMinutes)}
                        </span>
                        {rec && rec.lateMinutes > 0 && (
                          <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400">
                            +{rec.lateMinutes}m late
                          </span>
                        )}
                      </div>
                    </TableCell>

                    {/* Auto-computed Read-only Status Badge */}
                    <TableCell>
                      {statusMeta ? (
                        <Badge
                          variant="outline"
                          className={`whitespace-nowrap text-[10px] ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </Badge>
                      ) : todayOfficeHour?.isClosed ? (
                        <Badge variant="secondary" className="text-[10px]">
                          Day Off
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="text-[10px] text-muted-foreground"
                        >
                          Pending
                        </Badge>
                      )}
                    </TableCell>

                    {/* Standard Actions Menu */}
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              type="button"
                              size="icon-sm"
                              variant="ghost"
                              aria-label={`Actions for ${emp.name}`}
                            />
                          }
                        >
                          <MoreHorizontal className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          {canManage && (
                            <>
                              <DropdownMenuItem
                                onClick={() => {
                                  setTimeEditId(empId);
                                  setEditCheckIn(rec?.checkInTime ?? "");
                                  setEditCheckOut(rec?.checkOutTime ?? "");
                                }}
                              >
                                <Pencil className="mr-2 size-3.5" />
                                Adjust Time
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => {
                                  setNoteOpenId(empId);
                                  setNoteDraft(rec?.note ?? "");
                                }}
                              >
                                <MessageSquareText className="mr-2 size-3.5" />
                                {rec?.note ? "Edit Note" : "Add Note"}
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              {rec?.status !== "leave" && (
                                <DropdownMenuItem
                                  onClick={() =>
                                    void upsertAttendance(emp, {
                                      status: "leave",
                                      checkInTime: "",
                                      checkOutTime: "",
                                      note: rec?.note || "Marked on leave",
                                    })
                                  }
                                >
                                  <CalendarOff className="mr-2 size-3.5 text-sky-500" />
                                  Mark as Leave
                                </DropdownMenuItem>
                              )}
                            </>
                          )}
                          <DropdownMenuItem
                            onClick={() => openLeaveDrawer(emp)}
                          >
                            <CalendarOff className="mr-2 size-3.5" />
                            Request Leave
                          </DropdownMenuItem>
                          {canDelete && rec && rec.id > 0 && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                className="text-destructive focus:text-destructive"
                                onClick={() =>
                                  void Confirm.danger({
                                    title: `Delete attendance for ${emp.name}?`,
                                    description: `This removes the attendance log for ${formatReadableDate(date)}.`,
                                    onConfirm: async () => {
                                      await AttendanceModel.delete({
                                        where: { id: rec.id },
                                      });
                                      setLocalRecords((prev) => {
                                        const next = new Map(prev);
                                        next.delete(empId);
                                        return next;
                                      });
                                      toast.add({
                                        title: "Attendance record deleted.",
                                        type: "success",
                                      });
                                    },
                                  })
                                }
                              >
                                <Trash2 className="mr-2 size-3.5" />
                                Delete Record
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Time Adjustment Dialog */}
      <Dialog
        open={Boolean(activeTimeEditEmp)}
        onOpenChange={(open) => {
          if (!open) setTimeEditId(null);
        }}
      >
        <DialogContent className="sm:max-w-xs">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold">
              Adjust Time — {activeTimeEditEmp?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-3 py-1">
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs">Check In</Label>
              <TimePicker value={editCheckIn} onChange={setEditCheckIn} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs">Check Out</Label>
              <TimePicker value={editCheckOut} onChange={setEditCheckOut} />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setTimeEditId(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                if (!activeTimeEditEmp) return;
                const inMin = parseHmToMinutes(editCheckIn);
                const outMin = parseHmToMinutes(editCheckOut);
                if (inMin !== null && outMin !== null && outMin < inMin) {
                  toast.add({
                    title: "Check-out time must be after check-in time.",
                    type: "error",
                  });
                  return;
                }
                void upsertAttendance(
                  activeTimeEditEmp,
                  {
                    checkInTime: editCheckIn,
                    checkOutTime: editCheckOut,
                  },
                  { autoStatusFromTimes: true },
                );
                setTimeEditId(null);
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Note Dialog */}
      <Dialog
        open={Boolean(activeNoteEmp)}
        onOpenChange={(open) => {
          if (!open) setNoteOpenId(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold">
              Note — {activeNoteEmp?.name}
            </DialogTitle>
          </DialogHeader>
          <Textarea
            rows={3}
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            placeholder="Write a remark or exception note..."
            className="text-xs"
          />
          <DialogFooter>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setNoteOpenId(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                if (!activeNoteEmp) return;
                void upsertAttendance(activeNoteEmp, { note: noteDraft });
                setNoteOpenId(null);
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
