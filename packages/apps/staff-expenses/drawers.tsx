import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useSync } from "xansync";
import { extractRelationId, type AppDrawerConfig, type AppDrawerComponentProps } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { HrmEmployeeModel } from "@xanos/employees/db";
import { Finance } from "@xanos/finance/ledger";
import {
  Button,
  Input,
  Label,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  toast,
} from "xanos/ui";
import { HrmExpenseClaimModel, type ExpenseClaimStatus } from "./db";

function ExpenseClaimDrawerContent({ props, close, success }: AppDrawerComponentProps<{ claim?: any; item?: any }>) {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const existing = props?.claim ?? props?.item ?? null;
  const empState = useSync(
    () => (orgId ? HrmEmployeeModel.find({ where: { organization: orgId }, order: { name: "asc" } }) : Promise.resolve([])),
    [orgId],
  );
  const [employeeId, setEmployeeId] = useState(
    existing?.employee ? String(extractRelationId(existing.employee)) : "",
  );
  const [title, setTitle] = useState(String(existing?.title ?? ""));
  const [amount, setAmount] = useState(String(existing?.amount ?? "0"));
  const [status, setStatus] = useState<ExpenseClaimStatus>(
    (existing?.status as ExpenseClaimStatus) || "pending",
  );
  const [note, setNote] = useState(String(existing?.note ?? ""));
  const [saving, setSaving] = useState(false);

  if (!workspace) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId || !title.trim()) {
      toast.add({ title: "Employee and title are required.", type: "error" });
      return;
    }
    const safeAmount = Math.max(0, Number(amount) || 0);
    setSaving(true);
    try {
      const data = {
        organization: workspace.org.id,
        branch: workspace.branch.id,
        employee: Number(employeeId),
        title: title.trim(),
        amount: safeAmount,
        date: existing?.date ? String(existing.date).slice(0, 10) : new Date().toISOString().slice(0, 10),
        status,
        note: note.trim() || null,
      };
      let claimId = existing?.id ? Number(existing.id) : 0;
      if (claimId) {
        await HrmExpenseClaimModel.update({ where: { id: claimId }, data });
        toast.add({ title: "Expense claim updated.", type: "success" });
      } else {
        const res = await HrmExpenseClaimModel.create({ data });
        claimId = Number((Array.isArray(res) ? res[0]?.id : (res as any)?.id) ?? 0);
        toast.add({ title: "Expense claim submitted.", type: "success" });
      }

      if (claimId && status === "paid" && existing?.status !== "paid" && safeAmount > 0) {
        void Finance.recordOut({
          orgId: workspace.org.id,
          branchId: workspace.branch.id,
          amount: safeAmount,
          sourceApp: "staff-expenses",
          sourceId: claimId,
          sourceRef: `CLM-${claimId}`,
          note: `Expense reimbursement: ${title.trim()}`,
        }).catch(() => {});
      }

      success();
    } catch (err) {
      toast.add({ title: err instanceof Error ? err.message : "Failed to save.", type: "error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex h-full min-h-0 flex-1 flex-col">
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-4 p-5">
          <div className="space-y-1.5">
            <Label>Employee *</Label>
            <Select value={employeeId} onValueChange={(v) => setEmployeeId(v ?? "")}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Select employee" /></SelectTrigger>
              <SelectContent>
                {(empState.data ?? []).map((emp: any) => (
                  <SelectItem key={emp.id} value={String(emp.id)}>{emp.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ec-title">Title *</Label>
            <Input id="ec-title" value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="e.g. Travel Allowance" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ec-amount">Amount</Label>
              <Input id="ec-amount" type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className="font-mono" />
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => v && setStatus(v as ExpenseClaimStatus)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="reimbursed">Reimbursed</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ec-note">Note</Label>
            <Textarea id="ec-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
      </ScrollArea>
      <div className="flex justify-end gap-2 border-t p-4">
        <Button type="button" variant="outline" onClick={close}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          Save Claim
        </Button>
      </div>
    </form>
  );
}

export const staffExpensesDrawers: Record<string, AppDrawerConfig<any, any>> = {
  claim: {
    title: "Expense Claim",
    description: "Submit, approve, or reimburse a staff expense claim.",
    size: "md",
    component: ExpenseClaimDrawerContent,
  },
};
