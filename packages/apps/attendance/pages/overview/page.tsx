import { useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarCheck,
  CalendarOff,
  CheckCircle2,
  Clock,
  Users,
  XCircle,
} from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
import { extractRelationId, orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  DateRangeFilter,
  makeDateRangePreset,
  type DateRangeValue,
} from "@xanos/inventory/date-range";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  Bar,
  BarChart,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardSparkline,
  CardTitle,
  CartesianGrid,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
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
  XAxis,
  YAxis,
  type ChartConfig,
} from "xanos/ui";
import { loadOrgStaff } from "@xanos/employees/lib";
import { AttendanceModel, type AttendanceStatus } from "../../db";
import {
  ATTENDANCE_STATUS_META,
  formatMinutesToHours,
  formatReadableDate,
  formatTime12h,
  getInitials,
  getTodayYmd,
} from "../../lib/attendanceUtils";

const TREND_CHART_CONFIG = {
  present: {
    label: "Present",
    color: "var(--chart-2)",
  },
  late: {
    label: "Late",
    color: "var(--chart-3)",
  },
  absent: {
    label: "Absent",
    color: "var(--chart-5)",
  },
  leave: {
    label: "Leave",
    color: "var(--chart-4)",
  },
} satisfies ChartConfig;

type ActivityTab = "all" | "present" | "late" | "absent" | "leave";

function formatShortDate(ymd: string): string {
  const parts = ymd.split("-").map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return ymd;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  if (Number.isNaN(d.getTime())) return ymd;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function listDatesBetween(from: string, to: string, maxDays = 62): string[] {
  if (!from || !to || from > to) return [];
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  if (!fy || !fm || !fd || !ty || !tm || !td) return [];
  const cur = new Date(fy, fm - 1, fd);
  const end = new Date(ty, tm - 1, td);
  const dates: string[] = [];
  while (cur <= end && dates.length < maxDays) {
    dates.push(
      `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, "0")}-${String(cur.getDate()).padStart(2, "0")}`,
    );
    cur.setDate(cur.getDate() + 1);
  }
  return dates;
}

function buildSparkline(values: number[], size = 10): number[] {
  if (values.length === 0) return [0, 0, 0, 0, 0, 0, 0, 0];
  if (values.length === 1) return [values[0]!, values[0]!];
  if (values.length <= size) return values;
  const out: number[] = [];
  const step = values.length / size;
  for (let i = 0; i < size; i++) {
    const start = Math.floor(i * step);
    const end = Math.max(start + 1, Math.floor((i + 1) * step));
    const slice = values.slice(start, end);
    out.push(slice.reduce((acc, v) => acc + v, 0));
  }
  return out;
}

export default function AttendanceOverviewPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? null;

  const [dateRange, setDateRange] = useState<DateRangeValue>(() =>
    makeDateRangePreset("30d"),
  );
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");
  const [activityTab, setActivityTab] = useState<ActivityTab>("all");

  const today = getTodayYmd();

  const state = useSync(async () => {
    if (!orgId) {
      return {
        staff: [] as any[],
        rows: [] as any[],
      };
    }

    const [staff, rowsRaw] = await Promise.all([
      loadOrgStaff(orgId, { branchId }),
      AttendanceModel.find({
        where: {
          organization: orgId,
          ...(branchId ? { branch: branchId } : {}),
        },
        limit: { take: 5000 },
      }).catch(() => []),
    ]);

    const activeStaff = staff.filter(
      (s) => s.status === "active" || s.status === "on_leave",
    );

    const from = dateRange.from;
    const to = dateRange.to;
    const filteredRows = ((rowsRaw ?? []) as any[]).filter((r) => {
      const d = String(r.date ?? "");
      if (from && d < from) return false;
      if (to && d > to) return false;
      return true;
    });

    return {
      staff: activeStaff,
      rows: filteredRows,
    };
  }, [orgId, branchId, dateRange.from, dateRange.to]);

  const isLoading = state.isLoading && !state.data;
  const allStaff = state.data?.staff ?? [];

  const departments = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of allStaff) {
      if (s.departmentName) {
        map.set(String(s.departmentName), String(s.departmentName));
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [allStaff]);

  const scopedStaff = useMemo(() => {
    if (departmentFilter === "all") return allStaff;
    return allStaff.filter((s) => s.departmentName === departmentFilter);
  }, [allStaff, departmentFilter]);

  const staffMap = useMemo(() => {
    const m = new Map<number, any>();
    for (const s of scopedStaff) m.set(s.teamId, s);
    return m;
  }, [scopedStaff]);

  const scopedRows = useMemo(() => {
    return (state.data?.rows ?? []).filter((r) =>
      staffMap.has(extractRelationId(r.employee)),
    );
  }, [state.data?.rows, staffMap]);

  const stats = useMemo(() => {
    let present = 0;
    let late = 0;
    let absent = 0;
    let leave = 0;
    let workMinutes = 0;
    let lateMinutes = 0;

    const byDate = new Map<
      string,
      {
        date: string;
        label: string;
        present: number;
        late: number;
        absent: number;
        leave: number;
      }
    >();

    for (const r of scopedRows) {
      const d = String(r.date ?? "");
      const bucket = byDate.get(d) ?? {
        date: d,
        label: formatShortDate(d),
        present: 0,
        late: 0,
        absent: 0,
        leave: 0,
      };
      if (r.status === "present") {
        present += 1;
        bucket.present += 1;
      } else if (r.status === "late") {
        late += 1;
        bucket.late += 1;
      } else if (r.status === "absent") {
        absent += 1;
        bucket.absent += 1;
      } else if (r.status === "leave") {
        leave += 1;
        bucket.leave += 1;
      }
      workMinutes += Number(r.workMinutes ?? 0);
      lateMinutes += Number(r.lateMinutes ?? 0);
      byDate.set(d, bucket);
    }

    // Build continuous daily series for charts/sparklines
    let dailySeries: {
      date: string;
      label: string;
      present: number;
      late: number;
      absent: number;
      leave: number;
    }[] = [];

    const from = dateRange.from;
    const to = dateRange.to;
    if (from && to) {
      const dates = listDatesBetween(from, to, 62);
      if (dates.length > 0) {
        dailySeries = dates.map(
          (d) =>
            byDate.get(d) ?? {
              date: d,
              label: formatShortDate(d),
              present: 0,
              late: 0,
              absent: 0,
              leave: 0,
            },
        );
      }
    }
    if (dailySeries.length === 0) {
      dailySeries = Array.from(byDate.values()).sort((a, b) =>
        a.date.localeCompare(b.date),
      );
    }

    const totalRecords = present + late + absent + leave;
    const attendanceRate =
      totalRecords > 0
        ? Math.round(((present + late) / totalRecords) * 100)
        : 0;

    return {
      totalStaff: scopedStaff.length,
      present,
      late,
      absent,
      leave,
      totalRecords,
      workMinutes,
      lateMinutes,
      attendanceRate,
      dailySeries,
      breakdown: [
        {
          key: "present" as AttendanceStatus,
          label: "Present",
          count: present,
          pct: totalRecords > 0 ? Math.round((present / totalRecords) * 100) : 0,
          barClass: "bg-emerald-500",
        },
        {
          key: "late" as AttendanceStatus,
          label: "Late",
          count: late,
          pct: totalRecords > 0 ? Math.round((late / totalRecords) * 100) : 0,
          barClass: "bg-amber-500",
        },
        {
          key: "absent" as AttendanceStatus,
          label: "Absent",
          count: absent,
          pct: totalRecords > 0 ? Math.round((absent / totalRecords) * 100) : 0,
          barClass: "bg-rose-500",
        },
        {
          key: "leave" as AttendanceStatus,
          label: "Leave",
          count: leave,
          pct: totalRecords > 0 ? Math.round((leave / totalRecords) * 100) : 0,
          barClass: "bg-sky-500",
        },
      ],
    };
  }, [scopedRows, scopedStaff.length, dateRange.from, dateRange.to]);

  const sparklines = useMemo(() => {
    const s = stats.dailySeries;
    return {
      staff: buildSparkline(s.map((d) => d.present + d.late + d.absent + d.leave)),
      present: buildSparkline(s.map((d) => d.present)),
      late: buildSparkline(s.map((d) => d.late)),
      absent: buildSparkline(s.map((d) => d.absent)),
      leave: buildSparkline(s.map((d) => d.leave)),
    };
  }, [stats.dailySeries]);

  const activityRows = useMemo(() => {
    const filtered =
      activityTab === "all"
        ? scopedRows
        : scopedRows.filter((r) => r.status === activityTab);

    return filtered
      .map((r) => {
        const emp = staffMap.get(extractRelationId(r.employee));
        if (!emp) return null;
        return {
          id: Number(r.id),
          date: String(r.date ?? ""),
          emp,
          status: (r.status || "present") as AttendanceStatus,
          checkInTime: String(r.checkInTime ?? ""),
          checkOutTime: String(r.checkOutTime ?? ""),
          workMinutes: Number(r.workMinutes ?? 0),
          lateMinutes: Number(r.lateMinutes ?? 0),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.checkInTime.localeCompare(a.checkInTime);
      })
      .slice(0, 12);
  }, [scopedRows, staffMap, activityTab]);

  if (!workspace) return null;
  const dailyLogHref = `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/attendance`;

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Attendance Overview"
        description={`Track attendance trends, punctuality, and daily activity for ${workspace.branch.name}`}
        actions={
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={() => navigate(dailyLogHref)}
          >
            Daily Log
            <ArrowRight className="size-3.5" />
          </Button>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter value={dateRange} onChange={setDateRange} />
          {departments.length > 0 && (
            <Select
              value={departmentFilter}
              onValueChange={(v) => setDepartmentFilter(v ?? "all")}
            >
              <SelectTrigger size="sm" className="w-[155px] bg-card">
                <SelectValue>
                  {departmentFilter === "all"
                    ? "All Departments"
                    : departmentFilter}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Departments</SelectItem>
                {departments.map((dept) => (
                  <SelectItem key={dept} value={dept}>
                    {dept}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </SectionPageHeader>

      {/* Band 1: 5 KPI Cards with Sparklines */}
      <div className="grid grid-cols-2 gap-3 sm:gap-3.5 lg:grid-cols-5">
        <Card className="relative gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]">
          <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Total Staff
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sky-500/12 text-sky-600 dark:text-sky-400 sm:size-8">
              <Users className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent className="relative z-10">
            {isLoading ? (
              <Skeleton className="h-6 w-14 sm:h-7 sm:w-16" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                {stats.totalStaff}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              {stats.attendanceRate}% attendance rate
            </p>
          </CardContent>
          {!isLoading && (
            <CardSparkline values={sparklines.staff} color="var(--chart-1)" />
          )}
        </Card>

        <Card
          role="button"
          tabIndex={0}
          onClick={() => setActivityTab("present")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setActivityTab("present");
            }
          }}
          className="relative cursor-pointer gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] transition-colors hover:ring-foreground/15 sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]"
        >
          <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Present
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 sm:size-8">
              <CheckCircle2 className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent className="relative z-10">
            {isLoading ? (
              <Skeleton className="h-6 w-14 sm:h-7 sm:w-16" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight text-emerald-600 dark:text-emerald-400 sm:text-xl">
                {stats.present}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              {stats.totalRecords > 0
                ? `${Math.round((stats.present / stats.totalRecords) * 100)}% of records`
                : "No records"}
            </p>
          </CardContent>
          {!isLoading && (
            <CardSparkline values={sparklines.present} color="var(--chart-2)" />
          )}
        </Card>

        <Card
          role="button"
          tabIndex={0}
          onClick={() => setActivityTab("late")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setActivityTab("late");
            }
          }}
          className="relative cursor-pointer gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] transition-colors hover:ring-foreground/15 sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]"
        >
          <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Late
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-500/12 text-amber-600 dark:text-amber-400 sm:size-8">
              <Clock className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent className="relative z-10">
            {isLoading ? (
              <Skeleton className="h-6 w-14 sm:h-7 sm:w-16" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight text-amber-600 dark:text-amber-400 sm:text-xl">
                {stats.late}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              {formatMinutesToHours(stats.lateMinutes)} total late
            </p>
          </CardContent>
          {!isLoading && (
            <CardSparkline values={sparklines.late} color="var(--chart-3)" />
          )}
        </Card>

        <Card
          role="button"
          tabIndex={0}
          onClick={() => setActivityTab("absent")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setActivityTab("absent");
            }
          }}
          className="relative cursor-pointer gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] transition-colors hover:ring-foreground/15 sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]"
        >
          <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Absent
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-400 sm:size-8">
              <XCircle className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent className="relative z-10">
            {isLoading ? (
              <Skeleton className="h-6 w-14 sm:h-7 sm:w-16" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight text-rose-600 dark:text-rose-400 sm:text-xl">
                {stats.absent}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              {stats.totalRecords > 0
                ? `${Math.round((stats.absent / stats.totalRecords) * 100)}% of records`
                : "No records"}
            </p>
          </CardContent>
          {!isLoading && (
            <CardSparkline values={sparklines.absent} color="var(--chart-5)" />
          )}
        </Card>

        <Card
          role="button"
          tabIndex={0}
          onClick={() => setActivityTab("leave")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setActivityTab("leave");
            }
          }}
          className="relative col-span-2 cursor-pointer gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] transition-colors hover:ring-foreground/15 sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)] lg:col-span-1"
        >
          <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              On Leave
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-violet-500/12 text-violet-600 dark:text-violet-400 sm:size-8">
              <CalendarOff className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent className="relative z-10">
            {isLoading ? (
              <Skeleton className="h-6 w-14 sm:h-7 sm:w-16" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight text-violet-600 dark:text-violet-400 sm:text-xl">
                {stats.leave}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              {formatMinutesToHours(stats.workMinutes)} logged
            </p>
          </CardContent>
          {!isLoading && (
            <CardSparkline values={sparklines.leave} color="var(--chart-4)" />
          )}
        </Card>
      </div>

      {/* Band 2: Daily Trend Chart (7) + Status Breakdown (5) */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">
              Daily Attendance Trend
            </CardTitle>
            <CardDescription className="text-xs">
              {dateRange.from && dateRange.to
                ? `${formatReadableDate(dateRange.from)} – ${formatReadableDate(dateRange.to)}`
                : "All recorded dates"}
              {stats.dailySeries.length > 31 ? " (latest 31 days)" : ""}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-[240px] w-full rounded-lg" />
            ) : stats.dailySeries.length === 0 ? (
              <div className="flex h-[240px] items-center justify-center text-sm text-muted-foreground">
                No attendance data for this range.
              </div>
            ) : (
              <ChartContainer
                config={TREND_CHART_CONFIG}
                className="h-[240px] w-full"
              >
                <BarChart data={stats.dailySeries.slice(-31)}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    fontSize={11}
                    minTickGap={16}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                    fontSize={11}
                    width={28}
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Bar
                    dataKey="present"
                    stackId="a"
                    fill="var(--color-present)"
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="late"
                    stackId="a"
                    fill="var(--color-late)"
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="leave"
                    stackId="a"
                    fill="var(--color-leave)"
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="absent"
                    stackId="a"
                    fill="var(--color-absent)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <Card className="flex flex-col lg:col-span-5">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">
              Status Breakdown
            </CardTitle>
            <CardDescription className="text-xs">
              Distribution across {stats.totalRecords} logged entries
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col justify-between gap-4">
            <div className="space-y-3.5">
              {stats.breakdown.map((item) => (
                <div key={item.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">{item.label}</span>
                    <span className="font-mono text-muted-foreground">
                      {item.count} ({item.pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full transition-all ${item.barClass}`}
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 border-t pt-3.5">
              <div className="rounded-lg bg-muted/40 p-2.5">
                <div className="text-[11px] text-muted-foreground">
                  Total Work Hours
                </div>
                <div className="mt-0.5 font-mono text-sm font-semibold">
                  {formatMinutesToHours(stats.workMinutes)}
                </div>
              </div>
              <div className="rounded-lg bg-muted/40 p-2.5">
                <div className="text-[11px] text-muted-foreground">
                  Attendance Rate
                </div>
                <div className="mt-0.5 font-mono text-sm font-semibold">
                  {stats.attendanceRate}%
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Band 3: Recent Activity Table */}
      <Card className="gap-0 overflow-hidden pb-0">
        <CardHeader className="flex flex-col gap-3 border-b pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-sm font-medium">
              Recent Activity
            </CardTitle>
            <CardDescription className="text-xs">
              Latest attendance records matching the current filters
            </CardDescription>
          </div>
          <Tabs
            value={activityTab}
            onValueChange={(v) => setActivityTab((v as ActivityTab) || "all")}
          >
            <TabsList variant="line">
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="present">Present</TabsTrigger>
              <TabsTrigger value="late">Late</TabsTrigger>
              <TabsTrigger value="absent">Absent</TabsTrigger>
              <TabsTrigger value="leave">Leave</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-3 p-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="size-8 rounded-full" />
                  <Skeleton className="h-4 flex-1" />
                  <Skeleton className="h-4 w-20" />
                </div>
              ))}
            </div>
          ) : activityRows.length === 0 ? (
            <Empty className="border-0 py-10">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <CalendarCheck />
                </EmptyMedia>
                <EmptyTitle>No matching records</EmptyTitle>
                <EmptyDescription>
                  Try adjusting the date range, department, or status filter.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Employee</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Check In</TableHead>
                  <TableHead>Check Out</TableHead>
                  <TableHead>Hours</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activityRows.map((item) => {
                  const meta =
                    ATTENDANCE_STATUS_META[item.status] ??
                    ATTENDANCE_STATUS_META.present;
                  return (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <Avatar className="size-8">
                            {item.emp.avatar ? (
                              <AvatarImage
                                src={item.emp.avatar}
                                alt={item.emp.name}
                              />
                            ) : null}
                            <AvatarFallback className="text-[11px]">
                              {getInitials(item.emp.name)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium">
                              {item.emp.name}
                            </div>
                            <div className="truncate text-xs text-muted-foreground">
                              {item.emp.departmentName ||
                                item.emp.designationTitle ||
                                "Staff"}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {item.date === today
                          ? "Today"
                          : formatShortDate(item.date)}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {item.checkInTime
                          ? formatTime12h(item.checkInTime)
                          : "—"}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {item.checkOutTime
                          ? formatTime12h(item.checkOutTime)
                          : "—"}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {item.workMinutes > 0
                          ? formatMinutesToHours(item.workMinutes)
                          : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant="outline" className={meta.badgeClass}>
                          {meta.label}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
