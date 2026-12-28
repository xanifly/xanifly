import { useRef, useState } from "react";
import { Calendar as CalendarIcon, Camera, FileText, Loader2, Trash2, Upload, X } from "lucide-react";
import { useSync } from "xansync";
import { extractRelationId, type AppDrawerConfig, type AppDrawerComponentProps } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Button,
  Calendar,
  Input,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsList,
  TabsTrigger,
  Textarea,
  toast,
} from "xanos/ui";
import { Finance } from "@xanos/finance/ledger";
import { employeesPermission } from "./permission";
import {
  EmployeeApplicantModel,
  EmployeeDepartmentModel,
  EmployeeDesignationModel,
  EmployeeDocumentModel,
  EmployeeModel,
  EmployeeExpenseClaimModel,
  EmployeeJobModel,
  EmployeeLeaveModel,
  EmployeeLifecycleTaskModel,
  EmployeePerformanceModel,
  EmployeeSalaryStructureModel,
  EmployeeTrainingModel,
  type ApplicantStage,
  type EmployeeBloodGroup,
  type EmployeeDocumentType,
  type EmployeeGender,
  type EmployeePaymentMethod,
  type EmployeeStatus,
  type EmploymentType,
  type ExpenseClaimStatus,
  type JobStatus,
  type LeaveStatus,
  type LeaveType,
  type LifecycleTaskStatus,
  type LifecycleType,
  type TrainingStatus,
} from "./db";

function toDateInputValue(val: unknown): string {
  if (!val) return "";
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  const s = String(val);
  return s.length >= 10 ? s.slice(0, 10) : s;
}

function parseYmdDate(ymd?: string): Date | undefined {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return undefined;
  const d = new Date(`${ymd}T00:00:00`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function formatYmdDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatDisplayDate(ymd?: string): string {
  const d = parseYmdDate(ymd);
  if (!d) return "";
  return d.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function DatePickerField({
  value,
  onChange,
  placeholder = "Select date",
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = parseYmdDate(value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            className="h-9 w-full justify-between px-3 text-left text-sm font-normal shadow-xs"
          >
            <span className={selected ? "text-foreground" : "text-muted-foreground"}>
              {selected ? formatDisplayDate(value) : placeholder}
            </span>
            <span className="ml-auto flex shrink-0 items-center gap-1">
              {selected && (
                <span
                  role="button"
                  tabIndex={0}
                  aria-label="Clear date"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    onChange("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.stopPropagation();
                      e.preventDefault();
                      onChange("");
                    }
                  }}
                  className="flex size-4 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-3.5" />
                </span>
              )}
              <CalendarIcon className="size-4 text-muted-foreground" />
            </span>
          </Button>
        }
      />
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          selected={selected}
          defaultMonth={selected}
          onSelect={(d) => {
            onChange(d ? formatYmdDate(d) : "");
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

const BLOOD_GROUPS: EmployeeBloodGroup[] = [
  "A+",
  "A-",
  "B+",
  "B-",
  "O+",
  "O-",
  "AB+",
  "AB-",
];

const STATUS_LABELS: Record<EmployeeStatus, string> = {
  active: "Active",
  probation: "Probation",
  on_leave: "On Leave",
  suspended: "Suspended",
  resigned: "Resigned",
  terminated: "Terminated",
};

const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  full_time: "Full Time",
  part_time: "Part Time",
  contract: "Contract",
  intern: "Intern",
  probation: "Probation",
};

const PAYMENT_METHOD_LABELS: Record<EmployeePaymentMethod, string> = {
  cash: "Cash",
  bank: "Bank Transfer",
  bkash: "bKash",
  nagad: "Nagad",
  rocket: "Rocket",
};

function EmployeeDrawerContent({ props, close, success }: AppDrawerComponentProps<{ employee?: any; item?: any }>) {
  const workspace = useUserBranchWorkspace();
  const existing = props?.employee ?? props?.item ?? null;
  const isEdit = Boolean(existing?.id);
  const canPayroll = employeesPermission.has("payroll");

  const [tab, setTab] = useState<"basic" | "job" | "salary" | "emergency">("basic");

  // Photo (uploaded directly to Cloudflare R2 via XQL.file)
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState<string>(
    typeof existing?.avatar === "string" ? existing.avatar : "",
  );

  // Basic & Identity
  const [employeeCode, setEmployeeCode] = useState(String(existing?.employeeCode ?? ""));
  const [name, setName] = useState(String(existing?.name ?? ""));
  const [phone, setPhone] = useState(String(existing?.phone ?? ""));
  const [email, setEmail] = useState(String(existing?.email ?? ""));
  const [dateOfBirth, setDateOfBirth] = useState(toDateInputValue(existing?.dateOfBirth));
  const [gender, setGender] = useState<string>(String(existing?.gender ?? ""));
  const [nidNumber, setNidNumber] = useState(String(existing?.nidNumber ?? ""));
  const [bloodGroup, setBloodGroup] = useState<string>(String(existing?.bloodGroup ?? ""));

  // Job & Organization
  const [departmentId, setDepartmentId] = useState<string>(() => {
    const id = extractRelationId(existing?.department);
    return id > 0 ? String(id) : "";
  });
  const [designationId, setDesignationId] = useState<string>(() => {
    const id = extractRelationId(existing?.designation);
    return id > 0 ? String(id) : "";
  });
  const [managerId, setManagerId] = useState<string>(() =>
    existing?.managerId ? String(existing.managerId) : "",
  );
  const [employmentType, setEmploymentType] = useState<EmploymentType>(
    (existing?.employmentType as EmploymentType) || "full_time",
  );
  const [status, setStatus] = useState<EmployeeStatus>(
    (existing?.status as EmployeeStatus) || "active",
  );
  const [joinedAt, setJoinedAt] = useState(toDateInputValue(existing?.joinedAt));
  const [probationEndsAt, setProbationEndsAt] = useState(
    toDateInputValue(existing?.probationEndsAt),
  );

  // Salary & Payment
  const [salaryStructureId, setSalaryStructureId] = useState<string>(() => {
    const id = extractRelationId(existing?.salaryStructure);
    return id > 0 ? String(id) : "";
  });
  const [baseSalary, setBaseSalary] = useState(String(existing?.baseSalary ?? "0"));
  const [paymentMethod, setPaymentMethod] = useState<EmployeePaymentMethod>(
    (existing?.paymentMethod as EmployeePaymentMethod) || "cash",
  );
  const [bankName, setBankName] = useState(String(existing?.bankName ?? ""));
  const [bankAccountName, setBankAccountName] = useState(
    String(existing?.bankAccountName ?? ""),
  );
  const [bankAccountNumber, setBankAccountNumber] = useState(
    String(existing?.bankAccountNumber ?? ""),
  );

  // Address, Emergency & Note
  const [address, setAddress] = useState(String(existing?.address ?? ""));
  const [emergencyContactName, setEmergencyContactName] = useState(
    String(existing?.emergencyContactName ?? ""),
  );
  const [emergencyContactRelation, setEmergencyContactRelation] = useState(
    String(existing?.emergencyContactRelation ?? ""),
  );
  const [emergencyContactPhone, setEmergencyContactPhone] = useState(
    String(existing?.emergencyContactPhone ?? ""),
  );
  const [note, setNote] = useState(String(existing?.note ?? ""));
  const [saving, setSaving] = useState(false);

  const { data: orgOptions } = useSync(async () => {
    if (!workspace?.org.id) {
      return {
        departments: [],
        designations: [],
        employees: [],
        salaryStructures: [],
      };
    }
    const [departments, designations, employees, salaryStructures] = await Promise.all([
      EmployeeDepartmentModel.find({
        where: { organization: workspace.org.id },
        order: { name: "asc" },
      }),
      EmployeeDesignationModel.find({
        where: { organization: workspace.org.id },
        order: { title: "asc" },
      }),
      EmployeeModel.find({
        where: { organization: workspace.org.id },
        order: { name: "asc" },
      }),
      canPayroll
        ? EmployeeSalaryStructureModel.find({
            where: { organization: workspace.org.id },
            order: { name: "asc" },
          })
        : Promise.resolve([]),
    ]);
    return {
      departments: (departments ?? []).filter((d: any) => d.status !== "inactive"),
      designations: (designations ?? []).filter((d: any) => d.status !== "inactive"),
      employees: (employees ?? []).filter(
        (emp: any) => Number(emp.id) !== Number(existing?.id ?? 0),
      ),
      salaryStructures: (salaryStructures ?? []).filter(
        (s: any) => s.status !== "inactive",
      ),
    };
  }, [workspace?.org.id, existing?.id]);

  if (!workspace) return null;

  const departments = orgOptions?.departments ?? [];
  const allDesignations = orgOptions?.designations ?? [];
  const managers = orgOptions?.employees ?? [];
  const salaryStructures = orgOptions?.salaryStructures ?? [];
  const selectedDeptIdNum = departmentId ? Number(departmentId) : 0;
  const designations = selectedDeptIdNum
    ? allDesignations.filter((des: any) => {
        const deptId = extractRelationId(des.department);
        return !deptId || deptId === selectedDeptIdNum;
      })
    : allDesignations;

  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "EM";

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.add({ title: "Photo must be under 2 MB.", type: "error" });
      return;
    }
    setAvatarFile(file);
    setRemoveAvatar(false);
    setAvatarPreview((prev) => {
      if (prev.startsWith("blob:")) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
  };

  const handleRemoveAvatar = () => {
    setAvatarFile(null);
    setRemoveAvatar(true);
    setAvatarPreview((prev) => {
      if (prev.startsWith("blob:")) URL.revokeObjectURL(prev);
      return "";
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setTab("basic");
      toast.add({ title: "Employee name is required.", type: "error" });
      return;
    }
    setSaving(true);
    try {
      const code =
        employeeCode.trim() ||
        (!isEdit
          ? `EMP-${String(Date.now()).slice(-4)}`
          : null);

      const data = {
        organization: workspace.org.id,
        branch: workspace.branch.id,
        employeeCode: code,
        name: name.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        dateOfBirth: dateOfBirth.trim() || null,
        gender: gender ? (gender as EmployeeGender) : null,
        nidNumber: nidNumber.trim() || null,
        bloodGroup: bloodGroup ? (bloodGroup as EmployeeBloodGroup) : null,
        department: departmentId ? Number(departmentId) : null,
        designation: designationId ? Number(designationId) : null,
        managerId: managerId ? Number(managerId) : null,
        employmentType,
        status,
        joinedAt: joinedAt ? new Date(`${joinedAt}T00:00:00`) : null,
        probationEndsAt: probationEndsAt.trim() || null,
        ...(canPayroll
          ? {
              salaryStructure: salaryStructureId ? Number(salaryStructureId) : null,
              baseSalary: Math.max(0, Number(baseSalary) || 0),
              paymentMethod,
              bankName: bankName.trim() || null,
              bankAccountName: bankAccountName.trim() || null,
              bankAccountNumber: bankAccountNumber.trim() || null,
            }
          : {}),
        address: address.trim() || null,
        emergencyContactName: emergencyContactName.trim() || null,
        emergencyContactRelation: emergencyContactRelation.trim() || null,
        emergencyContactPhone: emergencyContactPhone.trim() || null,
        note: note.trim() || null,
        ...(avatarFile
          ? { avatar: avatarFile }
          : removeAvatar
            ? { avatar: null }
            : {}),
      };

      let saved: any = existing;
      if (isEdit && existing?.id) {
        await EmployeeModel.update({ where: { id: existing.id }, data });
        saved = await EmployeeModel.findById(existing.id);
        toast.add({ title: "Employee updated.", type: "success" });
      } else {
        const res = await EmployeeModel.create({ data });
        const id = Number((Array.isArray(res) ? res[0]?.id : (res as any)?.id) ?? 0);
        saved = id ? await EmployeeModel.findById(id) : res;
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
      <div className="border-b px-5 pt-3">
        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList variant="line">
            <TabsTrigger value="basic">Basic &amp; ID</TabsTrigger>
            <TabsTrigger value="job">Job &amp; Status</TabsTrigger>
            {canPayroll && (
              <TabsTrigger value="salary">Salary &amp; Bank</TabsTrigger>
            )}
            <TabsTrigger value="emergency">Address &amp; Emergency</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-4 p-5">
          {tab === "basic" && (
            <>
              {/* Photo Upload */}
              <div className="flex items-center gap-4 rounded-xl border bg-muted/20 p-4">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="relative flex size-16 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border bg-muted transition-opacity hover:opacity-90"
                  title="Choose employee photo"
                >
                  {avatarPreview ? (
                    <img
                      src={avatarPreview}
                      alt={name || "Employee"}
                      className="size-full object-cover"
                    />
                  ) : (
                    <span className="text-base font-semibold text-muted-foreground">
                      {initials}
                    </span>
                  )}
                </button>
                <div className="flex flex-1 flex-col gap-1.5">
                  <div className="text-sm font-medium">Employee Photo</div>
                  <p className="text-xs text-muted-foreground">
                    JPG, PNG, or WebP up to 2 MB.
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1.5 text-xs"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Camera className="size-3.5" />
                      {avatarPreview ? "Change Photo" : "Upload Photo"}
                    </Button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleAvatarChange}
                      className="sr-only"
                    />
                    {avatarPreview && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 text-xs text-destructive hover:text-destructive"
                        onClick={handleRemoveAvatar}
                      >
                        <Trash2 className="mr-1 size-3.5" />
                        Remove
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="emp-name">Full Name *</Label>
                  <Input
                    id="emp-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Tanvir Ahmed"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="emp-code">Employee ID</Label>
                  <Input
                    id="emp-code"
                    value={employeeCode}
                    onChange={(e) => setEmployeeCode(e.target.value)}
                    placeholder="Auto (EMP-xxxx)"
                    className="font-mono"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="emp-phone">Phone</Label>
                  <Input
                    id="emp-phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="emp-email">Email</Label>
                  <Input
                    id="emp-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="flex flex-col gap-1.5">
                  <Label>Date of Birth</Label>
                  <DatePickerField
                    value={dateOfBirth}
                    onChange={setDateOfBirth}
                    placeholder="Select date of birth"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Gender</Label>
                  <Select
                    value={gender || null}
                    onValueChange={(v) => setGender(v ? String(v) : "")}
                  >
                    <SelectTrigger
                      className="w-full"
                      onClear={gender ? () => setGender("") : undefined}
                      clearLabel="Clear gender"
                    >
                      <SelectValue placeholder="Select gender">
                        {gender
                          ? gender.charAt(0).toUpperCase() + gender.slice(1)
                          : "Select gender"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="female">Female</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Blood Group</Label>
                  <Select
                    value={bloodGroup || null}
                    onValueChange={(v) => setBloodGroup(v ? String(v) : "")}
                  >
                    <SelectTrigger
                      className="w-full"
                      onClear={bloodGroup ? () => setBloodGroup("") : undefined}
                      clearLabel="Clear blood group"
                    >
                      <SelectValue placeholder="Select group">
                        {bloodGroup || "Select group"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {BLOOD_GROUPS.map((bg) => (
                        <SelectItem key={bg} value={bg}>
                          {bg}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="emp-nid">NID / Passport Number</Label>
                <Input
                  id="emp-nid"
                  value={nidNumber}
                  onChange={(e) => setNidNumber(e.target.value)}
                  placeholder="National ID or Passport number"
                  className="font-mono"
                />
              </div>
            </>
          )}

          {tab === "job" && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Department</Label>
                  <Select
                    value={departmentId || null}
                    onValueChange={(v) => {
                      const next = v ? String(v) : "";
                      setDepartmentId(next);
                      const nextId = next ? Number(next) : 0;
                      if (nextId && designationId) {
                        const stillValid = allDesignations.some((des: any) => {
                          const deptId = extractRelationId(des.department);
                          return (
                            String(des.id) === designationId &&
                            (!deptId || deptId === nextId)
                          );
                        });
                        if (!stillValid) setDesignationId("");
                      }
                    }}
                  >
                    <SelectTrigger
                      className="w-full"
                      onClear={departmentId ? () => setDepartmentId("") : undefined}
                      clearLabel="Clear department"
                    >
                      <SelectValue placeholder="Select department">
                        {departmentId
                          ? (departments.find((d: any) => String(d.id) === departmentId)?.name ?? "Select department")
                          : "Select department"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {departments.map((d: any) => (
                        <SelectItem key={d.id} value={String(d.id)}>
                          {d.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Designation</Label>
                  <Select
                    value={designationId || null}
                    onValueChange={(v) => {
                      const next = v ? String(v) : "";
                      setDesignationId(next);
                      if (next) {
                        const des = allDesignations.find((d: any) => String(d.id) === next);
                        const linkedDeptId = extractRelationId(des?.department);
                        if (linkedDeptId > 0) setDepartmentId(String(linkedDeptId));
                      }
                    }}
                  >
                    <SelectTrigger
                      className="w-full"
                      onClear={designationId ? () => setDesignationId("") : undefined}
                      clearLabel="Clear designation"
                    >
                      <SelectValue placeholder="Select designation">
                        {designationId
                          ? (designations.find((d: any) => String(d.id) === designationId)?.title ??
                            allDesignations.find((d: any) => String(d.id) === designationId)?.title ??
                            "Select designation")
                          : "Select designation"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {designations.map((d: any) => (
                        <SelectItem key={d.id} value={String(d.id)}>
                          {d.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Reports To (Manager)</Label>
                <Select
                  value={managerId || null}
                  onValueChange={(v) => setManagerId(v ? String(v) : "")}
                >
                  <SelectTrigger
                    className="w-full"
                    onClear={managerId ? () => setManagerId("") : undefined}
                    clearLabel="Clear manager"
                  >
                    <SelectValue placeholder="Select manager">
                      {managerId
                        ? (managers.find((m: any) => String(m.id) === managerId)?.name ?? "Select manager")
                        : "Select manager"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {managers.map((m: any) => (
                      <SelectItem key={m.id} value={String(m.id)}>
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Employment Type</Label>
                  <Select
                    value={employmentType}
                    onValueChange={(v) => v && setEmploymentType(v as EmploymentType)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {EMPLOYMENT_TYPE_LABELS[employmentType] ?? employmentType}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(EMPLOYMENT_TYPE_LABELS) as EmploymentType[]).map((key) => (
                        <SelectItem key={key} value={key}>
                          {EMPLOYMENT_TYPE_LABELS[key]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <Select
                    value={status}
                    onValueChange={(v) => v && setStatus(v as EmployeeStatus)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>{STATUS_LABELS[status] ?? status}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(STATUS_LABELS) as EmployeeStatus[]).map((key) => (
                        <SelectItem key={key} value={key}>
                          {STATUS_LABELS[key]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label>Joined Date</Label>
                  <DatePickerField
                    value={joinedAt}
                    onChange={setJoinedAt}
                    placeholder="Select joined date"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Probation End Date</Label>
                  <DatePickerField
                    value={probationEndsAt}
                    onChange={setProbationEndsAt}
                    placeholder="Select end date"
                  />
                </div>
              </div>
            </>
          )}

          {canPayroll && tab === "salary" && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Salary Structure</Label>
                  <Select
                    value={salaryStructureId || null}
                    onValueChange={(v) => {
                      const next = v ? String(v) : "";
                      setSalaryStructureId(next);
                      if (next) {
                        const struct = salaryStructures.find(
                          (s: any) => String(s.id) === next,
                        );
                        if (struct) {
                          setBaseSalary(String(struct.baseSalary ?? 0));
                        }
                      }
                    }}
                  >
                    <SelectTrigger
                      className="w-full"
                      onClear={
                        salaryStructureId
                          ? () => setSalaryStructureId("")
                          : undefined
                      }
                      clearLabel="Clear salary structure"
                    >
                      <SelectValue placeholder="Select structure">
                        {salaryStructureId
                          ? (salaryStructures.find(
                              (s: any) => String(s.id) === salaryStructureId,
                            )?.name ?? "Select structure")
                          : "Select structure"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {salaryStructures.map((s: any) => (
                        <SelectItem key={s.id} value={String(s.id)}>
                          {s.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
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
              </div>

              <div className="space-y-1.5">
                <Label>Payment Method</Label>
                <Select
                  value={paymentMethod}
                  onValueChange={(v) =>
                    v && setPaymentMethod(v as EmployeePaymentMethod)
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      {PAYMENT_METHOD_LABELS[paymentMethod] ?? paymentMethod}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(PAYMENT_METHOD_LABELS) as EmployeePaymentMethod[]).map(
                      (key) => (
                        <SelectItem key={key} value={key}>
                          {PAYMENT_METHOD_LABELS[key]}
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
              </div>

              {paymentMethod !== "cash" && (
                <div className="grid gap-3 border-t pt-4 sm:grid-cols-2">
                  {paymentMethod === "bank" && (
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="emp-bank-name">Bank Name</Label>
                      <Input
                        id="emp-bank-name"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        placeholder="e.g. Dutch-Bangla Bank"
                      />
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <Label htmlFor="emp-acc-name">
                      {paymentMethod === "bank"
                        ? "Account Holder Name"
                        : "Account Name"}
                    </Label>
                    <Input
                      id="emp-acc-name"
                      value={bankAccountName}
                      onChange={(e) => setBankAccountName(e.target.value)}
                      placeholder="Full name"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="emp-acc-no">
                      {paymentMethod === "bank"
                        ? "Account Number"
                        : `${PAYMENT_METHOD_LABELS[paymentMethod]} Number`}
                    </Label>
                    <Input
                      id="emp-acc-no"
                      value={bankAccountNumber}
                      onChange={(e) => setBankAccountNumber(e.target.value)}
                      placeholder={
                        paymentMethod === "bank"
                          ? "Account number"
                          : "01XXXXXXXXX"
                      }
                      className="font-mono"
                    />
                  </div>
                </div>
              )}
            </>
          )}

          {tab === "emergency" && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="emp-address">Present Address</Label>
                <Textarea
                  id="emp-address"
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House, road, area, city..."
                />
              </div>

              <div className="space-y-3 border-t pt-4">
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Emergency Contact
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="emp-ec-name">Contact Name</Label>
                    <Input
                      id="emp-ec-name"
                      value={emergencyContactName}
                      onChange={(e) => setEmergencyContactName(e.target.value)}
                      placeholder="Full name"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="emp-ec-rel">Relation</Label>
                    <Input
                      id="emp-ec-rel"
                      value={emergencyContactRelation}
                      onChange={(e) =>
                        setEmergencyContactRelation(e.target.value)
                      }
                      placeholder="e.g. Father, Spouse"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="emp-ec-phone">Phone</Label>
                    <Input
                      id="emp-ec-phone"
                      value={emergencyContactPhone}
                      onChange={(e) => setEmergencyContactPhone(e.target.value)}
                      placeholder="01XXXXXXXXX"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="emp-note">Internal Note</Label>
                <Textarea
                  id="emp-note"
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Reference, skills, or any internal remarks..."
                />
              </div>
            </>
          )}
        </div>
      </ScrollArea>

      <div className="flex justify-end gap-2 border-t p-4">
        <Button type="button" variant="outline" onClick={close}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          {isEdit ? "Save Changes" : "Add Employee"}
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
        await EmployeeDepartmentModel.update({ where: { id: existing.id }, data });
        toast.add({ title: "Department updated.", type: "success" });
      } else {
        await EmployeeDepartmentModel.create({ data });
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
    () => (orgId ? EmployeeDepartmentModel.find({ where: { organization: orgId }, order: { name: "asc" } }) : Promise.resolve([])),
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
        await EmployeeDesignationModel.update({ where: { id: existing.id }, data });
        toast.add({ title: "Designation updated.", type: "success" });
      } else {
        await EmployeeDesignationModel.create({ data });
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
            <Select
              value={departmentId || null}
              onValueChange={(v) => setDepartmentId(v ? String(v) : "")}
            >
              <SelectTrigger
                className="w-full"
                onClear={departmentId ? () => setDepartmentId("") : undefined}
                clearLabel="Clear department"
              >
                <SelectValue placeholder="Select department">
                  {departmentId
                    ? ((deptsState.data ?? []).find((d: any) => String(d.id) === departmentId)?.name ?? "Select department")
                    : "Select department"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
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

const DOCUMENT_TYPE_LABELS: Record<EmployeeDocumentType, string> = {
  nid_card: "NID Card",
  passport: "Passport",
  driving_license: "Driving License",
  birth_certificate: "Birth Certificate",
  resume_cv: "Resume / CV",
  offer_letter: "Offer Letter",
  appointment_letter: "Appointment Letter",
  contract: "Employment Contract",
  nda: "NDA / Confidentiality",
  academic_certificate: "Academic Certificate",
  experience_certificate: "Experience Certificate",
  training_certificate: "Training Certificate",
  tin_certificate: "TIN / Tax Certificate",
  bank_document: "Bank / Cheque Document",
  medical_report: "Medical / Health Report",
  police_clearance: "Police Clearance",
  visa_work_permit: "Visa / Work Permit",
  salary_slip: "Salary Slip / Payslip",
  promotion_letter: "Promotion / Increment Letter",
  warning_letter: "Warning / Notice Letter",
  resignation_letter: "Resignation / Relieving Letter",
  id_card: "Company ID Card",
  certificate: "Certificate",
  other: "Other",
};

function DocumentDrawerContent({ props, close, success }: AppDrawerComponentProps<{ document?: any; item?: any }>) {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const existing = props?.document ?? props?.item ?? null;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const empState = useSync(
    () => (orgId ? EmployeeModel.find({ where: { organization: orgId }, order: { name: "asc" } }) : Promise.resolve([])),
    [orgId],
  );
  const [employeeId, setEmployeeId] = useState(
    existing?.employee ? String(extractRelationId(existing.employee)) : "",
  );
  const [title, setTitle] = useState(String(existing?.title ?? ""));
  const [type, setType] = useState<EmployeeDocumentType>(
    (existing?.type as EmployeeDocumentType) || "contract",
  );
  const [docFile, setDocFile] = useState<File | null>(null);
  const [removeFile, setRemoveFile] = useState(false);
  const [existingFileUrl, setExistingFileUrl] = useState<string>(
    typeof existing?.fileUrl === "string" ? existing.fileUrl : "",
  );
  const [expiresAt, setExpiresAt] = useState(toDateInputValue(existing?.expiresAt));
  const [note, setNote] = useState(String(existing?.note ?? ""));
  const [saving, setSaving] = useState(false);

  if (!workspace) return null;

  const employees = empState.data ?? [];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.add({ title: "File must be under 10 MB.", type: "error" });
      return;
    }
    setDocFile(file);
    setRemoveFile(false);
    if (type === "other" && !title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, ""));
    }
  };

  const handleRemoveFile = () => {
    setDocFile(null);
    setRemoveFile(true);
    setExistingFileUrl("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedTitle =
      type === "other" ? title.trim() : DOCUMENT_TYPE_LABELS[type];
    if (!employeeId || (type === "other" && !resolvedTitle)) {
      toast.add({
        title:
          type === "other"
            ? "Employee and document title are required."
            : "Please select an employee.",
        type: "error",
      });
      return;
    }
    setSaving(true);
    try {
      const data = {
        organization: workspace.org.id,
        employee: Number(employeeId),
        title: resolvedTitle,
        type,
        expiresAt: expiresAt.trim() || null,
        note: note.trim() || null,
        ...(docFile
          ? { fileUrl: docFile }
          : removeFile
            ? { fileUrl: null }
            : {}),
      };
      if (existing?.id) {
        await EmployeeDocumentModel.update({ where: { id: existing.id }, data });
        toast.add({ title: "Document updated.", type: "success" });
      } else {
        await EmployeeDocumentModel.create({ data });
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
            <Select
              value={employeeId || null}
              onValueChange={(v) => setEmployeeId(v ? String(v) : "")}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select employee">
                  {employeeId
                    ? (employees.find((emp: any) => String(emp.id) === employeeId)?.name ?? "Select employee")
                    : "Select employee"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {employees.map((emp: any) => (
                  <SelectItem key={emp.id} value={String(emp.id)}>
                    {emp.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Type *</Label>
              <Select
                value={type}
                onValueChange={(v) => {
                  if (!v) return;
                  const next = v as EmployeeDocumentType;
                  setType(next);
                  if (next !== "other") {
                    setTitle(DOCUMENT_TYPE_LABELS[next]);
                  } else if (title === DOCUMENT_TYPE_LABELS[type]) {
                    setTitle("");
                  }
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {DOCUMENT_TYPE_LABELS[type] ?? type}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(DOCUMENT_TYPE_LABELS) as EmployeeDocumentType[]).map(
                    (key) => (
                      <SelectItem key={key} value={key}>
                        {DOCUMENT_TYPE_LABELS[key]}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Expiry Date</Label>
              <DatePickerField
                value={expiresAt}
                onChange={setExpiresAt}
                placeholder="No expiry"
              />
            </div>
          </div>

          {type === "other" && (
            <div className="space-y-1.5">
              <Label htmlFor="doc-title">Document Title *</Label>
              <Input
                id="doc-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Resume / CV, TIN Certificate"
                required
              />
            </div>
          )}

          {/* File Upload (Cloudflare R2 via xansql XQL.file) */}
          <div className="space-y-1.5">
            <Label>Document File</Label>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="sr-only"
            />
            {docFile || existingFileUrl ? (
              <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/20 px-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <FileText className="size-4 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium">
                      {docFile ? docFile.name : "Uploaded document"}
                    </div>
                    {docFile && (
                      <div className="text-[11px] text-muted-foreground">
                        {(docFile.size / 1024).toFixed(1)} KB
                      </div>
                    )}
                    {!docFile && existingFileUrl && (
                      <a
                        href={existingFileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-primary hover:underline"
                      >
                        Open current file
                      </a>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Replace
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    className="text-destructive hover:text-destructive"
                    onClick={handleRemoveFile}
                    title="Remove file"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed bg-muted/15 px-4 py-6 text-center transition-colors hover:border-primary/50 hover:bg-muted/30"
              >
                <Upload className="size-5 text-muted-foreground" />
                <div className="text-xs font-medium">Click to upload file</div>
                <div className="text-[11px] text-muted-foreground">
                  PDF, JPG, PNG, or WebP (max 10 MB)
                </div>
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="doc-note">Note</Label>
            <Textarea
              id="doc-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional notes about this document..."
            />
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
    () => (orgId ? EmployeeModel.find({ where: { organization: orgId }, order: { name: "asc" } }) : Promise.resolve([])),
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
        await EmployeeLifecycleTaskModel.update({ where: { id: existing.id }, data });
        toast.add({ title: "Task updated.", type: "success" });
      } else {
        await EmployeeLifecycleTaskModel.create({ data });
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

function SalaryStructureDrawerContent({ props, close, success }: AppDrawerComponentProps<{ structure?: any; item?: any }>) {
  const workspace = useUserBranchWorkspace();
  const existing = props?.structure ?? props?.item ?? null;
  const [name, setName] = useState(String(existing?.name ?? ""));
  const [baseSalary, setBaseSalary] = useState(String(existing?.baseSalary ?? "0"));
  const [allowances, setAllowances] = useState(String(existing?.allowances ?? "0"));
  const [deductions, setDeductions] = useState(String(existing?.deductions ?? "0"));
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
        baseSalary: Math.max(0, Number(baseSalary) || 0),
        allowances: Math.max(0, Number(allowances) || 0),
        deductions: Math.max(0, Number(deductions) || 0),
      };
      if (existing?.id) {
        await EmployeeSalaryStructureModel.update({ where: { id: existing.id }, data });
        toast.add({ title: "Salary structure updated.", type: "success" });
      } else {
        await EmployeeSalaryStructureModel.create({ data });
        toast.add({ title: "Salary structure created.", type: "success" });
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
            <Label htmlFor="ss-name">Structure Name *</Label>
            <Input id="ss-name" value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. Sales Executive" />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="ss-base">Base Salary</Label>
              <Input id="ss-base" type="number" min="0" step="0.01" value={baseSalary} onChange={(e) => setBaseSalary(e.target.value)} className="font-mono" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ss-allow">Allowances</Label>
              <Input id="ss-allow" type="number" min="0" step="0.01" value={allowances} onChange={(e) => setAllowances(e.target.value)} className="font-mono" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ss-ded">Deductions</Label>
              <Input id="ss-ded" type="number" min="0" step="0.01" value={deductions} onChange={(e) => setDeductions(e.target.value)} className="font-mono" />
            </div>
          </div>
        </div>
      </ScrollArea>
      <div className="flex justify-end gap-2 border-t p-4">
        <Button type="button" variant="outline" onClick={close}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          Save Structure
        </Button>
      </div>
    </form>
  );
}

function LeaveDrawerContent({ props, close, success }: AppDrawerComponentProps<{ leave?: any; item?: any }>) {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const existing = props?.leave ?? props?.item ?? null;
  const empState = useSync(
    () => (orgId ? EmployeeModel.find({ where: { organization: orgId }, order: { name: "asc" } }) : Promise.resolve([])),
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
        await EmployeeLeaveModel.update({ where: { id: existing.id }, data });
        toast.add({ title: "Leave updated.", type: "success" });
      } else {
        await EmployeeLeaveModel.create({ data });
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
            <div className="flex flex-col gap-1.5">
              <Label>From</Label>
              <DatePickerField
                value={startDate}
                onChange={setStartDate}
                placeholder="Start date"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>To</Label>
              <DatePickerField
                value={endDate}
                onChange={setEndDate}
                placeholder="End date"
              />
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

function ExpenseClaimDrawerContent({ props, close, success }: AppDrawerComponentProps<{ claim?: any; item?: any }>) {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const existing = props?.claim ?? props?.item ?? null;
  const empState = useSync(
    () => (orgId ? EmployeeModel.find({ where: { organization: orgId }, order: { name: "asc" } }) : Promise.resolve([])),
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
        await EmployeeExpenseClaimModel.update({ where: { id: claimId }, data });
        toast.add({ title: "Expense claim updated.", type: "success" });
      } else {
        const res = await EmployeeExpenseClaimModel.create({ data });
        claimId = Number((Array.isArray(res) ? res[0]?.id : (res as any)?.id) ?? 0);
        toast.add({ title: "Expense claim submitted.", type: "success" });
      }
      if (claimId && status === "paid" && existing?.status !== "paid" && safeAmount > 0) {
        void Finance.recordOut({
          orgId: workspace.org.id,
          branchId: workspace.branch.id,
          amount: safeAmount,
          sourceApp: "employees",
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
                  <SelectItem value="paid">Paid</SelectItem>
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

function PerformanceDrawerContent({ props, close, success }: AppDrawerComponentProps<{ review?: any; item?: any }>) {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const existing = props?.review ?? props?.item ?? null;
  const empState = useSync(
    () => (orgId ? EmployeeModel.find({ where: { organization: orgId }, order: { name: "asc" } }) : Promise.resolve([])),
    [orgId],
  );
  const [employeeId, setEmployeeId] = useState(
    existing?.employee ? String(extractRelationId(existing.employee)) : "",
  );
  const [period, setPeriod] = useState(String(existing?.period ?? ""));
  const [rating, setRating] = useState(String(existing?.rating ?? "4"));
  const [feedback, setFeedback] = useState(String(existing?.feedback ?? ""));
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
        employee: Number(employeeId),
        period: period.trim() || "Q4 2026",
        rating: Math.max(1, Math.min(5, Number(rating) || 4)),
        feedback: feedback.trim() || null,
      };
      if (existing?.id) {
        await EmployeePerformanceModel.update({ where: { id: existing.id }, data });
        toast.add({ title: "Review updated.", type: "success" });
      } else {
        await EmployeePerformanceModel.create({ data });
        toast.add({ title: "Review added.", type: "success" });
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
              <Label htmlFor="pf-period">Period</Label>
              <Input id="pf-period" value={period} onChange={(e) => setPeriod(e.target.value)} placeholder="e.g. Q4 2026" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pf-rating">Rating (1–5)</Label>
              <Input id="pf-rating" type="number" min="1" max="5" step="0.1" value={rating} onChange={(e) => setRating(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pf-feedback">Feedback</Label>
            <Textarea id="pf-feedback" rows={3} value={feedback} onChange={(e) => setFeedback(e.target.value)} />
          </div>
        </div>
      </ScrollArea>
      <div className="flex justify-end gap-2 border-t p-4">
        <Button type="button" variant="outline" onClick={close}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          Save Review
        </Button>
      </div>
    </form>
  );
}

function TrainingDrawerContent({ props, close, success }: AppDrawerComponentProps<{ training?: any; item?: any }>) {
  const workspace = useUserBranchWorkspace();
  const existing = props?.training ?? props?.item ?? null;
  const [title, setTitle] = useState(String(existing?.title ?? ""));
  const [instructor, setInstructor] = useState(String(existing?.trainer ?? existing?.instructor ?? ""));
  const [status, setStatus] = useState<TrainingStatus>(
    (existing?.status as TrainingStatus) || "planned",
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
        trainer: instructor.trim() || null,
        startDate: existing?.startDate ? String(existing.startDate).slice(0, 10) : new Date().toISOString().slice(0, 10),
        status,
      };
      if (existing?.id) {
        await EmployeeTrainingModel.update({ where: { id: existing.id }, data });
        toast.add({ title: "Training updated.", type: "success" });
      } else {
        await EmployeeTrainingModel.create({ data });
        toast.add({ title: "Training created.", type: "success" });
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
            <Label htmlFor="tr-title">Program Title *</Label>
            <Input id="tr-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tr-inst">Instructor / Trainer</Label>
            <Input id="tr-inst" value={instructor} onChange={(e) => setInstructor(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select value={status} onValueChange={(v) => v && setStatus(v as TrainingStatus)}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="planned">Planned</SelectItem>
                <SelectItem value="ongoing">Ongoing</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </ScrollArea>
      <div className="flex justify-end gap-2 border-t p-4">
        <Button type="button" variant="outline" onClick={close}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          Save Training
        </Button>
      </div>
    </form>
  );
}

function JobDrawerContent({ props, close, success }: AppDrawerComponentProps<{ job?: any; item?: any }>) {
  const workspace = useUserBranchWorkspace();
  const existing = props?.job ?? props?.item ?? null;
  const [title, setTitle] = useState(String(existing?.title ?? ""));
  const [departmentId, setDepartmentId] = useState<string>(() => {
    const id = extractRelationId(existing?.department);
    return id > 0 ? String(id) : "";
  });
  const [designationId, setDesignationId] = useState<string>(() => {
    const id = extractRelationId(existing?.designation);
    return id > 0 ? String(id) : "";
  });
  const [status, setStatus] = useState<JobStatus>((existing?.status as JobStatus) || "open");
  const [description, setDescription] = useState(String(existing?.description ?? ""));
  const [saving, setSaving] = useState(false);

  const optionsState = useSync(async () => {
    if (!workspace?.org.id) return { departments: [], designations: [] };
    const [departments, designations] = await Promise.all([
      EmployeeDepartmentModel.find({
        where: { organization: workspace.org.id },
        order: { name: "asc" },
      }),
      EmployeeDesignationModel.find({
        where: { organization: workspace.org.id },
        order: { title: "asc" },
      }),
    ]);
    return {
      departments: (departments ?? []).filter((d: any) => d.status !== "inactive"),
      designations: (designations ?? []).filter((d: any) => d.status !== "inactive"),
    };
  }, [workspace?.org.id]);

  if (!workspace) return null;

  const departments = optionsState.data?.departments ?? [];
  const allDesignations = optionsState.data?.designations ?? [];
  const selectedDeptIdNum = departmentId ? Number(departmentId) : 0;
  const designations = selectedDeptIdNum
    ? allDesignations.filter((des: any) => {
        const deptId = extractRelationId(des.department);
        return !deptId || deptId === selectedDeptIdNum;
      })
    : allDesignations;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const data = {
        organization: workspace.org.id,
        title: title.trim(),
        department: departmentId ? Number(departmentId) : null,
        designation: designationId ? Number(designationId) : null,
        status,
        description: description.trim() || null,
      };
      if (existing?.id) {
        await EmployeeJobModel.update({ where: { id: existing.id }, data });
        toast.add({ title: "Job updated.", type: "success" });
      } else {
        await EmployeeJobModel.create({ data });
        toast.add({ title: "Job posted.", type: "success" });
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
            <Label htmlFor="job-title">Job Title *</Label>
            <Input id="job-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Department</Label>
              <Select
                value={departmentId || null}
                onValueChange={(v) => {
                  const next = v ? String(v) : "";
                  setDepartmentId(next);
                  const nextId = next ? Number(next) : 0;
                  if (nextId && designationId) {
                    const stillValid = allDesignations.some((des: any) => {
                      const deptId = extractRelationId(des.department);
                      return (
                        String(des.id) === designationId &&
                        (!deptId || deptId === nextId)
                      );
                    });
                    if (!stillValid) setDesignationId("");
                  }
                }}
              >
                <SelectTrigger
                  className="w-full"
                  onClear={departmentId ? () => setDepartmentId("") : undefined}
                  clearLabel="Clear department"
                >
                  <SelectValue placeholder="Select department">
                    {departmentId
                      ? (departments.find((d: any) => String(d.id) === departmentId)?.name ?? "Select department")
                      : "Select department"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {departments.map((d: any) => (
                    <SelectItem key={d.id} value={String(d.id)}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Designation</Label>
              <Select
                value={designationId || null}
                onValueChange={(v) => {
                  const next = v ? String(v) : "";
                  setDesignationId(next);
                  if (next) {
                    const des = allDesignations.find((d: any) => String(d.id) === next);
                    const linkedDeptId = extractRelationId(des?.department);
                    if (linkedDeptId > 0) setDepartmentId(String(linkedDeptId));
                  }
                }}
              >
                <SelectTrigger
                  className="w-full"
                  onClear={designationId ? () => setDesignationId("") : undefined}
                  clearLabel="Clear designation"
                >
                  <SelectValue placeholder="Select designation">
                    {designationId
                      ? (designations.find((d: any) => String(d.id) === designationId)?.title ??
                        allDesignations.find((d: any) => String(d.id) === designationId)?.title ??
                        "Select designation")
                      : "Select designation"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {designations.map((d: any) => (
                    <SelectItem key={d.id} value={String(d.id)}>
                      {d.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select value={status} onValueChange={(v) => v && setStatus(v as JobStatus)}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="open">Open</SelectItem>
                <SelectItem value="paused">Paused</SelectItem>
                <SelectItem value="closed">Closed</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="job-desc">Description</Label>
            <Textarea id="job-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
        </div>
      </ScrollArea>
      <div className="flex justify-end gap-2 border-t p-4">
        <Button type="button" variant="outline" onClick={close}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          Save Job
        </Button>
      </div>
    </form>
  );
}

function ApplicantDrawerContent({ props, close, success }: AppDrawerComponentProps<{ applicant?: any; item?: any }>) {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const existing = props?.applicant ?? props?.item ?? null;
  const jobsState = useSync(
    () => (orgId ? EmployeeJobModel.find({ where: { organization: orgId }, order: { id: "desc" } }) : Promise.resolve([])),
    [orgId],
  );
  const [jobId, setJobId] = useState(
    existing?.job ? String(extractRelationId(existing.job)) : "",
  );
  const [name, setName] = useState(String(existing?.name ?? ""));
  const [email, setEmail] = useState(String(existing?.email ?? ""));
  const [phone, setPhone] = useState(String(existing?.phone ?? ""));
  const [stage, setStage] = useState<ApplicantStage>((existing?.stage as ApplicantStage) || "applied");
  const [saving, setSaving] = useState(false);

  if (!workspace) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !jobId) {
      toast.add({ title: "Job and applicant name are required.", type: "error" });
      return;
    }
    setSaving(true);
    try {
      const data = {
        organization: workspace.org.id,
        job: Number(jobId),
        name: name.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        stage,
      };
      if (existing?.id) {
        await EmployeeApplicantModel.update({ where: { id: existing.id }, data });
        toast.add({ title: "Applicant updated.", type: "success" });
      } else {
        await EmployeeApplicantModel.create({ data });
        toast.add({ title: "Applicant added.", type: "success" });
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
            <Label>Job Opening *</Label>
            <Select value={jobId} onValueChange={(v) => setJobId(v ?? "")}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Select job" /></SelectTrigger>
              <SelectContent>
                {(jobsState.data ?? []).map((j: any) => (
                  <SelectItem key={j.id} value={String(j.id)}>{j.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="app-name">Applicant Name *</Label>
            <Input id="app-name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="app-phone">Phone</Label>
              <Input id="app-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="app-email">Email</Label>
              <Input id="app-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Stage</Label>
            <Select value={stage} onValueChange={(v) => v && setStage(v as ApplicantStage)}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="applied">Applied</SelectItem>
                <SelectItem value="screening">Screening</SelectItem>
                <SelectItem value="interview">Interview</SelectItem>
                <SelectItem value="offer">Offer</SelectItem>
                <SelectItem value="hired">Hired</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </ScrollArea>
      <div className="flex justify-end gap-2 border-t p-4">
        <Button type="button" variant="outline" onClick={close}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          Save Applicant
        </Button>
      </div>
    </form>
  );
}

export const employeesDrawers: Record<string, AppDrawerConfig<any, any>> = {
  job: {
    title: "Job Opening",
    description: "Post or edit a job opening.",
    size: "md",
    permission: "hiring",
    component: JobDrawerContent,
  },
  applicant: {
    title: "Applicant",
    description: "Add or update a candidate application.",
    size: "md",
    permission: "hiring",
    component: ApplicantDrawerContent,
  },
  leave: {
    title: "Leave Request",
    description: "Submit or review a staff leave request.",
    size: "md",
    permission: "leaves",
    component: LeaveDrawerContent,
  },
  claim: {
    title: "Expense Claim",
    description: "Submit, approve, or reimburse a staff expense claim.",
    size: "md",
    permission: "expenses",
    component: ExpenseClaimDrawerContent,
  },
  performance: {
    title: "Performance Review",
    description: "Record staff KPI score and review feedback.",
    size: "md",
    permission: "reviews",
    component: PerformanceDrawerContent,
  },
  training: {
    title: "Training Program",
    description: "Create or update a staff training program.",
    size: "md",
    permission: "training",
    component: TrainingDrawerContent,
  },
  salary_structure: {
    title: "Salary Structure",
    description: "Define base salary, allowances & deductions.",
    size: "md",
    permission: "payroll",
    component: SalaryStructureDrawerContent,
  },
  employee: {
    title: "Employee",
    description: "Manage complete employee profile, job, salary, and emergency details.",
    size: "xl",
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
