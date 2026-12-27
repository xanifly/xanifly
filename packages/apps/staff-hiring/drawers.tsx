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
import { HrmApplicantModel, HrmJobModel, type ApplicantStage, type JobStatus } from "./db";

function JobDrawerContent({ props, close, success }: AppDrawerComponentProps<{ job?: any; item?: any }>) {
  const workspace = useUserBranchWorkspace();
  const existing = props?.job ?? props?.item ?? null;
  const [title, setTitle] = useState(String(existing?.title ?? ""));
  const [department, setDepartment] = useState(String(existing?.department ?? ""));
  const [status, setStatus] = useState<JobStatus>((existing?.status as JobStatus) || "open");
  const [description, setDescription] = useState(String(existing?.description ?? ""));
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
        status,
        description: description.trim() || null,
      };
      if (existing?.id) {
        await HrmJobModel.update({ where: { id: existing.id }, data });
        toast.add({ title: "Job updated.", type: "success" });
      } else {
        await HrmJobModel.create({ data });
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
              <Label htmlFor="job-dept">Department</Label>
              <Input id="job-dept" value={department} onChange={(e) => setDepartment(e.target.value)} />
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
    () => (orgId ? HrmJobModel.find({ where: { organization: orgId }, order: { id: "desc" } }) : Promise.resolve([])),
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
        await HrmApplicantModel.update({ where: { id: existing.id }, data });
        toast.add({ title: "Applicant updated.", type: "success" });
      } else {
        await HrmApplicantModel.create({ data });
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

export const staffHiringDrawers: Record<string, AppDrawerConfig<any, any>> = {
  job: {
    title: "Job Opening",
    description: "Post or edit a job opening.",
    size: "md",
    permission: "manage",
    component: JobDrawerContent,
  },
  applicant: {
    title: "Applicant",
    description: "Add or update a candidate application.",
    size: "md",
    permission: "manage",
    component: ApplicantDrawerContent,
  },
};
