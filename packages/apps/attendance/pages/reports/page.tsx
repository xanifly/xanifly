import { useMemo, useState } from "react";
import { Calendar as CalendarIcon, Download, Users } from "lucide-react";
import { useSync } from "xansync";
import { extractRelationId } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Button,
  Calendar,
  Card,
  CardContent,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Popover,
  PopoverContent,
  PopoverTrigger,
  SectionPageHeader,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "xanos/ui";
import { loadOrgStaff } from "@xanos/employees/lib";
import { AttendanceModel } from "../../db";
import {
  formatMinutesToHours,
  getCurrentYm,
  getInitials,
  getMonthDateRange,
} from "../../lib/attendanceUtils";

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split("-");
  const d = new Date(Number(y), Number(m) - 1, 1);
  if (Number.isNaN(d.getTime())) return ym;
  return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

function MonthPickerButton({
  value,
  onChange,
}: {
  value: string;
  onChange: (ym: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [y, m] = value.split("-");
  const selected = new Date(Number(y), Number(m) - 1, 1);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 gap-1.5 bg-card"
          />
        }
      >
        <CalendarIcon className="size-3.5 text-muted-foreground" />
        {formatMonthLabel(value)}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-auto p-0">
        <Calendar
          mode="month"
          selected={Number.isNaN(selected.getTime()) ? new Date() : selected}
          onSelect={(d) => {
            if (d) {
              onChange(
                `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
              );
              setOpen(false);
            }
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

export default function AttendanceReportsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? null;
  const [month, setMonth] = useState(() => getCurrentYm());

  const { start, end } = useMemo(() => getMonthDateRange(month), [month]);

  const state = useSync(async () => {
    if (!orgId) return { staff: [] as any[], rows: [] as any[] };
    const [staff, rows] = await Promise.all([
      loadOrgStaff(orgId, {
        branchId,
      }),
      AttendanceModel.find({
        where: {
          organization: orgId,
          ...(branchId ? { branch: branchId } : {}),
          date: { contains: `${month}-` },
        },
        limit: { take: 5000 },
      }).catch(() => []),
    ]);
    return {
      staff: staff.filter(
        (s) => s.status === "active" || s.status === "on_leave",
      ),
      rows: ((rows ?? []) as any[]).filter(
        (r) => String(r.date ?? "") >= start && String(r.date ?? "") <= end,
      ),
    };
  }, [orgId, branchId, start, end]);

  const summary = useMemo(() => {
    const staffList = state.data?.staff ?? [];
    const logs = state.data?.rows ?? [];

    const map = new Map<
      number,
      {
        employee: any;
        present: number;
        late: number;
        absent: number;
        leave: number;
        workMinutes: number;
        lateMinutes: number;
      }
    >();

    for (const s of staffList) {
      map.set(s.teamId, {
        employee: s,
        present: 0,
        late: 0,
        absent: 0,
        leave: 0,
        workMinutes: 0,
        lateMinutes: 0,
      });
    }

    for (const r of logs) {
      const empId = extractRelationId(r.employee);
      const entry = map.get(empId);
      if (!entry) continue;
      if (r.status === "present") entry.present += 1;
      else if (r.status === "late") entry.late += 1;
      else if (r.status === "absent") entry.absent += 1;
      else if (r.status === "leave") entry.leave += 1;
      entry.workMinutes += Number(r.workMinutes ?? 0);
      entry.lateMinutes += Number(r.lateMinutes ?? 0);
    }

    return Array.from(map.values()).map((row) => {
      const marked = row.present + row.late + row.absent + row.leave;
      const effective = row.present + row.late;
      const rate = marked > 0 ? Math.round((effective / marked) * 100) : 0;
      return { ...row, marked, rate };
    });
  }, [state.data]);

  const totals = useMemo(() => {
    let present = 0;
    let late = 0;
    let absent = 0;
    let leave = 0;
    let workMinutes = 0;
    let rateSum = 0;
    let rateCount = 0;
    for (const row of summary) {
      present += row.present;
      late += row.late;
      absent += row.absent;
      leave += row.leave;
      workMinutes += row.workMinutes;
      if (row.marked > 0) {
        rateSum += row.rate;
        rateCount += 1;
      }
    }
    return {
      present,
      late,
      absent,
      leave,
      workMinutes,
      avgRate: rateCount > 0 ? Math.round(rateSum / rateCount) : 0,
    };
  }, [summary]);

  const handleExportCsv = () => {
    const header = [
      "Employee",
      "Department",
      "Present",
      "Late",
      "Absent",
      "Leave",
      "Late Minutes",
      "Work Hours",
      "Attendance Rate (%)",
    ];
    const lines = summary.map((r) => [
      `"${String(r.employee.name ?? "").replace(/"/g, '""')}"`,
      `"${String(r.employee.departmentName ?? "").replace(/"/g, '""')}"`,
      r.present,
      r.late,
      r.absent,
      r.leave,
      r.lateMinutes,
      (r.workMinutes / 60).toFixed(2),
      r.rate,
    ]);
    const csv = [header.join(","), ...lines.map((l) => l.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-report-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!workspace) return null;
  const isLoading = state.isLoading && !state.data;

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Monthly Report"
        description={`Attendance summary and work hours for ${formatMonthLabel(month)}`}
        actions={
          <div className="flex items-center gap-2">
            <MonthPickerButton value={month} onChange={setMonth} />
            <Button
              size="sm"
              variant="outline"
              className="h-9"
              disabled={summary.length === 0}
              onClick={handleExportCsv}
            >
              <Download className="mr-1.5 size-4" />
              Export CSV
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Card className="py-3">
          <CardContent className="px-4 py-0">
            <div className="text-[11px] text-muted-foreground">Avg Rate</div>
            <div className="mt-1 font-mono text-xl font-bold">
              {isLoading ? <Skeleton className="h-6 w-12" /> : `${totals.avgRate}%`}
            </div>
          </CardContent>
        </Card>
        <Card className="py-3">
          <CardContent className="px-4 py-0">
            <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
              Present Days
            </div>
            <div className="mt-1 font-mono text-xl font-bold">
              {isLoading ? <Skeleton className="h-6 w-10" /> : totals.present}
            </div>
          </CardContent>
        </Card>
        <Card className="py-3">
          <CardContent className="px-4 py-0">
            <div className="text-[11px] text-amber-600 dark:text-amber-400">
              Late Days
            </div>
            <div className="mt-1 font-mono text-xl font-bold">
              {isLoading ? <Skeleton className="h-6 w-10" /> : totals.late}
            </div>
          </CardContent>
        </Card>
        <Card className="py-3">
          <CardContent className="px-4 py-0">
            <div className="text-[11px] text-rose-600 dark:text-rose-400">
              Absent Days
            </div>
            <div className="mt-1 font-mono text-xl font-bold">
              {isLoading ? <Skeleton className="h-6 w-10" /> : totals.absent}
            </div>
          </CardContent>
        </Card>
        <Card className="py-3">
          <CardContent className="px-4 py-0">
            <div className="text-[11px] text-muted-foreground">Total Hours</div>
            <div className="mt-1 font-mono text-xl font-bold">
              {isLoading ? (
                <Skeleton className="h-6 w-14" />
              ) : (
                formatMinutesToHours(totals.workMinutes)
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {isLoading ? (
        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead className="text-right">Present</TableHead>
                <TableHead className="text-right">Late</TableHead>
                <TableHead className="text-right">Absent</TableHead>
                <TableHead className="text-right">Leave</TableHead>
                <TableHead className="text-right">Hours</TableHead>
                <TableHead className="text-right">Rate</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[0, 1, 2, 3].map((i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-8 w-36" /></TableCell>
                  <TableCell><Skeleton className="ml-auto h-4 w-8" /></TableCell>
                  <TableCell><Skeleton className="ml-auto h-4 w-8" /></TableCell>
                  <TableCell><Skeleton className="ml-auto h-4 w-8" /></TableCell>
                  <TableCell><Skeleton className="ml-auto h-4 w-8" /></TableCell>
                  <TableCell><Skeleton className="ml-auto h-4 w-12" /></TableCell>
                  <TableCell><Skeleton className="ml-auto h-4 w-10" /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : summary.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Users />
            </EmptyMedia>
            <EmptyTitle>No staff data</EmptyTitle>
            <EmptyDescription>
              Add active employees to view monthly attendance reports.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead className="text-right">Present</TableHead>
                <TableHead className="text-right">Late</TableHead>
                <TableHead className="text-right">Absent</TableHead>
                <TableHead className="text-right">Leave</TableHead>
                <TableHead className="text-right">Hours</TableHead>
                <TableHead className="text-right">Rate</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {summary.map((row) => (
                <TableRow key={row.employee.teamId}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <Avatar className="size-8 shrink-0 border">
                        {row.employee.avatar && (
                          <AvatarImage
                            src={row.employee.avatar}
                            alt={row.employee.name}
                          />
                        )}
                        <AvatarFallback className="text-xs font-semibold">
                          {getInitials(row.employee.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium">
                          {row.employee.name}
                        </div>
                        <div className="truncate text-[10px] text-muted-foreground">
                          {[
                            row.employee.designationTitle,
                            row.employee.departmentName,
                          ]
                            .filter(Boolean)
                            .join(" · ") || "Staff"}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs text-emerald-600 dark:text-emerald-400">
                    {row.present}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs text-amber-600 dark:text-amber-400">
                    {row.late}
                    {row.lateMinutes > 0 && (
                      <div className="text-[9px] text-muted-foreground">
                        +{row.lateMinutes}m
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs text-rose-600 dark:text-rose-400">
                    {row.absent}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs text-sky-600 dark:text-sky-400">
                    {row.leave}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs">
                    {formatMinutesToHours(row.workMinutes)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-semibold">
                    {row.marked > 0 ? `${row.rate}%` : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
