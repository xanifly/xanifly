import { useState } from "react";
import { Loader2 } from "lucide-react";
import type { AppDrawerConfig, AppDrawerComponentProps } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { Button, Input, Label, ScrollArea, toast } from "xanos/ui";
import { HrmSalaryStructureModel } from "./db";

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
        await HrmSalaryStructureModel.update({ where: { id: existing.id }, data });
        toast.add({ title: "Salary structure updated.", type: "success" });
      } else {
        await HrmSalaryStructureModel.create({ data });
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

export const payrollDrawers: Record<string, AppDrawerConfig<any, any>> = {
  salary_structure: {
    title: "Salary Structure",
    description: "Define base salary, allowances & deductions.",
    size: "md",
    permission: "manage",
    component: SalaryStructureDrawerContent,
  },
};
