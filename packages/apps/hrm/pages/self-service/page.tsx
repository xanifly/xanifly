import { CalendarOff, Receipt, UserCircle2 } from "lucide-react";
import { useSync } from "xansync";
import { Auth, Drawer } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  SectionPageHeader,
} from "xanos/ui";
import {
  HrmAttendanceModel,
  HrmEmployeeModel,
  HrmLeaveModel,
  HrmPayrollModel,
} from "../../db";

export default function HrmSelfServicePage() {
  const user = Auth.data();
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const userId = user?.id ?? 0;
  const currency = workspace?.org.currency ?? "BDT";

  const state = useSync(async () => {
    if (!orgId || !userId) return null;
    const emp = await HrmEmployeeModel.findOne({
      where: { organization: orgId, user: userId },
    });
    if (!emp) return { emp: null, attendance: [], leaves: [], slips: [] };
    const empId = Number(emp.id);
    const [attendance, leaves, slips] = await Promise.all([
      HrmAttendanceModel.find({
        where: { employee: empId },
        order: { date: "desc" },
        limit: { take: 10 },
      }),
      HrmLeaveModel.find({
        where: { employee: empId },
        order: { id: "desc" },
        limit: { take: 10 },
      }),
      HrmPayrollModel.find({
        where: { employee: empId },
        order: { month: "desc" },
        limit: { take: 6 },
      }),
    ]);
    return { emp, attendance, leaves, slips };
  }, [orgId, userId]);

  if (!workspace) return null;
  const emp = state.data?.emp ?? null;

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Employee Self-Service"
        description="View your linked staff profile, attendance, leave requests & payslips"
        actions={
          emp && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  Drawer.open(
                    "hrm:expense_claim",
                    { defaultEmployeeId: Number(emp.id) },
                    { title: "Submit Expense Claim", onSuccess: () => void state.reload() },
                  )
                }
              >
                <Receipt className="mr-1.5 size-4" />
                Expense Claim
              </Button>
              <Button
                size="sm"
                onClick={() =>
                  Drawer.open(
                    "hrm:leave",
                    { defaultEmployeeId: Number(emp.id) },
                    { title: "Request Leave", onSuccess: () => void state.reload() },
                  )
                }
              >
                <CalendarOff className="mr-1.5 size-4" />
                Request Leave
              </Button>
            </div>
          )
        }
      />

      {!emp ? (
        <Empty className="border bg-card py-16">
          <EmptyHeader>
            <EmptyMedia variant="icon"><UserCircle2 /></EmptyMedia>
            <EmptyTitle>Your account is not linked to an employee profile</EmptyTitle>
            <EmptyDescription>
              Ask an HR manager to open Employees → Add/Edit Employee and select
              your Team Member account under &quot;Link from Team Member&quot;.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <Card className="py-0">
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <h2 className="text-base font-semibold">{emp.name}</h2>
                <p className="text-xs text-muted-foreground">
                  {emp.roleTitle}
                  {emp.department ? ` · ${emp.department}` : ""}
                  {emp.email ? ` · ${emp.email}` : ""}
                </p>
              </div>
              <div className="text-right">
                <span className="text-[11px] text-muted-foreground">Base Salary</span>
                <div className="font-mono text-lg font-bold">
                  {currency} {Number(emp.baseSalary ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="gap-0 overflow-hidden py-0">
              <CardHeader className="border-b px-4 py-3">
                <CardTitle className="text-sm font-semibold">Recent Attendance</CardTitle>
              </CardHeader>
              <CardContent className="divide-y p-0">
                {(state.data?.attendance ?? []).length === 0 ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">No records yet.</p>
                ) : (
                  (state.data?.attendance ?? []).map((a: any) => (
                    <div key={a.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                      <span className="font-mono">{a.date}</span>
                      <Badge variant="outline" className="capitalize text-[10px]">{a.status}</Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card className="gap-0 overflow-hidden py-0">
              <CardHeader className="border-b px-4 py-3">
                <CardTitle className="text-sm font-semibold">My Leave Requests</CardTitle>
              </CardHeader>
              <CardContent className="divide-y p-0">
                {(state.data?.leaves ?? []).length === 0 ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">No leave requests.</p>
                ) : (
                  (state.data?.leaves ?? []).map((l: any) => (
                    <div key={l.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                      <div>
                        <div className="capitalize font-medium">{l.type} ({l.days}d)</div>
                        <div className="font-mono text-[10px] text-muted-foreground">{l.startDate}</div>
                      </div>
                      <Badge variant="outline" className="capitalize text-[10px]">{l.status}</Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card className="gap-0 overflow-hidden py-0">
              <CardHeader className="border-b px-4 py-3">
                <CardTitle className="text-sm font-semibold">Recent Payslips</CardTitle>
              </CardHeader>
              <CardContent className="divide-y p-0">
                {(state.data?.slips ?? []).length === 0 ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">No payslips yet.</p>
                ) : (
                  (state.data?.slips ?? []).map((s: any) => (
                    <div key={s.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                      <span className="font-mono font-medium">{s.month}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold">
                          {currency} {Number(s.netAmount ?? 0).toLocaleString()}
                        </span>
                        <Badge variant={s.status === "paid" ? "default" : "outline"} className="text-[10px] capitalize">
                          {s.status}
                        </Badge>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
