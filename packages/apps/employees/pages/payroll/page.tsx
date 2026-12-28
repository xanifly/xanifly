import { useState } from "react";
import { CheckCircle2, Plus } from "lucide-react";
import { useSync } from "xansync";
import { extractRelationId } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Input,
  SectionPageHeader,
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "xanos/ui";
import { EmployeeModel } from "../../db";
import { EmployeePayrollModel } from "../../db";
import { employeesPermission } from "../../permission";

export default function HrmPayrollPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const currency = workspace?.org.currency ?? "BDT";
  const canPayroll = employeesPermission.has("payroll");

  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [busy, setBusy] = useState(false);

  const state = useSync(async () => {
    if (!orgId) return { slips: [], empMap: new Map<number, string>() };
    const [employees, slips] = await Promise.all([
      EmployeeModel.find({ where: { organization: orgId } }),
      EmployeePayrollModel.find({
        where: { organization: orgId, month },
        order: { id: "asc" },
      }),
    ]);
    const empMap = new Map<number, string>();
    for (const e of employees) empMap.set(Number(e.id), String(e.name ?? ""));
    return { slips, empMap, employees };
  }, [orgId, month]);

  const generateMonthly = async () => {
    setBusy(true);
    try {
      const existing = new Set(
        (state.data?.slips ?? []).map((s: any) => extractRelationId(s.employee)),
      );
      const activeEmps = (state.data?.employees ?? []).filter(
        (e: any) => e.status === "active" && !existing.has(Number(e.id)),
      );
      for (const e of activeEmps) {
        const base = Number(e.baseSalary ?? 0);
        await EmployeePayrollModel.create({
          data: {
            organization: orgId,
            branch: extractRelationId(e.branch) || workspace!.branch.id,
            employee: Number(e.id),
            month,
            baseSalary: base,
            bonus: 0,
            deduction: 0,
            netAmount: base,
            status: "pending",
          },
        });
      }
      toast.add({
        title: `Generated ${activeEmps.length} salary slip(s) for ${month}.`,
        type: "success",
      });
      await state.reload();
    } finally {
      setBusy(false);
    }
  };

  const markPaid = async (slipId: number) => {
    await EmployeePayrollModel.update({
      where: { id: slipId },
      data: { status: "paid", paidAt: new Date() },
    });
    toast.add({ title: "Salary marked as paid.", type: "success" });
    await state.reload();
  };

  if (!workspace) return null;
  const slips = state.data?.slips ?? [];
  const totalNet = slips.reduce(
    (s: number, r: any) => s + Number(r.netAmount ?? 0),
    0,
  );

  return (
    <div className="flex flex-col gap-4">
      <SectionPageHeader
        title="Payroll"
        description={`Monthly salary slips for ${month}`}
        actions={
          <div className="flex items-center gap-2">
            <Input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="h-9 w-40"
            />
            {canPayroll && (
              <Button
                size="sm"
                className="h-9"
                disabled={busy}
                onClick={() => void generateMonthly()}
              >
                <Plus className="mr-1.5 size-4" />
                Generate Slips
              </Button>
            )}
          </div>
        }
      />

      <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Base Salary</TableHead>
              <TableHead className="text-right">Net Payable</TableHead>
              {canPayroll && <TableHead className="w-28 text-right">Action</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {slips.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center text-xs text-muted-foreground">
                  No payroll slips for {month}. Click &quot;Generate Slips&quot; to create them.
                </TableCell>
              </TableRow>
            ) : (
              slips.map((slip: any) => (
                <TableRow key={slip.id}>
                  <TableCell className="font-medium text-xs">
                    {state.data?.empMap.get(extractRelationId(slip.employee)) ??
                      "Employee"}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={slip.status === "paid" ? "default" : "outline"}
                      className="text-[10px] capitalize"
                    >
                      {slip.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs">
                    {currency}{" "}
                    {Number(slip.baseSalary ?? 0).toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                    })}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-semibold">
                    {currency}{" "}
                    {Number(slip.netAmount ?? 0).toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                    })}
                  </TableCell>
                  {canPayroll && (
                    <TableCell className="text-right">
                      {slip.status === "pending" ? (
                        <Button
                          size="xs"
                          onClick={() => void markPaid(Number(slip.id))}
                        >
                          <CheckCircle2 className="mr-1 size-3" />
                          Mark Paid
                        </Button>
                      ) : (
                        <span className="text-[11px] text-emerald-500">Paid</span>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
          <TableFooter className="bg-muted/60 font-semibold">
            <TableRow>
              <TableCell colSpan={3}>Total Payroll ({slips.length})</TableCell>
              <TableCell className="text-right font-mono text-xs">
                {currency}{" "}
                {totalNet.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                })}
              </TableCell>
              {canPayroll && <TableCell />}
            </TableRow>
          </TableFooter>
        </Table>
      </div>
    </div>
  );
}
