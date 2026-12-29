import { useMemo, useState } from "react";
import { Calendar as CalendarIcon, CheckCircle2, Plus } from "lucide-react";
import { useSync } from "xansync";
import { Auth, extractRelationId } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { Finance } from "@xanos/finance/ledger";
import {
  Badge,
  Button,
  Calendar,
  Popover,
  PopoverContent,
  PopoverTrigger,
  SectionPageHeader,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "xanos/ui";
import { EmployeePayrollModel } from "../../db";
import { PayFromAccountDialog } from "../../lib/PayFromAccountDialog";
import { loadOrgStaff, type StaffMember } from "../../lib/staffLoader";
import { employeesPermission } from "../../permission";

function PayrollMonthPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const [open, setOpen] = useState(false);

  const selectedDate = useMemo(() => {
    const match = /^(\d{4})-(\d{2})$/.exec(value);
    if (!match) return new Date();
    return new Date(Number(match[1]), Number(match[2]) - 1, 1);
  }, [value]);

  const label = useMemo(
    () =>
      selectedDate.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      }),
    [selectedDate],
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 min-w-40 justify-between px-3 text-left text-xs font-medium shadow-xs"
          />
        }
      >
        <span>{label}</span>
        <CalendarIcon className="ml-2 size-4 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-auto p-0">
        <Calendar
          mode="month"
          selected={selectedDate}
          defaultMonth={selectedDate}
          onSelect={(d) => {
            if (d) {
              onChange(
                `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
              );
            }
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

export default function HrmPayrollPage() {
  const workspace = useUserBranchWorkspace();
  const authUser = Auth.data();
  const orgId = workspace?.org.id ?? 0;
  const currency = workspace?.org.currency ?? "BDT";
  const canPayroll = employeesPermission.has("payroll");
  const canPayPayroll = employeesPermission.has("payroll_pay");

  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [busy, setBusy] = useState(false);
  const [payingSlip, setPayingSlip] = useState<any | null>(null);

  const state = useSync(async () => {
    if (!orgId) {
      return { slips: [], empMap: new Map<number, string>(), staff: [] };
    }
    const [staff, slips] = await Promise.all([
      loadOrgStaff(orgId),
      EmployeePayrollModel.find({
        where: { organization: orgId, month },
        order: { id: "asc" },
      }),
    ]);
    const empMap = new Map<number, string>();
    for (const s of staff) {
      if (s.employeeId) empMap.set(s.employeeId, s.name);
    }
    return { slips, empMap, staff };
  }, [orgId, month]);

  const generateMonthly = async () => {
    setBusy(true);
    try {
      const existing = new Set(
        (state.data?.slips ?? []).map((s: any) => extractRelationId(s.employee)),
      );
      const activeStaff = (state.data?.staff ?? []).filter(
        (s) =>
          s.status === "active" &&
          (!s.employeeId || !existing.has(s.employeeId)),
      );
      let count = 0;
      for (const s of activeStaff) {
        const empId = s.teamId;
        if (!empId || existing.has(empId)) continue;
        const base = s.baseSalary;
        await EmployeePayrollModel.create({
          data: {
            organization: orgId,
            branch: s.branchId || workspace!.branch.id,
            employee: empId,
            month,
            baseSalary: base,
            bonus: 0,
            deduction: 0,
            netAmount: base,
            status: "pending",
          },
        });
        count += 1;
      }
      toast.add({
        title: `Generated ${count} salary slip(s) for ${month}.`,
        type: "success",
      });
      await state.reload();
    } finally {
      setBusy(false);
    }
  };

  const staffMap = useMemo(() => {
    const map = new Map<number, StaffMember>();
    for (const s of state.data?.staff ?? []) {
      map.set(s.teamId, s);
    }
    return map;
  }, [state.data?.staff]);

  const payingStaff = payingSlip
    ? staffMap.get(extractRelationId(payingSlip.employee))
    : undefined;
  const payingName = payingStaff?.name ?? "Employee";

  const handleConfirmPay = async (account: { id: number; name: string; type: string }) => {
    if (!payingSlip || !workspace || !canPayPayroll) return;
    const slipId = Number(payingSlip.id);
    const amount = Number(payingSlip.netAmount ?? 0);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error("Net payable amount must be greater than 0.");
    }

    const finRes = await Finance.recordOut({
      orgId,
      branchId:
        extractRelationId(payingSlip.branch) ||
        payingStaff?.branchId ||
        workspace.branch.id,
      amount,
      accountId: account.id,
      sourceApp: "payroll",
      sourceId: slipId,
      sourceRef: `PAY-${slipId}`,
      paymentMethod: account.type,
      note: `Salary (${month}) — ${payingName}`,
      userId: authUser?.id ?? null,
    });
    if (!finRes.ok) {
      throw new Error(finRes.error || "Failed to record expense in Finance.");
    }

    await EmployeePayrollModel.update({
      where: { id: slipId },
      data: { status: "paid", paidAt: new Date() },
    });
    toast.add({
      title: `Salary paid & recorded in ${account.name}.`,
      type: "success",
    });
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
            <PayrollMonthPicker value={month} onChange={setMonth} />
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
              {canPayPayroll && <TableHead className="w-28 text-right">Action</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {state.isLoading ? (
              [0, 1, 2, 3].map((idx) => (
                <TableRow key={idx}>
                  <TableCell><Skeleton className="h-3.5 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-16 rounded-full" /></TableCell>
                  <TableCell className="text-right"><Skeleton className="ml-auto h-3.5 w-20" /></TableCell>
                  <TableCell className="text-right"><Skeleton className="ml-auto h-3.5 w-20" /></TableCell>
                  {canPayPayroll && (
                    <TableCell className="text-right">
                      <Skeleton className="ml-auto h-6 w-20 rounded-md" />
                    </TableCell>
                  )}
                </TableRow>
              ))
            ) : slips.length === 0 ? (
              <TableRow>
                <TableCell colSpan={canPayPayroll ? 5 : 4} className="py-10 text-center text-xs text-muted-foreground">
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
                  {canPayPayroll && (
                    <TableCell className="text-right">
                      {slip.status === "pending" ? (
                        <Button
                          size="xs"
                          onClick={() => setPayingSlip(slip)}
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
                {state.isLoading ? (
                  <Skeleton className="ml-auto h-4 w-24" />
                ) : (
                  <>
                    {currency}{" "}
                    {totalNet.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                    })}
                  </>
                )}
              </TableCell>
              {canPayPayroll && <TableCell />}
            </TableRow>
          </TableFooter>
        </Table>
      </div>
      <PayFromAccountDialog
        open={Boolean(payingSlip)}
        onOpenChange={(open) => {
          if (!open) setPayingSlip(null);
        }}
        orgId={orgId}
        title={`Pay Salary — ${payingName}`}
        description={`Pays ${month} salary and records an expense in Finance.`}
        amount={Number(payingSlip?.netAmount ?? 0)}
        currency={currency}
        preferredPaymentMethod={
          typeof payingStaff?.team?.paymentMethod === "string"
            ? payingStaff.team.paymentMethod
            : null
        }
        onConfirm={handleConfirmPay}
      />
    </div>
  );
}
