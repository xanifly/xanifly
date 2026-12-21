import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Banknote,
  Briefcase,
  CalendarCheck,
  CalendarOff,
  Check,
  CheckSquare,
  FileWarning,
  GraduationCap,
  Plus,
  Receipt,
  Users,
  X,
} from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
import { Drawer, extractRelationId, orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Alert,
  AlertDescription,
  Badge,
  Bar,
  BarChart,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CartesianGrid,
  Cell,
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
  Pie,
  PieChart,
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
  toast,
  XAxis,
  YAxis,
  type ChartConfig,
} from "xanos/ui";
import {
  HrmAttendanceModel,
  HrmDocumentModel,
  HrmEmployeeModel,
  HrmExpenseClaimModel,
  HrmJobModel,
  HrmLeaveModel,
  HrmLifecycleTaskModel,
  HrmPayrollModel,
  HrmTrainingModel,
  type AttendanceStatus,
  type EmployeeStatus,
  type ExpenseClaimStatus,
  type LeaveStatus,
} from "../db";
import { hrmPermission } from "../permission";

const DEPT_CHART_CONFIG = {
  staff: {
    label: "Staff",
    color: "var(--chart-1)",
  },
  payroll: {
    label: "Base Payroll (K)",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig;

const ATTENDANCE_CHART_CONFIG = {
  present: {
    label: "Present",
    color: "var(--chart-2)",
  },
  late: {
    label: "Late",
    color: "var(--chart-3)",
  },
  leave: {
    label: "On Leave",
    color: "var(--chart-1)",
  },
  absent: {
    label: "Absent",
    color: "var(--chart-5)",
  },
  unmarked: {
    label: "Unmarked",
    color: "var(--muted-foreground)",
  },
} satisfies ChartConfig;

type OverviewTab = "leaves" | "expenses" | "attendance" | "lifecycle" | "jobs";

function getTodayYmd(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function getCurrentMonth(): string {
  return getTodayYmd().slice(0, 7);
}

function formatMoney(amount: number, currency: string): string {
  return `${currency} ${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatShortDate(ymd: string): string {
  if (!ymd) return "—";
  const d = new Date(`${ymd}T00:00:00`);
  if (Number.isNaN(d.getTime())) return ymd;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function HrmOverviewPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const activeBranchId = workspace?.branch.id ?? 0;
  const isOwner = Boolean(workspace?.org.isOwner);
  const currency = workspace?.org.currency ?? "BDT";
  const canManage = hrmPermission.has("manage");

  const today = useMemo(() => getTodayYmd(), []);
  const currentMonth = useMemo(() => getCurrentMonth(), []);

  const [branchFilter, setBranchFilter] = useState<string>(
    activeBranchId ? String(activeBranchId) : "all",
  );
  const [activityTab, setActivityTab] = useState<OverviewTab>("leaves");
  const tableSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (activeBranchId && branchFilter === "all" && !isOwner) {
      setBranchFilter(String(activeBranchId));
    }
  }, [activeBranchId, isOwner, branchFilter]);

  const selectedBranchId =
    branchFilter !== "all" ? Number(branchFilter) : null;

  const jumpToTab = (tab: OverviewTab) => {
    setActivityTab(tab);
    tableSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  };

  const state = useSync(async () => {
    if (!orgId) {
      return {
        employees: [] as any[],
        attendance: [] as any[],
        leaves: [] as any[],
        payrolls: [] as any[],
        expenses: [] as any[],
        lifecycle: [] as any[],
        jobs: [] as any[],
        documents: [] as any[],
        trainings: [] as any[],
      };
    }

    const baseWhere: Record<string, any> = { organization: orgId };
    if (selectedBranchId) baseWhere.branch = selectedBranchId;

    const [
      employees,
      attendance,
      leaves,
      payrolls,
      expenses,
      lifecycle,
      jobs,
      documents,
      trainings,
    ] = await Promise.all([
      HrmEmployeeModel.find({ where: baseWhere, order: { name: "asc" } }),
      HrmAttendanceModel.find({
        where: { ...baseWhere, date: today },
      }),
      HrmLeaveModel.find({
        where: baseWhere,
        order: { createdAt: "desc" },
        limit: { take: 100 },
      }),
      HrmPayrollModel.find({
        where: { ...baseWhere, month: currentMonth },
      }),
      HrmExpenseClaimModel.find({
        where: baseWhere,
        order: { createdAt: "desc" },
        limit: { take: 100 },
      }),
      HrmLifecycleTaskModel.find({
        where: { organization: orgId },
        order: { createdAt: "desc" },
        limit: { take: 100 },
      }),
      HrmJobModel.find({
        where: { organization: orgId },
        order: { createdAt: "desc" },
        limit: { take: 50 },
      }),
      HrmDocumentModel.find({
        where: { organization: orgId },
        limit: { take: 200 },
      }),
      HrmTrainingModel.find({
        where: { organization: orgId },
        limit: { take: 50 },
      }),
    ]);

    return {
      employees,
      attendance,
      leaves,
      payrolls,
      expenses,
      lifecycle,
      jobs,
      documents,
      trainings,
    };
  }, [orgId, selectedBranchId, today, currentMonth]);

  const data = state.data;
  const isLoading = state.isLoading && !data;

  const branchMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const b of workspace?.branches ?? []) {
      map.set(Number(b.id), b.name);
    }
    return map;
  }, [workspace?.branches]);

  const stats = useMemo(() => {
    const employees = data?.employees ?? [];
    const attendance = data?.attendance ?? [];
    const leaves = data?.leaves ?? [];
    const payrolls = data?.payrolls ?? [];
    const expenses = data?.expenses ?? [];
    const lifecycle = data?.lifecycle ?? [];
    const jobs = data?.jobs ?? [];
    const documents = data?.documents ?? [];
    const trainings = data?.trainings ?? [];

    const employeeMap = new Map<number, { name: string; roleTitle: string; department: string | null }>();
    let activeCount = 0;
    let onLeaveCount = 0;
    let terminatedCount = 0;
    let monthlyBasePayroll = 0;

    const deptAgg = new Map<string, { staff: number; payroll: number }>();

    for (const emp of employees) {
      const id = Number(emp.id);
      const status = (emp.status ?? "active") as EmployeeStatus;
      const salary = Number(emp.baseSalary ?? 0);
      const dept = typeof emp.department === "string" && emp.department.trim() ? emp.department.trim() : "General";

      employeeMap.set(id, {
        name: String(emp.name ?? "Unknown"),
        roleTitle: String(emp.roleTitle ?? "Staff"),
        department: typeof emp.department === "string" ? emp.department : null,
      });

      if (status === "active") {
        activeCount++;
        monthlyBasePayroll += salary;
      } else if (status === "on_leave") {
        onLeaveCount++;
        monthlyBasePayroll += salary;
      } else {
        terminatedCount++;
      }

      if (status !== "terminated") {
        const cur = deptAgg.get(dept) ?? { staff: 0, payroll: 0 };
        cur.staff += 1;
        cur.payroll += salary;
        deptAgg.set(dept, cur);
      }
    }

    // Today's attendance breakdown
    let presentCount = 0;
    let lateCount = 0;
    let absentCount = 0;
    let attLeaveCount = 0;
    const markedEmpIds = new Set<number>();

    for (const rec of attendance) {
      const empId = extractRelationId(rec.employee);
      if (empId > 0) markedEmpIds.add(empId);
      const st = rec.status as AttendanceStatus;
      if (st === "present") presentCount++;
      else if (st === "late") lateCount++;
      else if (st === "absent") absentCount++;
      else if (st === "leave") attLeaveCount++;
    }

    const activeTotal = activeCount + onLeaveCount;
    const markedTotal = attendance.length;
    const unmarkedCount = Math.max(0, activeTotal - markedEmpIds.size);
    const attendanceRate =
      activeTotal > 0
        ? Math.round(((presentCount + lateCount) / activeTotal) * 100)
        : 0;

    const attendanceChartData = [
      { status: "present", label: "Present", count: presentCount, fill: "var(--color-present)" },
      { status: "late", label: "Late", count: lateCount, fill: "var(--color-late)" },
      { status: "leave", label: "On Leave", count: attLeaveCount, fill: "var(--color-leave)" },
      { status: "absent", label: "Absent", count: absentCount, fill: "var(--color-absent)" },
      { status: "unmarked", label: "Unmarked", count: unmarkedCount, fill: "var(--color-unmarked)" },
    ].filter((d) => d.count > 0);

    const deptChartData = Array.from(deptAgg.entries())
      .map(([department, vals]) => ({
        department: department.length > 13 ? `${department.slice(0, 12)}…` : department,
        staff: vals.staff,
        payroll: Number((vals.payroll / 1000).toFixed(1)),
      }))
      .sort((a, b) => b.staff - a.staff || b.payroll - a.payroll)
      .slice(0, 6);

    // Leaves
    const pendingLeaves = leaves.filter((l: any) => (l.status as LeaveStatus) === "pending");
    const approvedLeaves = leaves.filter((l: any) => (l.status as LeaveStatus) === "approved");

    // Payroll this month
    const payrollGeneratedTotal = payrolls.reduce(
      (sum: number, p: any) => sum + Number(p.netAmount ?? 0),
      0,
    );
    const payrollPaidCount = payrolls.filter((p: any) => p.status === "paid").length;

    // Expenses
    const pendingExpenses = expenses.filter(
      (e: any) => (e.status as ExpenseClaimStatus) === "pending",
    );
    const pendingExpenseTotal = pendingExpenses.reduce(
      (sum: number, e: any) => sum + Number(e.amount ?? 0),
      0,
    );

    // Lifecycle tasks (scoped by employee if branch selected)
    const pendingLifecycle = lifecycle.filter((t: any) => {
      if (t.status === "completed") return false;
      if (!selectedBranchId) return true;
      return employeeMap.has(extractRelationId(t.employee));
    });

    // Jobs
    const openJobs = jobs.filter((j: any) => j.status === "open");
    const openPositions = openJobs.reduce(
      (sum: number, j: any) => sum + Number(j.openings ?? 0),
      0,
    );

    // Documents expiring within 30 days
    const nowMs = new Date(`${today}T00:00:00`).getTime();
    const soonMs = nowMs + 30 * 86_400_000;
    const expiringDocsCount = documents.filter((doc: any) => {
      if (selectedBranchId && !employeeMap.has(extractRelationId(doc.employee))) {
        return false;
      }
      if (!doc.expiresAt) return false;
      const expMs = new Date(`${doc.expiresAt}T00:00:00`).getTime();
      return !Number.isNaN(expMs) && expMs <= soonMs;
    }).length;

    // Active trainings
    const activeTrainingsCount = trainings.filter(
      (t: any) => t.status === "scheduled" || t.status === "in_progress",
    ).length;

    return {
      employeeMap,
      totalStaff: employees.length,
      activeCount,
      onLeaveCount,
      terminatedCount,
      activeTotal,
      monthlyBasePayroll,
      presentCount,
      lateCount,
      absentCount,
      attLeaveCount,
      markedTotal,
      unmarkedCount,
      attendanceRate,
      attendanceChartData,
      deptChartData,
      pendingLeaves,
      approvedLeavesCount: approvedLeaves.length,
      payrollCount: payrolls.length,
      payrollPaidCount,
      payrollGeneratedTotal,
      pendingExpenses,
      pendingExpenseTotal,
      pendingLifecycle,
      openJobs,
      openPositions,
      expiringDocsCount,
      activeTrainingsCount,
      attendanceRows: attendance,
    };
  }, [data, selectedBranchId, today]);

  const handleLeaveStatus = async (id: number, status: LeaveStatus) => {
    try {
      await HrmLeaveModel.update({ where: { id }, data: { status } });
      toast.add({
        title: `Leave ${status === "approved" ? "approved" : "rejected"}.`,
        type: "success",
      });
      await state.reload();
    } catch {
      toast.add({ title: "Failed to update leave.", type: "error" });
    }
  };

  const handleApproveExpense = async (id: number) => {
    try {
      await HrmExpenseClaimModel.update({
        where: { id },
        data: { status: "approved" },
      });
      toast.add({ title: "Expense claim approved.", type: "success" });
      await state.reload();
    } catch {
      toast.add({ title: "Failed to approve claim.", type: "error" });
    }
  };

  if (!workspace) return null;
  const { org, branch } = workspace;
  const baseHref = `${orgBranchHref(org.oid, branch.bid)}/hrm`;
  const scopeLabel = selectedBranchId
    ? (branchMap.get(selectedBranchId) ?? branch.name)
    : "All Branches";
  const todayLabel = new Date(`${today}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const tabMoreHref =
    activityTab === "leaves"
      ? `${baseHref}/leaves`
      : activityTab === "expenses"
        ? `${baseHref}/expenses`
        : activityTab === "attendance"
          ? `${baseHref}/attendance`
          : activityTab === "lifecycle"
            ? `${baseHref}/lifecycle`
            : `${baseHref}/recruitment`;

  const tabMoreLabel =
    activityTab === "leaves"
      ? "Manage Leaves"
      : activityTab === "expenses"
        ? "All Expense Claims"
        : activityTab === "attendance"
          ? "Attendance Board"
          : activityTab === "lifecycle"
            ? "All Checklists"
            : "Recruitment Board";

  return (
    <div className="flex flex-col gap-6">
      {/* Header + Branch Filter + Quick Actions */}
      <SectionPageHeader
        title="HRM Overview"
        description={
          <>
            {scopeLabel} · {todayLabel}
          </>
        }
        actions={
          canManage ? (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                responsiveIcon
                aria-label="Mark Attendance"
                title="Mark Attendance"
                onClick={() => navigate(`${baseHref}/attendance`)}
              >
                <CalendarCheck data-icon="inline-start" />
                <span className="hidden sm:inline">Attendance</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                responsiveIcon
                aria-label="New Leave"
                title="New Leave"
                onClick={() =>
                  Drawer.open(
                    "hrm:leave",
                    { item: null },
                    { onSuccess: () => void state.reload() },
                  )
                }
              >
                <CalendarOff data-icon="inline-start" />
                <span className="hidden sm:inline">New Leave</span>
              </Button>
              <Button
                type="button"
                size="sm"
                responsiveIcon
                aria-label="Add Employee"
                title="Add Employee"
                onClick={() =>
                  Drawer.open(
                    "hrm:employee",
                    { employee: null },
                    {
                      title: "Add Employee",
                      onSuccess: () => void state.reload(),
                    },
                  )
                }
              >
                <Plus data-icon="inline-start" />
                <span className="hidden sm:inline">Add Employee</span>
              </Button>
            </>
          ) : undefined
        }
      >
        {isOwner && workspace.branches.length > 1 && (
          <Select
            value={branchFilter}
            onValueChange={(v) => setBranchFilter(v ?? "all")}
          >
            <SelectTrigger size="sm" className="w-[140px] bg-card sm:w-40">
              <SelectValue>
                {branchFilter === "all"
                  ? "All Branches"
                  : (branchMap.get(Number(branchFilter)) ?? "Branch")}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Branches</SelectItem>
              {workspace.branches.map((b) => (
                <SelectItem key={b.id} value={String(b.id)}>
                  {b.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </SectionPageHeader>

      {!isLoading && stats.totalStaff === 0 && (
        <Alert>
          <Users />
          <AlertDescription>
            No employees added yet. Click <strong>Add Employee</strong> to add
            staff or link existing team members and start tracking attendance &amp;
            payroll.
          </AlertDescription>
        </Alert>
      )}

      {/* Section 1: 6 Core KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-3.5 lg:grid-cols-3 2xl:grid-cols-6">
        <Card className="relative gap-1.5 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:[--card-spacing:--spacing(5)]">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Total Staff
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-500/10 text-slate-600 dark:text-slate-300 sm:size-8">
              <Users className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-6 w-16 sm:h-7 sm:w-20" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                {stats.activeTotal}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              {stats.activeCount} active · {stats.onLeaveCount} on leave
            </p>
          </CardContent>
        </Card>

        <Card
          className="relative cursor-pointer gap-1.5 transition-colors hover:bg-muted/30 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:[--card-spacing:--spacing(5)]"
          onClick={() => jumpToTab("attendance")}
        >
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Present Today
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 sm:size-8">
              <CalendarCheck className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-6 w-16 sm:h-7 sm:w-20" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                {stats.presentCount + stats.lateCount}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              {stats.attendanceRate}% rate · {stats.lateCount} late
            </p>
          </CardContent>
        </Card>

        <Card
          className="relative cursor-pointer gap-1.5 transition-colors hover:bg-muted/30 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:[--card-spacing:--spacing(5)]"
          onClick={() => jumpToTab("leaves")}
        >
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Pending Leaves
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-500/12 text-amber-600 dark:text-amber-400 sm:size-8">
              <CalendarOff className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-6 w-16 sm:h-7 sm:w-20" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                {stats.pendingLeaves.length}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              {stats.approvedLeavesCount} approved total
            </p>
          </CardContent>
        </Card>

        <Card
          className="relative cursor-pointer gap-1.5 transition-colors hover:bg-muted/30 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:[--card-spacing:--spacing(5)]"
          onClick={() => navigate(`${baseHref}/payroll`)}
        >
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Monthly Payroll
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-violet-500/12 text-violet-600 dark:text-violet-400 sm:size-8">
              <Banknote className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-6 w-20 sm:h-7 sm:w-24" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                {formatMoney(
                  stats.payrollGeneratedTotal > 0
                    ? stats.payrollGeneratedTotal
                    : stats.monthlyBasePayroll,
                  currency,
                )}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              {stats.payrollCount > 0
                ? `${stats.payrollPaidCount}/${stats.payrollCount} slips paid`
                : "Estimated base salary"}
            </p>
          </CardContent>
        </Card>

        <Card
          className="relative cursor-pointer gap-1.5 transition-colors hover:bg-muted/30 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:[--card-spacing:--spacing(5)]"
          onClick={() => jumpToTab("expenses")}
        >
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Pending Expenses
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-400 sm:size-8">
              <Receipt className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-6 w-20 sm:h-7 sm:w-24" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                {formatMoney(stats.pendingExpenseTotal, currency)}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              {stats.pendingExpenses.length} claim
              {stats.pendingExpenses.length === 1 ? "" : "s"} awaiting review
            </p>
          </CardContent>
        </Card>

        <Card
          className="relative cursor-pointer gap-1.5 transition-colors hover:bg-muted/30 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:[--card-spacing:--spacing(5)]"
          onClick={() => jumpToTab("jobs")}
        >
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Open Positions
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sky-500/12 text-sky-600 dark:text-sky-400 sm:size-8">
              <Briefcase className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-6 w-16 sm:h-7 sm:w-20" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                {stats.openPositions}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              Across {stats.openJobs.length} job posting
              {stats.openJobs.length === 1 ? "" : "s"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Section 2: Quick Operational Indicators */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card
          className="cursor-pointer py-0 transition-colors hover:bg-muted/30"
          onClick={() => jumpToTab("lifecycle")}
        >
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <CheckSquare className="size-4" />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] text-muted-foreground">
                Onboarding / Exit
              </div>
              <div className="font-mono text-lg font-semibold leading-tight">
                {stats.pendingLifecycle.length}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card
          className="cursor-pointer py-0 transition-colors hover:bg-muted/30"
          onClick={() => navigate(`${baseHref}/documents`)}
        >
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <FileWarning className="size-4" />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] text-muted-foreground">
                Docs Expiring (30d)
              </div>
              <div className="font-mono text-lg font-semibold leading-tight">
                {stats.expiringDocsCount}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card
          className="cursor-pointer py-0 transition-colors hover:bg-muted/30"
          onClick={() => navigate(`${baseHref}/training`)}
        >
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <GraduationCap className="size-4" />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] text-muted-foreground">
                Active Trainings
              </div>
              <div className="font-mono text-lg font-semibold leading-tight">
                {stats.activeTrainingsCount}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card
          className="cursor-pointer py-0 transition-colors hover:bg-muted/30"
          onClick={() => jumpToTab("attendance")}
        >
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400">
              <CalendarOff className="size-4" />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] text-muted-foreground">
                Absent / Unmarked
              </div>
              <div className="font-mono text-lg font-semibold leading-tight">
                {stats.absentCount} / {stats.unmarkedCount}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Section 3: Charts Row */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">
              Departments — Headcount &amp; Payroll
            </CardTitle>
            <CardDescription className="text-xs">
              Active staff count and base salary (in thousands) across top
              departments
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-[260px] w-full" />
            ) : stats.deptChartData.length === 0 ? (
              <Empty className="py-12">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Users />
                  </EmptyMedia>
                  <EmptyTitle>No department data</EmptyTitle>
                  <EmptyDescription>
                    Add employees with departments to see distribution.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <ChartContainer
                config={DEPT_CHART_CONFIG}
                className="h-[260px] w-full"
              >
                <BarChart data={stats.deptChartData} margin={{ top: 8, left: -12, right: 8 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="department"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11 }}
                  />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Bar
                    dataKey="staff"
                    fill="var(--color-staff)"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="payroll"
                    fill="var(--color-payroll)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">
              Today&apos;s Attendance Health
            </CardTitle>
            <CardDescription className="text-xs">
              {stats.markedTotal} of {stats.activeTotal} staff marked today
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-[260px] w-full" />
            ) : stats.attendanceChartData.length === 0 ? (
              <Empty className="py-12">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <CalendarCheck />
                  </EmptyMedia>
                  <EmptyTitle>No attendance yet</EmptyTitle>
                  <EmptyDescription>
                    Mark daily attendance to visualize workforce presence.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <ChartContainer
                config={ATTENDANCE_CHART_CONFIG}
                className="mx-auto h-[260px] w-full"
              >
                <PieChart>
                  <ChartTooltip content={<ChartTooltipContent nameKey="label" />} />
                  <Pie
                    data={stats.attendanceChartData}
                    dataKey="count"
                    nameKey="label"
                    innerRadius={58}
                    outerRadius={92}
                    paddingAngle={2}
                  >
                    {stats.attendanceChartData.map((entry) => (
                      <Cell key={entry.status} fill={entry.fill} />
                    ))}
                  </Pie>
                  <ChartLegend content={<ChartLegendContent nameKey="status" />} />
                </PieChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Section 4: Tabbed Activity Card */}
      <div ref={tableSectionRef}>
        <Card className="gap-0 overflow-hidden py-0">
          <div className="flex flex-col gap-2 border-b px-4 pt-3 sm:flex-row sm:items-center sm:justify-between">
            <Tabs
              value={activityTab}
              onValueChange={(v) => setActivityTab((v as OverviewTab) || "leaves")}
            >
              <TabsList variant="line" className="h-auto flex-wrap justify-start gap-2">
                <TabsTrigger value="leaves" className="pb-2.5 text-xs">
                  Pending Leaves
                  {stats.pendingLeaves.length > 0 && (
                    <Badge variant="secondary" className="ml-1.5 h-4 px-1.5 text-[10px]">
                      {stats.pendingLeaves.length}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="expenses" className="pb-2.5 text-xs">
                  Expense Claims
                  {stats.pendingExpenses.length > 0 && (
                    <Badge variant="secondary" className="ml-1.5 h-4 px-1.5 text-[10px]">
                      {stats.pendingExpenses.length}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="attendance" className="pb-2.5 text-xs">
                  Today&apos;s Log
                </TabsTrigger>
                <TabsTrigger value="lifecycle" className="pb-2.5 text-xs">
                  Checklists
                  {stats.pendingLifecycle.length > 0 && (
                    <Badge variant="secondary" className="ml-1.5 h-4 px-1.5 text-[10px]">
                      {stats.pendingLifecycle.length}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="jobs" className="pb-2.5 text-xs">
                  Open Jobs
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="mb-2 self-start sm:mb-1.5 sm:self-auto"
              onClick={() => navigate(tabMoreHref)}
            >
              {tabMoreLabel}
              <ArrowRight className="ml-1 size-3.5" />
            </Button>
          </div>

          {activityTab === "leaves" && (
            stats.pendingLeaves.length === 0 ? (
              <Empty className="py-12">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <CalendarOff />
                  </EmptyMedia>
                  <EmptyTitle>No pending leave requests</EmptyTitle>
                  <EmptyDescription>
                    You&apos;re all caught up on leave approvals.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Dates</TableHead>
                    <TableHead className="text-right">Days</TableHead>
                    {canManage && <TableHead className="w-28 text-right">Action</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stats.pendingLeaves.slice(0, 8).map((leave: any) => {
                    const emp = stats.employeeMap.get(extractRelationId(leave.employee));
                    return (
                      <TableRow key={leave.id}>
                        <TableCell>
                          <div className="text-xs font-medium">{emp?.name ?? "Employee"}</div>
                          {leave.reason && (
                            <div className="max-w-[240px] truncate text-[11px] text-muted-foreground">
                              {leave.reason}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[10px] capitalize">
                            {leave.type}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {formatShortDate(leave.startDate)} – {formatShortDate(leave.endDate)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs">
                          {leave.days}
                        </TableCell>
                        {canManage && (
                          <TableCell className="text-right">
                            <div className="inline-flex gap-1">
                              <Button
                                size="icon-xs"
                                variant="ghost"
                                className="text-emerald-600 hover:bg-emerald-500/10 hover:text-emerald-600"
                                title="Approve"
                                onClick={() => void handleLeaveStatus(Number(leave.id), "approved")}
                              >
                                <Check className="size-3.5" />
                              </Button>
                              <Button
                                size="icon-xs"
                                variant="ghost"
                                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                title="Reject"
                                onClick={() => void handleLeaveStatus(Number(leave.id), "rejected")}
                              >
                                <X className="size-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )
          )}

          {activityTab === "expenses" && (
            stats.pendingExpenses.length === 0 ? (
              <Empty className="py-12">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Receipt />
                  </EmptyMedia>
                  <EmptyTitle>No pending expense claims</EmptyTitle>
                  <EmptyDescription>
                    Submitted staff reimbursements will show up here.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Claim</TableHead>
                    <TableHead>Employee</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    {canManage && <TableHead className="w-24 text-right">Action</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stats.pendingExpenses.slice(0, 8).map((exp: any) => {
                    const emp = stats.employeeMap.get(extractRelationId(exp.employee));
                    return (
                      <TableRow key={exp.id}>
                        <TableCell className="text-xs font-medium">{exp.title}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {emp?.name ?? "Employee"}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[10px]">
                            {exp.category || "General"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {formatShortDate(exp.date)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs font-semibold">
                          {formatMoney(Number(exp.amount ?? 0), currency)}
                        </TableCell>
                        {canManage && (
                          <TableCell className="text-right">
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() => void handleApproveExpense(Number(exp.id))}
                            >
                              Approve
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )
          )}

          {activityTab === "attendance" && (
            stats.attendanceRows.length === 0 ? (
              <Empty className="py-12">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <CalendarCheck />
                  </EmptyMedia>
                  <EmptyTitle>No attendance marked today</EmptyTitle>
                  <EmptyDescription>
                    Open the Attendance Board to check in your team.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Note</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stats.attendanceRows.slice(0, 10).map((rec: any) => {
                    const emp = stats.employeeMap.get(extractRelationId(rec.employee));
                    const st = rec.status as AttendanceStatus;
                    return (
                      <TableRow key={rec.id}>
                        <TableCell className="text-xs font-medium">
                          {emp?.name ?? "Employee"}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {emp?.roleTitle ?? "—"}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              st === "present"
                                ? "default"
                                : st === "absent"
                                  ? "destructive"
                                  : "outline"
                            }
                            className="text-[10px] capitalize"
                          >
                            {st}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {rec.note || "—"}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )
          )}

          {activityTab === "lifecycle" && (
            stats.pendingLifecycle.length === 0 ? (
              <Empty className="py-12">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <CheckSquare />
                  </EmptyMedia>
                  <EmptyTitle>No pending checklist tasks</EmptyTitle>
                  <EmptyDescription>
                    Onboarding and offboarding tasks will appear here.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Task</TableHead>
                    <TableHead>Employee</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Due</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stats.pendingLifecycle.slice(0, 8).map((task: any) => {
                    const emp = stats.employeeMap.get(extractRelationId(task.employee));
                    return (
                      <TableRow key={task.id}>
                        <TableCell className="text-xs font-medium">{task.title}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {emp?.name ?? "Employee"}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[10px] capitalize">
                            {task.type}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {task.dueDate ? formatShortDate(task.dueDate) : "—"}
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary" className="text-[10px] capitalize">
                            {String(task.status).replace("_", " ")}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )
          )}

          {activityTab === "jobs" && (
            stats.openJobs.length === 0 ? (
              <Empty className="py-12">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Briefcase />
                  </EmptyMedia>
                  <EmptyTitle>No open positions</EmptyTitle>
                  <EmptyDescription>
                    Create a job opening in Recruitment to start hiring.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Job Title</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Openings</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stats.openJobs.slice(0, 8).map((job: any) => (
                    <TableRow key={job.id}>
                      <TableCell className="text-xs font-medium">{job.title}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {job.department || "—"}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-[10px] capitalize">
                          {String(job.employmentType).replace("_", " ")}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs font-semibold">
                        {job.openings}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )
          )}
        </Card>
      </div>
    </div>
  );
}
