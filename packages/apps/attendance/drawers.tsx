import { useState } from "react";
import { Loader2 } from "lucide-react";
import type { AppDrawerConfig, AppDrawerComponentProps } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { Button, Input, Label, ScrollArea, TimePicker, toast } from "xanos/ui";
import { AttendanceShiftModel } from "./db";

const ALL_DAYS = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"] as const;

function ShiftDrawerContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<{ shift?: any; item?: any }>) {
  const workspace = useUserBranchWorkspace();
  const existing = props?.shift ?? props?.item ?? null;
  const [name, setName] = useState(String(existing?.name ?? ""));
  const [startTime, setStartTime] = useState(
    String(existing?.startTime ?? "09:00"),
  );
  const [endTime, setEndTime] = useState(String(existing?.endTime ?? "18:00"));
  const [graceMinutes, setGraceMinutes] = useState(
    String(existing?.graceMinutes ?? "15"),
  );
  const [selectedDays, setSelectedDays] = useState<string[]>(() => {
    const raw = String(existing?.workDays ?? "Sat,Sun,Mon,Tue,Wed,Thu");
    return raw
      .split(",")
      .map((d) => d.trim())
      .filter(Boolean);
  });
  const [saving, setSaving] = useState(false);

  if (!workspace) return null;

  const toggleDay = (day: string) => {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
    );
  };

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
        workDays:
          selectedDays.length > 0
            ? selectedDays.join(",")
            : "Sat,Sun,Mon,Tue,Wed,Thu",
      };
      if (existing?.id) {
        await AttendanceShiftModel.update({
          where: { id: existing.id },
          data,
        });
        toast.add({ title: "Shift updated.", type: "success" });
      } else {
        await AttendanceShiftModel.create({ data });
        toast.add({ title: "Shift created.", type: "success" });
      }
      success();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to save.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex h-full min-h-0 flex-1 flex-col"
    >
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-4 p-5">
          <div className="space-y-1.5">
            <Label htmlFor="shift-name">Shift Name *</Label>
            <Input
              id="shift-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="e.g. Morning Shift"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="shift-start">Start Time</Label>
              <TimePicker
                id="shift-start"
                value={startTime}
                onChange={setStartTime}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="shift-end">End Time</Label>
              <TimePicker
                id="shift-end"
                value={endTime}
                onChange={setEndTime}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="shift-grace">Grace Period (minutes)</Label>
            <Input
              id="shift-grace"
              type="number"
              min="0"
              value={graceMinutes}
              onChange={(e) => setGraceMinutes(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Working Days</Label>
            <div className="flex flex-wrap gap-1.5">
              {ALL_DAYS.map((day) => {
                const active = selectedDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(day)}
                    className={`cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border text-muted-foreground hover:bg-muted/60"
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </ScrollArea>
      <div className="flex justify-end gap-2 border-t p-4">
        <Button type="button" variant="outline" onClick={close}>
          Cancel
        </Button>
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
    description: "Configure shift timings, grace period, and working days.",
    size: "md",
    permission: "manage",
    component: ShiftDrawerContent,
  },
};
