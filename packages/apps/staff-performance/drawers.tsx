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
import { HrmPerformanceModel } from "./db";

function PerformanceDrawerContent({ props, close, success }: AppDrawerComponentProps<{ review?: any; item?: any }>) {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const existing = props?.review ?? props?.item ?? null;
  const empState = useSync(
    () => (orgId ? HrmEmployeeModel.find({ where: { organization: orgId }, order: { name: "asc" } }) : Promise.resolve([])),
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
        await HrmPerformanceModel.update({ where: { id: existing.id }, data });
        toast.add({ title: "Review updated.", type: "success" });
      } else {
        await HrmPerformanceModel.create({ data });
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

export const staffPerformanceDrawers: Record<string, AppDrawerConfig<any, any>> = {
  performance: {
    title: "Performance Review",
    description: "Record staff KPI score and review feedback.",
    size: "md",
    permission: "manage",
    component: PerformanceDrawerContent,
  },
};
