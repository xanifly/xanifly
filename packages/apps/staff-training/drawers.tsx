import { useState } from "react";
import { Loader2 } from "lucide-react";
import type { AppDrawerConfig, AppDrawerComponentProps } from "xanos";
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
  toast,
} from "xanos/ui";
import { HrmTrainingModel, type TrainingStatus } from "./db";

function TrainingDrawerContent({ props, close, success }: AppDrawerComponentProps<{ training?: any; item?: any }>) {
  const workspace = useUserBranchWorkspace();
  const existing = props?.training ?? props?.item ?? null;
  const [title, setTitle] = useState(String(existing?.title ?? ""));
  const [instructor, setInstructor] = useState(String(existing?.instructor ?? ""));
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
        await HrmTrainingModel.update({ where: { id: existing.id }, data });
        toast.add({ title: "Training updated.", type: "success" });
      } else {
        await HrmTrainingModel.create({ data });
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

export const staffTrainingDrawers: Record<string, AppDrawerConfig<any, any>> = {
  training: {
    title: "Training Program",
    description: "Create or update a staff training program.",
    size: "md",
    permission: "manage",
    component: TrainingDrawerContent,
  },
};
