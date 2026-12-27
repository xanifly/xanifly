import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useSync } from "xansync";
import { extractRelationId, type AppDrawerConfig, type AppDrawerComponentProps } from "xanos";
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
  HrmDocumentModel,
  HrmEmployeeModel,
  HrmLifecycleTaskModel,
  type EmployeeStatus,
  type HrmDocumentType,
  type LifecycleTaskStatus,
  type LifecycleType,
} from "./db";

function EmployeeDrawerContent({ props, close, success }: AppDrawerComponentProps<{ employee?: any; item?: any }>) {
  const workspace = useUserBranchWorkspace();
  const existing = props?.employee ?? props?.item ?? null;

  const [name, setName] = useState(String(existing?.name ?? ""));
  const [phone, setPhone] = useState(String(existing?.phone ?? ""));
  const [email, setEmail] = useState(String(existing?.email ?? ""));
  const [department, setDepartment] = useState(String(existing?.department ?? ""));
  const [designation, setDesignation] = useState(String(existing?.designation ?? ""));
  const [baseSalary, setBaseSalary] = useState(String(existing?.baseSalary ?? "0"));
  const [status, setStatus] = useState<EmployeeStatus>(
    (existing?.status as EmployeeStatus) || "active",
  );
  const [saving, setSaving] = useState(false);

  if (!workspace) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.add({ title: "Employee name is required.", type: "error" });
      return;
    }
    setSaving(true);
    try {
      const data = {
        organization: workspace.org.id,
        branch: workspace.branch.id,
        name: name.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        department: department.trim() || null,
        designation: designation.trim() || null,
        baseSalary: Math.max(0, Number(baseSalary) || 0),
        status,
      };
      let saved: any = existing;
      if (existing?.id) {
        await HrmEmployeeModel.update({ where: { id: existing.id }, data });
        saved = await HrmEmployeeModel.findById(existing.id);
        toast.add({ title: "Employee updated.", type: "success" });
      } else {
        const res = await HrmEmployeeModel.create({ data });
        const id = Number((Array.isArray(res) ? res[0]?.id : (res as any)?.id) ?? 0);
        saved = id ? await HrmEmployeeModel.findById(id) : res;
        toast.add({ title: "Employee added.", type: "success" });
      }
      success(saved);
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to save employee.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex h-full min-h-0 flex-1 flex-col">
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-4 p-5">
          <div className="space-y-1.5">
            <Label htmlFor="emp-name">Full Name *</Label>
            <Input id="emp-name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="emp-phone">Phone</Label>
              <Input id="emp-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="emp-email">Email</Label>
              <Input id="emp-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="emp-dept">Department</Label>
              <Input id="emp-dept" value={department} onChange={(e) => setDepartment(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="emp-desig">Designation</Label>
              <Input id="emp-desig" value={designation} onChange={(e) => setDesignation(e.target.value)} />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="emp-salary">Base Salary</Label>
              <Input
                id="emp-salary"
                type="number"
                min="0"
                step="0.01"
                value={baseSalary}
                onChange={(e) => setBaseSalary(e.target.value)}
                className="font-mono"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => v && setStatus(v as EmployeeStatus)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="on_leave">On Leave</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </ScrollArea>
      <div className="flex justify-end gap-2 border-t p-4">
        <Button type="button" variant="outline" onClick={close}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          {existing ? "Save Changes" : "Add Employee"}
        </Button>
      </div>
    </form>
  );
}

function DepartmentDrawerContent({ props, close, success }: AppDrawerComponentProps<{ department?: any; item?: any }>) {
  const workspace = useUserBranchWorkspace();
  const existing = props?.department ?? props?.item ?? null;
  const [name, setName] = useState(String(existing?.name ?? ""));
  const [code, setCode] = useState(String(existing?.code ?? ""));
  const [description, setDescription] = useState(String(existing?.description ?? ""));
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
        code: code.trim() || null,
        description: description.trim() || null,
      };
      if (existing?.id) {
        await HrmDepartmentModel.update({ where: { id: existing.id }, data });
        toast.add({ title: "Department updated.", type: "success" });
      } else {
        await HrmDepartmentModel.create({ data });
        toast.add({ title: "Department created.", type: "success" });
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
            <Label htmlFor="dept-name">Department Name *</Label>
            <Input id="dept-name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dept-code">Code</Label>
            <Input id="dept-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. SALES" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dept-desc">Description</Label>
            <Textarea id="dept-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
        </div>
      </ScrollArea>
      <div className="flex justify-end gap-2 border-t p-4">
        <Button type="button" variant="outline" onClick={close}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          Save Department
        </Button>
      </div>
    </form>
  );
}

function DesignationDrawerContent({ props, close, success }: AppDrawerComponentProps<{ designation?: any; item?: any }>) {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const existing = props?.designation ?? props?.item ?? null;
  const deptsState = useSync(
    () => (orgId ? HrmDepartmentModel.find({ where: { organization: orgId }, order: { name: "asc" } }) : Promise.resolve([])),
    [orgId],
  );
  const [title, setTitle] = useState(String(existing?.title ?? existing?.name ?? ""));
  const [departmentId, setDepartmentId] = useState(
    existing?.department ? String(extractRelationId(existing.department)) : "",
  );
  const [saving, setSaving] = useState(false);

  if (!workspace) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const data = {
        organization: workspace.org.id,
        title: title.trim(),
        department: departmentId ? Number(departmentId) : null,
      };
      if (existing?.id) {
        await HrmDesignationModel.update({ where: { id: existing.id }, data });
        toast.add({ title: "Designation updated.", type: "success" });
      } else {
        await HrmDesignationModel.create({ data });
        toast.add({ title: "Designation created.", type: "success" });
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
            <Label htmlFor="desig-title">Job Title *</Label>
            <Input id="desig-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label>Department</Label>
            <Select value={departmentId} onValueChange={(v) => setDepartmentId(v ?? "")}>
              <SelectTrigger className="w-full"><SelectValue placeholder="None" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="">None</SelectItem>
                {(deptsState.data ?? []).map((d: any) => (
                  <SelectItem key={d.id} value={String(d.id)}>{d.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </ScrollArea>
      <div className="flex justify-end gap-2 border-t p-4">
        <Button type="button" variant="outline" onClick={close}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          Save Designation
        </Button>
      </div>
    </form>
  );
}

function DocumentDrawerContent({ props, close, success }: AppDrawerComponentProps<{ document?: any; item?: any }>) {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const existing = props?.document ?? props?.item ?? null;
  const empState = useSync(
    () => (orgId ? HrmEmployeeModel.find({ where: { organization: orgId }, order: { name: "asc" } }) : Promise.resolve([])),
    [orgId],
  );
  const [employeeId, setEmployeeId] = useState(
    existing?.employee ? String(extractRelationId(existing.employee)) : "",
  );
  const [title, setTitle] = useState(String(existing?.title ?? ""));
  const [type, setType] = useState<HrmDocumentType>((existing?.type as HrmDocumentType) || "contract");
  const [fileUrl, setFileUrl] = useState(String(existing?.fileUrl ?? ""));
  const [saving, setSaving] = useState(false);

  if (!workspace) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !employeeId) {
      toast.add({ title: "Employee and title are required.", type: "error" });
      return;
    }
    setSaving(true);
    try {
      const data = {
        organization: workspace.org.id,
        employee: Number(employeeId),
        title: title.trim(),
        type,
        fileUrl: fileUrl.trim() || null,
      };
      if (existing?.id) {
        await HrmDocumentModel.update({ where: { id: existing.id }, data });
        toast.add({ title: "Document updated.", type: "success" });
      } else {
        await HrmDocumentModel.create({ data });
        toast.add({ title: "Document added.", type: "success" });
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
            <Label htmlFor="doc-title">Title *</Label>
            <Input id="doc-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label>Type</Label>
            <Select value={type} onValueChange={(v) => v && setType(v as HrmDocumentType)}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="contract">Contract</SelectItem>
                <SelectItem value="id_card">ID Card</SelectItem>
                <SelectItem value="certificate">Certificate</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="doc-url">File URL</Label>
            <Input id="doc-url" value={fileUrl} onChange={(e) => setFileUrl(e.target.value)} placeholder="https://..." />
          </div>
        </div>
      </ScrollArea>
      <div className="flex justify-end gap-2 border-t p-4">
        <Button type="button" variant="outline" onClick={close}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          Save Document
        </Button>
      </div>
    </form>
  );
}

function LifecycleTaskDrawerContent({ props, close, success }: AppDrawerComponentProps<{ task?: any; item?: any }>) {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const existing = props?.task ?? props?.item ?? null;
  const empState = useSync(
    () => (orgId ? HrmEmployeeModel.find({ where: { organization: orgId }, order: { name: "asc" } }) : Promise.resolve([])),
    [orgId],
  );
  const [employeeId, setEmployeeId] = useState(
    existing?.employee ? String(extractRelationId(existing.employee)) : "",
  );
  const [title, setTitle] = useState(String(existing?.title ?? ""));
  const [type, setType] = useState<LifecycleType>((existing?.type as LifecycleType) || "onboarding");
  const [status, setStatus] = useState<LifecycleTaskStatus>(
    (existing?.status as LifecycleTaskStatus) || "pending",
  );
  const [saving, setSaving] = useState(false);

  if (!workspace) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !employeeId) {
      toast.add({ title: "Employee and task title are required.", type: "error" });
      return;
    }
    setSaving(true);
    try {
      const data = {
        organization: workspace.org.id,
        employee: Number(employeeId),
        title: title.trim(),
        type,
        status,
      };
      if (existing?.id) {
        await HrmLifecycleTaskModel.update({ where: { id: existing.id }, data });
        toast.add({ title: "Task updated.", type: "success" });
      } else {
        await HrmLifecycleTaskModel.create({ data });
        toast.add({ title: "Task added.", type: "success" });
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
            <Label htmlFor="lc-title">Task *</Label>
            <Input id="lc-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select value={type} onValueChange={(v) => v && setType(v as LifecycleType)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="onboarding">Onboarding</SelectItem>
                  <SelectItem value="offboarding">Offboarding</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => v && setStatus(v as LifecycleTaskStatus)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="done">Done</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </ScrollArea>
      <div className="flex justify-end gap-2 border-t p-4">
        <Button type="button" variant="outline" onClick={close}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          Save Task
        </Button>
      </div>
    </form>
  );
}

export const employeesDrawers: Record<string, AppDrawerConfig<any, any>> = {
  employee: {
    title: "Employee",
    description: "Add or update a staff profile and base salary.",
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
  document: {
    title: "Employee Document",
    description: "Track contracts, ID cards & certificates.",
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
};
