import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useSync } from "xansync";
import { extractRelationId, type AppDrawerComponentProps } from "xanos";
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
  HrmDocumentModel,
  HrmEmployeeModel,
  HrmExpenseClaimModel,
  HrmLifecycleTaskModel,
  HrmSalaryStructureModel,
  type ExpenseClaimStatus,
  type HrmDocumentType,
  type LifecycleTaskStatus,
  type LifecycleType,
} from "../db";

function Footer({
  saving,
  close,
  label,
}: {
  saving: boolean;
  close: () => void;
  label: string;
}) {
  return (
    <div className="flex shrink-0 items-center justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
      <Button type="button" variant="outline" disabled={saving} onClick={close}>
        Cancel
      </Button>
      <Button type="submit" disabled={saving}>
        {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
        {label}
      </Button>
    </div>
  );
}

export function SalaryStructureDrawerContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<{ item?: any | null }, void>) {
  const workspace = useUserBranchWorkspace();
  const existing = props.item ?? null;
  const [name, setName] = useState(existing?.name ?? "");
  const [baseSalary, setBaseSalary] = useState(String(existing?.baseSalary ?? 0));
  const [housing, setHousing] = useState(String(existing?.housingAllowance ?? 0));
  const [transport, setTransport] = useState(String(existing?.transportAllowance ?? 0));
  const [medical, setMedical] = useState(String(existing?.medicalAllowance ?? 0));
  const [tax, setTax] = useState(String(existing?.taxDeduction ?? 0));
  const [otherDed, setOtherDed] = useState(String(existing?.otherDeduction ?? 0));
  const [note, setNote] = useState(existing?.note ?? "");
  const [saving, setSaving] = useState(false);

  if (!workspace) return null;

  const net =
    (Number(baseSalary) || 0) +
    (Number(housing) || 0) +
    (Number(transport) || 0) +
    (Number(medical) || 0) -
    (Number(tax) || 0) -
    (Number(otherDed) || 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const data = {
        organization: workspace.org.id,
        name: name.trim(),
        baseSalary: Number(baseSalary) || 0,
        housingAllowance: Number(housing) || 0,
        transportAllowance: Number(transport) || 0,
        medicalAllowance: Number(medical) || 0,
        taxDeduction: Number(tax) || 0,
        otherDeduction: Number(otherDed) || 0,
        note: note.trim() || null,
        status: "active" as const,
      };
      if (existing?.id) {
        await HrmSalaryStructureModel.update({ where: { id: Number(existing.id) }, data });
        toast.add({ title: `${data.name} updated.`, type: "success" });
      } else {
        await HrmSalaryStructureModel.create({ data });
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
            <Label>Structure Name *</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Junior Staff, Senior Manager"
              required
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Base Salary</Label>
              <Input type="number" min="0" step="0.01" value={baseSalary} onChange={(e) => setBaseSalary(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Housing Allowance</Label>
              <Input type="number" min="0" step="0.01" value={housing} onChange={(e) => setHousing(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Transport Allowance</Label>
              <Input type="number" min="0" step="0.01" value={transport} onChange={(e) => setTransport(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Medical Allowance</Label>
              <Input type="number" min="0" step="0.01" value={medical} onChange={(e) => setMedical(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Tax Deduction</Label>
              <Input type="number" min="0" step="0.01" value={tax} onChange={(e) => setTax(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Other Deduction</Label>
              <Input type="number" min="0" step="0.01" value={otherDed} onChange={(e) => setOtherDed(e.target.value)} />
            </div>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3.5 py-2.5 text-sm font-semibold">
            <span>Net Monthly Total</span>
            <span className="font-mono">
              {workspace.org.currency} {net.toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Note</Label>
            <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional notes..." />
          </div>
        </div>
      </ScrollArea>
      <Footer saving={saving} close={close} label={existing ? "Save Changes" : "Create Structure"} />
    </form>
  );
}

export function ExpenseClaimDrawerContent({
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

  const [employeeId, setEmployeeId] = useState(
    String(
      existing ? extractRelationId(existing.employee) : (props.defaultEmployeeId ?? ""),
    ),
  );
  const [title, setTitle] = useState(existing?.title ?? "");
  const [category, setCategory] = useState(existing?.category ?? "Travel");
  const [amount, setAmount] = useState(String(existing?.amount ?? ""));
  const [date, setDate] = useState(existing?.date ?? new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState<ExpenseClaimStatus>(existing?.status ?? "pending");
  const [note, setNote] = useState(existing?.note ?? "");
  const [saving, setSaving] = useState(false);

  if (!workspace) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId || !title.trim()) return;
    setSaving(true);
    try {
      const data = {
        organization: orgId,
        branch: workspace.branch.id,
        employee: Number(employeeId),
        title: title.trim(),
        category: category.trim() || "General",
        amount: Number(amount) || 0,
        date,
        status,
        note: note.trim() || null,
      };
      if (existing?.id) {
        await HrmExpenseClaimModel.update({ where: { id: Number(existing.id) }, data });
        toast.add({ title: "Expense claim updated.", type: "success" });
      } else {
        await HrmExpenseClaimModel.create({ data });
        toast.add({ title: "Expense claim submitted.", type: "success" });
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
          <div className="flex flex-col gap-1.5">
            <Label>Title *</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Client Visit Conveyance" required />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Category</Label>
              <Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Travel, Food, Supplies" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Amount ({workspace.org.currency})</Label>
              <Input type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Date</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => setStatus((v as ExpenseClaimStatus) || "pending")}>
                <SelectTrigger className="w-full">
                  <SelectValue>{status}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Note</Label>
            <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Receipt reference or details..." />
          </div>
        </div>
      </ScrollArea>
      <Footer saving={saving} close={close} label={existing ? "Save Changes" : "Submit Claim"} />
    </form>
  );
}

export function DocumentDrawerContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<{ item?: any | null }, void>) {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const existing = props.item ?? null;

  const empsState = useSync(
    () => (orgId ? HrmEmployeeModel.find({ where: { organization: orgId }, order: { name: "asc" } }) : Promise.resolve([])),
    [orgId],
  );
  const emps = empsState.data ?? [];

  const [employeeId, setEmployeeId] = useState(
    String(existing ? extractRelationId(existing.employee) : ""),
  );
  const [title, setTitle] = useState(existing?.title ?? "");
  const [type, setType] = useState<HrmDocumentType>(existing?.type ?? "contract");
  const [fileUrl, setFileUrl] = useState(existing?.fileUrl ?? "");
  const [expiresAt, setExpiresAt] = useState(existing?.expiresAt ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [saving, setSaving] = useState(false);

  if (!workspace) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId || !title.trim()) return;
    setSaving(true);
    try {
      const data = {
        organization: orgId,
        employee: Number(employeeId),
        title: title.trim(),
        type,
        fileUrl: fileUrl.trim() || null,
        expiresAt: expiresAt || null,
        note: note.trim() || null,
      };
      if (existing?.id) {
        await HrmDocumentModel.update({ where: { id: Number(existing.id) }, data });
        toast.add({ title: "Document updated.", type: "success" });
      } else {
        await HrmDocumentModel.create({ data });
        toast.add({ title: "Document added.", type: "success" });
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
          <div className="flex flex-col gap-1.5">
            <Label>Document Title *</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Employment Contract 2026" required />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Type</Label>
              <Select value={type} onValueChange={(v) => setType((v as HrmDocumentType) || "contract")}>
                <SelectTrigger className="w-full">
                  <SelectValue>{type.replace("_", " ")}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="contract">Contract</SelectItem>
                  <SelectItem value="id_card">ID Card / NID</SelectItem>
                  <SelectItem value="offer_letter">Offer Letter</SelectItem>
                  <SelectItem value="certificate">Certificate</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Expiry Date (optional)</Label>
              <Input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Document URL / Link (optional)</Label>
            <Input value={fileUrl} onChange={(e) => setFileUrl(e.target.value)} placeholder="https://drive.google.com/..." />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Note</Label>
            <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional notes..." />
          </div>
        </div>
      </ScrollArea>
      <Footer saving={saving} close={close} label={existing ? "Save Changes" : "Add Document"} />
    </form>
  );
}

export function LifecycleTaskDrawerContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<{ item?: any | null; defaultType?: LifecycleType }, void>) {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const existing = props.item ?? null;

  const empsState = useSync(
    () => (orgId ? HrmEmployeeModel.find({ where: { organization: orgId }, order: { name: "asc" } }) : Promise.resolve([])),
    [orgId],
  );
  const emps = empsState.data ?? [];

  const [employeeId, setEmployeeId] = useState(
    String(existing ? extractRelationId(existing.employee) : ""),
  );
  const [type, setType] = useState<LifecycleType>(
    existing?.type ?? props.defaultType ?? "onboarding",
  );
  const [title, setTitle] = useState(existing?.title ?? "");
  const [dueDate, setDueDate] = useState(existing?.dueDate ?? "");
  const [status, setStatus] = useState<LifecycleTaskStatus>(existing?.status ?? "pending");
  const [note, setNote] = useState(existing?.note ?? "");
  const [saving, setSaving] = useState(false);

  if (!workspace) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId || !title.trim()) return;
    setSaving(true);
    try {
      const data = {
        organization: orgId,
        employee: Number(employeeId),
        type,
        title: title.trim(),
        dueDate: dueDate || null,
        status,
        note: note.trim() || null,
      };
      if (existing?.id) {
        await HrmLifecycleTaskModel.update({ where: { id: Number(existing.id) }, data });
        toast.add({ title: "Task updated.", type: "success" });
      } else {
        await HrmLifecycleTaskModel.create({ data });
        toast.add({ title: "Checklist task added.", type: "success" });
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
          <div className="grid grid-cols-2 gap-1 rounded-lg border bg-muted/40 p-1">
            {(["onboarding", "offboarding"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={`rounded-md py-1.5 text-xs font-medium capitalize transition-colors ${
                  type === t ? "bg-background text-foreground shadow-xs" : "text-muted-foreground"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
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
          <div className="flex flex-col gap-1.5">
            <Label>Task Title *</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={type === "onboarding" ? "e.g. Issue ID Card & Email" : "e.g. Return Laptop & Access Keys"}
              required
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Due Date</Label>
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => setStatus((v as LifecycleTaskStatus) || "pending")}>
                <SelectTrigger className="w-full">
                  <SelectValue>{status.replace("_", " ")}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Note</Label>
            <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional details..." />
          </div>
        </div>
      </ScrollArea>
      <Footer saving={saving} close={close} label={existing ? "Save Changes" : "Add Task"} />
    </form>
  );
}
