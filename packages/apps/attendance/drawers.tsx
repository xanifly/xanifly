import { useState } from "react";
import { Loader2 } from "lucide-react";
import type { AppDrawerConfig, AppDrawerComponentProps } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { Button, Input, Label, ScrollArea, toast } from "xanos/ui";
import { HrmShiftModel } from "./db";

function ShiftDrawerContent({ props, close, success }: AppDrawerComponentProps<{ shift?: any; item?: any }>) {
  const workspace = useUserBranchWorkspace();
  const existing = props?.shift ?? props?.item ?? null;
  const [name, setName] = useState(String(existing?.name ?? ""));
  const [startTime, setStartTime] = useState(String(existing?.startTime ?? "09:00"));
  const [endTime, setEndTime] = useState(String(existing?.endTime ?? "18:00"));
  const [graceMinutes, setGraceMinutes] = useState(String(existing?.graceMinutes ?? "15"));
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
        startTime: startTime.trim() || "09:00",
        endTime: endTime.trim() || "18:00",
        graceMinutes: Math.max(0, Number(graceMinutes) || 0),
      };
      if (existing?.id) {
        await HrmShiftModel.update({ where: { id: existing.id }, data });
        toast.add({ title: "Shift updated.", type: "success" });
      } else {
        await HrmShiftModel.create({ data });
        toast.add({ title: "Shift created.", type: "success" });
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
            <Label htmlFor="shift-name">Shift Name *</Label>
            <Input id="shift-name" value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. Morning Shift" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="shift-start">Start Time</Label>
              <Input id="shift-start" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="shift-end">End Time</Label>
              <Input id="shift-end" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="shift-grace">Grace Period (minutes)</Label>
            <Input id="shift-grace" type="number" min="0" value={graceMinutes} onChange={(e) => setGraceMinutes(e.target.value)} />
          </div>
        </div>
      </ScrollArea>
      <div className="flex justify-end gap-2 border-t p-4">
        <Button type="button" variant="outline" onClick={close}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          Save Shift
        </Button>
      </div>
    </form>
  );
}

export const attendanceDrawers: Record<string, AppDrawerConfig<any, any>> = {
  shift: {
    title: "Work Shift",
    description: "Configure shift timings and grace period.",
    size: "md",
    permission: "manage",
    component: ShiftDrawerContent,
  },
};
