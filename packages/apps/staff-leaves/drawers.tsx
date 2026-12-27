import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useSync } from "xansync";
import { extractRelationId, type AppDrawerConfig, type AppDrawerComponentProps } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { HrmEmployeeModel } from "@xanos/employees/db";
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
import { HrmLeaveModel, type LeaveStatus, type LeaveType } from "./db";

function LeaveDrawerContent({ props, close, success }: AppDrawerComponentProps<{ leave?: any; item?: any }>) {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const existing = props?.leave ?? props?.item ?? null;
  const empState = useSync(
    () => (orgId ? HrmEmployeeModel.find({ where: { organization: orgId }, order: { name: "asc" } }) : Promise.resolve([])),
    [orgId],
  );
  const [employeeId, setEmployeeId] = useState(
    existing?.employee ? String(extractRelationId(existing.employee)) : "",
  );
  const [leaveType, setLeaveType] = useState<LeaveType>((existing?.type as LeaveType) || "casual");
  const [startDate, setStartDate] = useState(
    existing?.startDate ? String(existing.startDate).slice(0, 10) : new Date().toISOString().slice(0, 10),
  );
  const [endDate, setEndDate] = useState(
    existing?.endDate ? String(existing.endDate).slice(0, 10) : new Date().toISOString().slice(0, 10),
  );
  const [reason, setReason] = useState(String(existing?.reason ?? ""));
  const [status, setStatus] = useState<LeaveStatus>((existing?.status as LeaveStatus) || "pending");
  const [saving, setSaving] = useState(false);

  if (!workspace) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId) {
      toast.add({ title: "Select an employee.", type: "error" });
      return;
    }
    setSaving(true);
    try {
      const data = {
        organization: workspace.org.id,
        branch: workspace.branch.id,
        employee: Number(employeeId),
        type: leaveType,
        startDate,
        endDate,
        reason: reason.trim() || null,
        status,
      };
      if (existing?.id) {
        await HrmLeaveModel.update({ where: { id: existing.id }, data });
        toast.add({ title: "Leave updated.", type: "success" });
      } else {
        await HrmLeaveModel.create({ data });
        toast.add({ title: "Leave request submitted.", type: "success" });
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
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Leave Type</Label>
              <Select value={leaveType} onValueChange={(v) => v && setLeaveType(v as LeaveType)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="casual">Casual</SelectItem>
                  <SelectItem value="sick">Sick</SelectItem>
                  <SelectItem value="annual">Annual</SelectItem>
                  <SelectItem value="unpaid">Unpaid</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => v && setStatus(v as LeaveStatus)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="lv-start">From</Label>
              <Input id="lv-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lv-end">To</Label>
              <Input id="lv-end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lv-reason">Reason</Label>
            <Textarea id="lv-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
        </div>
      </ScrollArea>
      <div className="flex justify-end gap-2 border-t p-4">
        <Button type="button" variant="outline" onClick={close}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          Save Leave
        </Button>
      </div>
    </form>
  );
}

export const staffLeavesDrawers: Record<string, AppDrawerConfig<any, any>> = {
  leave: {
    title: "Leave Request",
    description: "Submit or review a staff leave request.",
    size: "md",
    component: LeaveDrawerContent,
  },
};
