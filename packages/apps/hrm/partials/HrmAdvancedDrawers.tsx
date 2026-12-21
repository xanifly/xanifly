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
  HrmApplicantModel,
  HrmEmployeeModel,
  HrmJobModel,
  HrmPerformanceModel,
  HrmTrainingModel,
  type ApplicantStage,
  type JobStatus,
  type TrainingStatus,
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

export function JobDrawerContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<{ item?: any | null }, void>) {
  const workspace = useUserBranchWorkspace();
  const existing = props.item ?? null;
  const [title, setTitle] = useState(existing?.title ?? "");
  const [department, setDepartment] = useState(existing?.department ?? "");
  const [location, setLocation] = useState(existing?.location ?? "");
  const [employmentType, setEmploymentType] = useState(
    existing?.employmentType ?? "full_time",
  );
  const [openings, setOpenings] = useState(String(existing?.openings ?? 1));
  const [status, setStatus] = useState<JobStatus>(existing?.status ?? "open");
  const [description, setDescription] = useState(existing?.description ?? "");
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
        department: department.trim() || null,
        location: location.trim() || null,
        employmentType,
        openings: Math.max(1, Number(openings) || 1),
        status,
        description: description.trim() || null,
      };
      if (existing?.id) {
        await HrmJobModel.update({ where: { id: Number(existing.id) }, data });
        toast.add({ title: `${data.title} updated.`, type: "success" });
      } else {
        await HrmJobModel.create({ data });
        toast.add({ title: `${data.title} posted.`, type: "success" });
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
            <Label>Job Title *</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Sales Executive" required />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Department</Label>
              <Input value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="Sales, Operations" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Location</Label>
              <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Dhaka / Remote" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Type</Label>
              <Select value={employmentType} onValueChange={(v) => setEmploymentType(v ?? "full_time")}>
                <SelectTrigger className="w-full"><SelectValue>{employmentType.replace("_", " ")}</SelectValue></SelectTrigger>
                <SelectContent>
                  <SelectItem value="full_time">Full Time</SelectItem>
                  <SelectItem value="part_time">Part Time</SelectItem>
                  <SelectItem value="contract">Contract</SelectItem>
                  <SelectItem value="intern">Intern</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Openings</Label>
              <Input type="number" min="1" value={openings} onChange={(e) => setOpenings(e.target.value)} />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Status</Label>
            <Select value={status} onValueChange={(v) => setStatus((v as JobStatus) || "open")}>
              <SelectTrigger className="w-full"><SelectValue>{status}</SelectValue></SelectTrigger>
              <SelectContent>
                <SelectItem value="open">Open</SelectItem>
                <SelectItem value="paused">Paused</SelectItem>
                <SelectItem value="closed">Closed</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Description</Label>
            <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Role requirements and summary..." />
          </div>
        </div>
      </ScrollArea>
      <Footer saving={saving} close={close} label={existing ? "Save Changes" : "Post Job"} />
    </form>
  );
}

export function ApplicantDrawerContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<{ item?: any | null; defaultJobId?: number }, void>) {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const existing = props.item ?? null;

  const jobsState = useSync(
    () => (orgId ? HrmJobModel.find({ where: { organization: orgId }, order: { id: "desc" } }) : Promise.resolve([])),
    [orgId],
  );
  const jobs = jobsState.data ?? [];

  const [jobId, setJobId] = useState(
    String(existing ? extractRelationId(existing.job) : (props.defaultJobId ?? "")),
  );
  const [name, setName] = useState(existing?.name ?? "");
  const [email, setEmail] = useState(existing?.email ?? "");
  const [phone, setPhone] = useState(existing?.phone ?? "");
  const [stage, setStage] = useState<ApplicantStage>(existing?.stage ?? "applied");
  const [note, setNote] = useState(existing?.note ?? "");
  const [saving, setSaving] = useState(false);

  if (!workspace) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobId || !name.trim()) return;
    setSaving(true);
    try {
      const data = {
        organization: orgId,
        job: Number(jobId),
        name: name.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        stage,
        note: note.trim() || null,
      };
      if (existing?.id) {
        await HrmApplicantModel.update({ where: { id: Number(existing.id) }, data });
        toast.add({ title: "Applicant updated.", type: "success" });
      } else {
        await HrmApplicantModel.create({ data });
        toast.add({ title: "Applicant added.", type: "success" });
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
            <Label>Job Opening *</Label>
            <Select value={jobId} onValueChange={(v) => setJobId(v ?? "")}>
              <SelectTrigger className="w-full">
                <SelectValue>
                  {jobs.find((j: any) => String(j.id) === jobId)?.title ?? "Select job"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {jobs.map((j: any) => (
                  <SelectItem key={j.id} value={String(j.id)}>{j.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Candidate Name *</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Phone</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="017..." />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Email</Label>
              <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="candidate@email.com" />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Stage</Label>
            <Select value={stage} onValueChange={(v) => setStage((v as ApplicantStage) || "applied")}>
              <SelectTrigger className="w-full"><SelectValue>{stage}</SelectValue></SelectTrigger>
              <SelectContent>
                <SelectItem value="applied">Applied</SelectItem>
                <SelectItem value="screening">Screening</SelectItem>
                <SelectItem value="interview">Interview</SelectItem>
                <SelectItem value="offered">Offered</SelectItem>
                <SelectItem value="hired">Hired</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Notes / Resume Link</Label>
            <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Interview notes or CV link..." />
          </div>
        </div>
      </ScrollArea>
      <Footer saving={saving} close={close} label={existing ? "Save Changes" : "Add Applicant"} />
    </form>
  );
}

export function PerformanceDrawerContent({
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
  const [period, setPeriod] = useState(existing?.period ?? `Q${Math.floor(new Date().getMonth() / 3) + 1} ${new Date().getFullYear()}`);
  const [rating, setRating] = useState(String(existing?.rating ?? 4));
  const [reviewerName, setReviewerName] = useState(existing?.reviewerName ?? "");
  const [goals, setGoals] = useState(existing?.goals ?? "");
  const [feedback, setFeedback] = useState(existing?.feedback ?? "");
  const [saving, setSaving] = useState(false);

  if (!workspace) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId || !period.trim()) return;
    setSaving(true);
    try {
      const data = {
        organization: orgId,
        employee: Number(employeeId),
        period: period.trim(),
        rating: Math.min(5, Math.max(1, Number(rating) || 3)),
        reviewerName: reviewerName.trim() || null,
        goals: goals.trim() || null,
        feedback: feedback.trim() || null,
      };
      if (existing?.id) {
        await HrmPerformanceModel.update({ where: { id: Number(existing.id) }, data });
        toast.add({ title: "Review updated.", type: "success" });
      } else {
        await HrmPerformanceModel.create({ data });
        toast.add({ title: "Review added.", type: "success" });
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
              <Label>Review Period *</Label>
              <Input value={period} onChange={(e) => setPeriod(e.target.value)} placeholder="e.g. Q4 2026" required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Rating (1–5)</Label>
              <Select value={rating} onValueChange={(v) => setRating(v ?? "3")}>
                <SelectTrigger className="w-full"><SelectValue>{rating} / 5</SelectValue></SelectTrigger>
                <SelectContent>
                  {[5, 4, 3, 2, 1].map((n) => (
                    <SelectItem key={n} value={String(n)}>{n} / 5</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Reviewer Name</Label>
            <Input value={reviewerName} onChange={(e) => setReviewerName(e.target.value)} placeholder="Manager name" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Goals / KPIs</Label>
            <Textarea rows={2} value={goals} onChange={(e) => setGoals(e.target.value)} placeholder="Key objectives for the period..." />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Feedback</Label>
            <Textarea rows={3} value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="Strengths & areas to improve..." />
          </div>
        </div>
      </ScrollArea>
      <Footer saving={saving} close={close} label={existing ? "Save Review" : "Add Review"} />
    </form>
  );
}

export function TrainingDrawerContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<{ item?: any | null }, void>) {
  const workspace = useUserBranchWorkspace();
  const existing = props.item ?? null;
  const [title, setTitle] = useState(existing?.title ?? "");
  const [trainer, setTrainer] = useState(existing?.trainer ?? "");
  const [startDate, setStartDate] = useState(existing?.startDate ?? new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(existing?.endDate ?? "");
  const [participantsCount, setParticipantsCount] = useState(String(existing?.participantsCount ?? 0));
  const [status, setStatus] = useState<TrainingStatus>(existing?.status ?? "scheduled");
  const [description, setDescription] = useState(existing?.description ?? "");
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
        trainer: trainer.trim() || null,
        startDate,
        endDate: endDate || null,
        participantsCount: Math.max(0, Number(participantsCount) || 0),
        status,
        description: description.trim() || null,
      };
      if (existing?.id) {
        await HrmTrainingModel.update({ where: { id: Number(existing.id) }, data });
        toast.add({ title: "Training updated.", type: "success" });
      } else {
        await HrmTrainingModel.create({ data });
        toast.add({ title: "Training scheduled.", type: "success" });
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
            <Label>Training Title *</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. POS & Customer Service Workshop" required />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Trainer / Provider</Label>
              <Input value={trainer} onChange={(e) => setTrainer(e.target.value)} placeholder="Instructor name" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Participants</Label>
              <Input type="number" min="0" value={participantsCount} onChange={(e) => setParticipantsCount(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Start Date</Label>
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>End Date</Label>
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Status</Label>
            <Select value={status} onValueChange={(v) => setStatus((v as TrainingStatus) || "scheduled")}>
              <SelectTrigger className="w-full"><SelectValue>{status.replace("_", " ")}</SelectValue></SelectTrigger>
              <SelectContent>
                <SelectItem value="scheduled">Scheduled</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Description</Label>
            <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Course objectives & syllabus..." />
          </div>
        </div>
      </ScrollArea>
      <Footer saving={saving} close={close} label={existing ? "Save Changes" : "Schedule Training"} />
    </form>
  );
}
