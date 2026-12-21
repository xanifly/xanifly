import { useMemo } from "react";
import { useSync } from "xansync";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Bar,
  BarChart,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CartesianGrid,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  SectionPageHeader,
  XAxis,
  YAxis,
  type ChartConfig,
} from "xanos/ui";
import {
  HrmAttendanceModel,
  HrmEmployeeModel,
  HrmExpenseClaimModel,
  HrmJobModel,
  HrmLeaveModel,
  HrmPayrollModel,
} from "../../db";

const deptChartConfig: ChartConfig = {
  count: { label: "Employees", color: "#3b82f6" },
};

export default function HrmAnalyticsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const currency = workspace?.org.currency ?? "BDT";
  const month = new Date().toISOString().slice(0, 7);

  const state = useSync(async () => {
    if (!orgId) return null;
    const [employees, attendance, leaves, payrolls, expenses, jobs] =
      await Promise.all([
        HrmEmployeeModel.find({ where: { organization: orgId } }),
        HrmAttendanceModel.find({ where: { organization: orgId } }),
        HrmLeaveModel.find({ where: { organization: orgId } }),
        HrmPayrollModel.find({ where: { organization: orgId, month } }),
        HrmExpenseClaimModel.find({ where: { organization: orgId } }),
        HrmJobModel.find({ where: { organization: orgId, status: "open" } }),
      ]);
    return { employees, attendance, leaves, payrolls, expenses, jobs };
  }, [orgId, month]);

  const employees = state.data?.employees ?? [];
  const activeCount = employees.filter((e: any) => e.status === "active").length;
  const monthlyPayroll = (state.data?.payrolls ?? []).reduce(
    (s: number, p: any) => s + Number(p.netAmount ?? 0),
    0,
  );
  const pendingLeaves = (state.data?.leaves ?? []).filter(
    (l: any) => l.status === "pending",
  ).length;
  const pendingExpenses = (state.data?.expenses ?? [])
    .filter((e: any) => e.status === "pending")
    .reduce((s: number, e: any) => s + Number(e.amount ?? 0), 0);
  const openJobs = (state.data?.jobs ?? []).length;

  const deptData = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of employees) {
      const dept = (typeof e.department === "string" && e.department.trim()) || "Unassigned";
      map.set(dept, (map.get(dept) ?? 0) + 1);
    }
    return Array.from(map.entries()).map(([department, count]) => ({
      department,
      count,
    }));
  }, [employees]);

  const attendanceSummary = useMemo(() => {
    const map: Record<string, number> = { present: 0, late: 0, absent: 0, leave: 0 };
    for (const a of state.data?.attendance ?? []) {
      const k = String(a.status ?? "present");
      map[k] = (map[k] ?? 0) + 1;
    }
    return map;
  }, [state.data?.attendance]);

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Workforce Analytics"
        description={`Headcount, attendance, leave, payroll & hiring snapshot (${month})`}
      />

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="py-0">
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground">Active Headcount</span>
            <div className="mt-1 font-mono text-2xl font-bold">{activeCount}</div>
            <p className="text-[11px] text-muted-foreground">{employees.length} total records</p>
          </CardContent>
        </Card>
        <Card className="py-0">
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground">Payroll ({month})</span>
            <div className="mt-1 font-mono text-2xl font-bold">
              {currency} {monthlyPayroll.toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </div>
          </CardContent>
        </Card>
        <Card className="py-0">
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground">Pending Leaves</span>
            <div className="mt-1 font-mono text-2xl font-bold text-amber-500">{pendingLeaves}</div>
          </CardContent>
        </Card>
        <Card className="py-0">
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground">Open Jobs / Claims</span>
            <div className="mt-1 font-mono text-2xl font-bold">{openJobs}</div>
            <p className="text-[11px] text-muted-foreground">
              Pending claims: {currency} {pendingExpenses.toLocaleString()}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Headcount by Department</CardTitle>
            <CardDescription className="text-xs">Distribution of employees across teams</CardDescription>
          </CardHeader>
          <CardContent>
            {deptData.length === 0 ? (
              <div className="flex h-52 items-center justify-center text-xs text-muted-foreground">
                No department data yet.
              </div>
            ) : (
              <ChartContainer config={deptChartConfig} className="h-52 w-full">
                <BarChart data={deptData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="department" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="count" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Attendance Breakdown</CardTitle>
            <CardDescription className="text-xs">All logged attendance statuses</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-2">
            {(["present", "late", "absent", "leave"] as const).map((k) => {
              const val = attendanceSummary[k] ?? 0;
              const total = Object.values(attendanceSummary).reduce((a, b) => a + b, 0) || 1;
              const pct = Math.round((val / total) * 100);
              const color =
                k === "present"
                  ? "bg-emerald-500"
                  : k === "late"
                    ? "bg-amber-500"
                    : k === "absent"
                      ? "bg-rose-500"
                      : "bg-blue-500";
              return (
                <div key={k} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="capitalize font-medium">{k}</span>
                    <span className="font-mono text-muted-foreground">{val} ({pct}%)</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
