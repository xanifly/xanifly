import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useSync } from "xansync";
import {
  extractRelationId,
  type AppDrawerComponentProps,
  type AppDrawerConfig,
} from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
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
import {
  HrmDepartmentModel,
  HrmDesignationModel,
  HrmEmployeeModel,
  HrmLeaveModel,
  HrmShiftModel,
  type EmployeeStatus,
  type LeaveStatus,
  type LeaveType,
} from "./db";
import {
  DocumentDrawerContent,
  ExpenseClaimDrawerContent,
  LifecycleTaskDrawerContent,
  SalaryStructureDrawerContent,
} from "./partials/HrmAdminDrawers";
import {
  ApplicantDrawerContent,
  JobDrawerContent,
  PerformanceDrawerContent,
  TrainingDrawerContent,
} from "./partials/HrmAdvancedDrawers";

export type EmployeeRow = {
  id: number;
  branchId: number;
  userId: number | null;
  managerId?: number | null;
  name: string;
  phone: string | null;
  email: string | null;
  roleTitle: string;
  department: string | null;
  baseSalary: number;
  joinedAt: string | null;
  status: EmployeeStatus;
};

function EmployeeDrawerContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<{ employee?: EmployeeRow | null }, void>) {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const existing = props.employee ?? null;

  const [managerId, setManagerId] = useState<string>(
    existing?.managerId ? String(existing.managerId) : "",
  );
  const [name, setName] = useState(existing?.name ?? "");
  const [phone, setPhone] = useState(existing?.phone ?? "");
  const [email, setEmail] = useState(existing?.email ?? "");
  const [roleTitle, setRoleTitle] = useState(existing?.roleTitle ?? "");
  const [department, setDepartment] = useState(existing?.department ?? "");
  const [baseSalary, setBaseSalary] = useState(String(existing?.baseSalary ?? 0));
  const [branchId, setBranchId] = useState(
    String(existing?.branchId || workspace?.branch.id || ""),
  );
  const [status, setStatus] = useState<EmployeeStatus>(
    existing?.status ?? "active",
  );
  const [saving, setSaving] = useState(false);

  const metaState = useSync(async () => {
    if (!orgId) {
      return {
        allEmployees: [] as any[],
        departments: [] as any[],
        designations: [] as any[],
      };
    }
    const [existingEmployees, departments, designations] = await Promise.all([
      HrmEmployeeModel.find({ where: { organization: orgId }, order: { name: "asc" } }),
      HrmDepartmentModel.find({ where: { organization: orgId }, order: { name: "asc" } }),
      HrmDesignationModel.find({ where: { organization: orgId }, order: { title: "asc" } }),
    ]);
    return { allEmployees: existingEmployees, departments, designations };
  }, [orgId, existing?.id]);

  const departments = metaState.data?.departments ?? [];
  const designations = metaState.data?.designations ?? [];
  const managerOptions = (metaState.data?.allEmployees ?? []).filter(
    (e: any) => Number(e.id) !== existing?.id,
  );

  const deptById = new Map<number, string>();
  for (const d of departments) {
    deptById.set(Number(d.id), String(d.name ?? ""));
  }

  const getDeptNameForRole = (role: string): string => {
    const matched = designations.find((des: any) => String(des.title) === role);
    if (!matched) return "";
    const dId = extractRelationId(matched.department);
    return dId ? (deptById.get(dId) ?? "") : "";
  };

  if (!workspace) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const resolvedDept = getDeptNameForRole(roleTitle) || department.trim();
      const data = {
        organization: workspace.org.id,
        branch: Number(branchId) || workspace.branch.id,
        managerId: managerId ? Number(managerId) : null,
        name: name.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        roleTitle: roleTitle.trim() || "Staff",
        department: resolvedDept || null,
        baseSalary: Number(baseSalary) || 0,
        status,
      };
      if (existing) {
        await HrmEmployeeModel.update({ where: { id: existing.id }, data });
        toast.add({ title: `${data.name} updated.`, type: "success" });
      } else {
        await HrmEmployeeModel.create({
          data: { ...data, joinedAt: new Date() },
        });
        toast.add({ title: `${data.name} added.`, type: "success" });
      }
      success();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex h-full min-h-0 flex-1 flex-col">
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-4 p-4 sm:p-6">
          <div className="flex flex-col gap-1.5">
            <Label>Full Name *</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Employee name"
              required
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Phone</Label>
              <Input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="017..."
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Email</Label>
              <Input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Role / Designation</Label>
            <Select
              value={roleTitle}
              onValueChange={(v) => {
                const val = v ?? "";
                setRoleTitle(val);
                setDepartment(getDeptNameForRole(val));
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {roleTitle || "Select role / designation"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {roleTitle &&
                  !designations.some(
                    (des: any) => String(des.title) === roleTitle,
                  ) && (
                    <SelectItem value={roleTitle}>{roleTitle}</SelectItem>
                  )}
                {designations.map((des: any) => {
                  const dName = deptById.get(extractRelationId(des.department));
                  return (
                    <SelectItem key={des.id} value={String(des.title)}>
                      {des.title}
                      {dName ? ` · ${dName}` : ""}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
            {department && (
              <p className="text-[11px] text-muted-foreground">
                Department: <span className="font-medium text-foreground">{department}</span>
              </p>
            )}
          </div>
          {managerOptions.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <Label>Reports To (Manager — for Org Chart)</Label>
              <Select
                value={managerId}
                onValueChange={(v) => setManagerId(v ?? "")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {managerOptions.find((e: any) => String(e.id) === managerId)
                      ?.name ?? "None (Top level)"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">None (Top level)</SelectItem>
                  {managerOptions.map((e: any) => (
                    <SelectItem key={e.id} value={String(e.id)}>
                      {e.name} ({e.roleTitle})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Monthly Salary ({workspace.org.currency})</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={baseSalary}
                onChange={(e) => setBaseSalary(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Status</Label>
              <Select
                value={status}
                onValueChange={(v) => setStatus((v as EmployeeStatus) || "active")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>{status}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="on_leave">On Leave</SelectItem>
                  <SelectItem value="terminated">Terminated</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          {workspace.org.isOwner && workspace.branches.length > 1 && (
            <div className="flex flex-col gap-1.5">
              <Label>Branch</Label>
              <Select
                value={branchId}
                onValueChange={(v) => setBranchId(v ?? "")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {workspace.branches.find((b) => String(b.id) === branchId)
                      ?.name ?? workspace.branch.name}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {workspace.branches.map((b) => (
                    <SelectItem key={b.id} value={String(b.id)}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      </ScrollArea>
      <div className="flex shrink-0 items-center justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
        <Button type="button" variant="outline" disabled={saving} onClick={close}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          {existing ? "Save Changes" : "Add Employee"}
        </Button>
      </div>
    </form>
  );
}

function DepartmentDrawerContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<{ item?: any | null }, void>) {
  const workspace = useUserBranchWorkspace();
  const existing = props.item ?? null;
  const [name, setName] = useState(existing?.name ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [saving, setSaving] = useState(false);

  if (!workspace) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const data = {
        organization: workspace.org.id,
        name: name.trim(),
        description: description.trim() || null,
        status: "active" as const,
      };
      if (existing?.id) {
        await HrmDepartmentModel.update({ where: { id: Number(existing.id) }, data });
        toast.add({ title: `${data.name} updated.`, type: "success" });
      } else {
        await HrmDepartmentModel.create({ data });
        toast.add({ title: `${data.name} created.`, type: "success" });
      }
      success();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex h-full min-h-0 flex-1 flex-col">
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-4 p-4 sm:p-6">
          <div className="flex flex-col gap-1.5">
            <Label>Department Name *</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sales, Operations, Finance" required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Description</Label>
            <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional department notes..." />
          </div>
        </div>
      </ScrollArea>
      <div className="flex shrink-0 items-center justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
        <Button type="button" variant="outline" disabled={saving} onClick={close}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          {existing ? "Save Changes" : "Create Department"}
        </Button>
      </div>
    </form>
  );
}

function DesignationDrawerContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<{ item?: any | null }, void>) {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const existing = props.item ?? null;

  const deptsState = useSync(
    () => (orgId ? HrmDepartmentModel.find({ where: { organization: orgId }, order: { name: "asc" } }) : Promise.resolve([])),
    [orgId],
  );
  const depts = deptsState.data ?? [];

  const [title, setTitle] = useState(existing?.title ?? "");
  const [departmentId, setDepartmentId] = useState(
    existing ? String(extractRelationId(existing.department) || "") : "",
  );
  const [description, setDescription] = useState(existing?.description ?? "");
  const [saving, setSaving] = useState(false);

  if (!workspace) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const data = {
        organization: orgId,
        department: departmentId ? Number(departmentId) : null,
        title: title.trim(),
        description: description.trim() || null,
        status: "active" as const,
      };
      if (existing?.id) {
        await HrmDesignationModel.update({ where: { id: Number(existing.id) }, data });
        toast.add({ title: `${data.title} updated.`, type: "success" });
      } else {
        await HrmDesignationModel.create({ data });
        toast.add({ title: `${data.title} created.`, type: "success" });
      }
      success();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex h-full min-h-0 flex-1 flex-col">
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-4 p-4 sm:p-6">
          <div className="flex flex-col gap-1.5">
            <Label>Designation Title *</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Store Manager, Cashier" required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Department</Label>
            <Select value={departmentId} onValueChange={(v) => setDepartmentId(v ?? "")}>
              <SelectTrigger className="w-full">
                <SelectValue>
                  {depts.find((d: any) => String(d.id) === departmentId)?.name ?? "None"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">None</SelectItem>
                {depts.map((d: any) => (
                  <SelectItem key={d.id} value={String(d.id)}>{d.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Description</Label>
            <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Role summary..." />
          </div>
        </div>
      </ScrollArea>
      <div className="flex shrink-0 items-center justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
        <Button type="button" variant="outline" disabled={saving} onClick={close}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          {existing ? "Save Changes" : "Create Designation"}
        </Button>
      </div>
    </form>
  );
}

function ShiftDrawerContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<{ item?: any | null }, void>) {
  const workspace = useUserBranchWorkspace();
  const existing = props.item ?? null;
  const [name, setName] = useState(existing?.name ?? "");
  const [startTime, setStartTime] = useState(existing?.startTime ?? "09:00");
  const [endTime, setEndTime] = useState(existing?.endTime ?? "18:00");
  const [graceMinutes, setGraceMinutes] = useState(String(existing?.graceMinutes ?? 15));
  const [workDays, setWorkDays] = useState(existing?.workDays ?? "Sat,Sun,Mon,Tue,Wed,Thu");
  const [saving, setSaving] = useState(false);

  if (!workspace) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const data = {
        organization: workspace.org.id,
        name: name.trim(),
        startTime,
        endTime,
        graceMinutes: Math.max(0, Number(graceMinutes) || 0),
        workDays: workDays.trim() || "Sat,Sun,Mon,Tue,Wed,Thu",
        status: "active" as const,
      };
      if (existing?.id) {
        await HrmShiftModel.update({ where: { id: Number(existing.id) }, data });
        toast.add({ title: `${data.name} updated.`, type: "success" });
      } else {
        await HrmShiftModel.create({ data });
        toast.add({ title: `${data.name} created.`, type: "success" });
      }
      success();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex h-full min-h-0 flex-1 flex-col">
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-4 p-4 sm:p-6">
          <div className="flex flex-col gap-1.5">
            <Label>Shift Name *</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Morning Shift" required />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Start Time</Label>
              <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>End Time</Label>
              <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} required />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Grace Period (minutes)</Label>
            <Input type="number" min="0" value={graceMinutes} onChange={(e) => setGraceMinutes(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Work Days</Label>
            <Input value={workDays} onChange={(e) => setWorkDays(e.target.value)} placeholder="Sat,Sun,Mon,Tue,Wed,Thu" />
          </div>
        </div>
      </ScrollArea>
      <div className="flex shrink-0 items-center justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
        <Button type="button" variant="outline" disabled={saving} onClick={close}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          {existing ? "Save Shift" : "Create Shift"}
        </Button>
      </div>
    </form>
  );
}

function LeaveDrawerContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<{ item?: any | null; defaultEmployeeId?: number }, void>) {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const existing = props.item ?? null;

  const empsState = useSync(
    () => (orgId ? HrmEmployeeModel.find({ where: { organization: orgId }, order: { name: "asc" } }) : Promise.resolve([])),
    [orgId],
  );
  const emps = empsState.data ?? [];

  const today = new Date().toISOString().slice(0, 10);
  const [employeeId, setEmployeeId] = useState(
    String(existing ? extractRelationId(existing.employee) : (props.defaultEmployeeId ?? "")),
  );
  const [type, setType] = useState<LeaveType>(existing?.type ?? "casual");
  const [startDate, setStartDate] = useState(existing?.startDate ?? today);
  const [endDate, setEndDate] = useState(existing?.endDate ?? today);
  const [status, setStatus] = useState<LeaveStatus>(existing?.status ?? "pending");
  const [reason, setReason] = useState(existing?.reason ?? "");
  const [saving, setSaving] = useState(false);

  if (!workspace) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId) return;
    const ms = new Date(endDate).getTime() - new Date(startDate).getTime();
    const days = Math.max(1, Math.round(ms / 86_400_000) + 1);
    setSaving(true);
    try {
      const data = {
        organization: orgId,
        branch: workspace.branch.id,
        employee: Number(employeeId),
        type,
        startDate,
        endDate,
        days,
        reason: reason.trim() || null,
        status,
      };
      if (existing?.id) {
        await HrmLeaveModel.update({ where: { id: Number(existing.id) }, data });
        toast.add({ title: "Leave request updated.", type: "success" });
      } else {
        await HrmLeaveModel.create({ data });
        toast.add({ title: "Leave request submitted.", type: "success" });
      }
      success();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex h-full min-h-0 flex-1 flex-col">
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-4 p-4 sm:p-6">
          <div className="flex flex-col gap-1.5">
            <Label>Employee *</Label>
            <Select value={employeeId} onValueChange={(v) => setEmployeeId(v ?? "")}>
              <SelectTrigger className="w-full">
                <SelectValue>
                  {emps.find((e: any) => String(e.id) === employeeId)?.name ?? "Select employee"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {emps.map((e: any) => (
                  <SelectItem key={e.id} value={String(e.id)}>{e.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Leave Type</Label>
              <Select value={type} onValueChange={(v) => setType((v as LeaveType) || "casual")}>
                <SelectTrigger className="w-full"><SelectValue>{type}</SelectValue></SelectTrigger>
                <SelectContent>
                  <SelectItem value="casual">Casual</SelectItem>
                  <SelectItem value="sick">Sick</SelectItem>
                  <SelectItem value="annual">Annual</SelectItem>
                  <SelectItem value="emergency">Emergency</SelectItem>
                  <SelectItem value="unpaid">Unpaid</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => setStatus((v as LeaveStatus) || "pending")}>
                <SelectTrigger className="w-full"><SelectValue>{status}</SelectValue></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Start Date</Label>
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>End Date</Label>
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Reason</Label>
            <Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Optional leave reason..." />
          </div>
        </div>
      </ScrollArea>
      <div className="flex shrink-0 items-center justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
        <Button type="button" variant="outline" disabled={saving} onClick={close}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          {existing ? "Save Changes" : "Submit Leave"}
        </Button>
      </div>
    </form>
  );
}

export const hrmDrawers: Record<string, AppDrawerConfig<any, any>> = {
  employee: {
    title: "Employee",
    description: "Add or update a staff profile and monthly salary.",
    size: "md",
    permission: "manage",
    component: EmployeeDrawerContent,
  },
  department: {
    title: "Department",
    description: "Create or update a company department.",
    size: "md",
    permission: "manage",
    component: DepartmentDrawerContent,
  },
  designation: {
    title: "Designation",
    description: "Create or update a job title / role.",
    size: "md",
    permission: "manage",
    component: DesignationDrawerContent,
  },
  shift: {
    title: "Work Shift",
    description: "Configure shift timings, grace period & work days.",
    size: "md",
    permission: "manage",
    component: ShiftDrawerContent,
  },
  leave: {
    title: "Leave Request",
    description: "Submit or review an employee leave request.",
    size: "md",
    component: LeaveDrawerContent,
  },
  salary_structure: {
    title: "Salary Structure",
    description: "Define base salary, allowances, and deductions.",
    size: "md",
    permission: "payroll",
    component: SalaryStructureDrawerContent,
  },
  expense_claim: {
    title: "Expense Claim",
    description: "Submit or approve an employee expense reimbursement.",
    size: "md",
    component: ExpenseClaimDrawerContent,
  },
  document: {
    title: "Employee Document",
    description: "Track contracts, ID cards, certificates & expiry dates.",
    size: "md",
    permission: "manage",
    component: DocumentDrawerContent,
  },
  lifecycle_task: {
    title: "Checklist Task",
    description: "Add an onboarding or offboarding task.",
    size: "md",
    permission: "manage",
    component: LifecycleTaskDrawerContent,
  },
  job: {
    title: "Job Opening",
    description: "Post or edit a recruitment job opening.",
    size: "md",
    permission: "manage",
    component: JobDrawerContent,
  },
  applicant: {
    title: "Applicant",
    description: "Add or move a candidate in the hiring pipeline.",
    size: "md",
    permission: "manage",
    component: ApplicantDrawerContent,
  },
  performance: {
    title: "Performance Review",
    description: "Record goals, ratings, and manager feedback.",
    size: "md",
    permission: "manage",
    component: PerformanceDrawerContent,
  },
  training: {
    title: "Training Session",
    description: "Schedule or update a staff training program.",
    size: "md",
    permission: "manage",
    component: TrainingDrawerContent,
  },
};
