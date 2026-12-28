import { Layers, Pencil, Plus, Trash2 } from "lucide-react";
import { useSync } from "xansync";
import { Confirm, Drawer } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Button,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  SectionPageHeader,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "xanos/ui";
import { EmployeeSalaryStructureModel } from "../../db";
import { employeesPermission } from "../../permission";

export default function HrmSalaryStructuresPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const currency = workspace?.org.currency ?? "BDT";
  const canPayroll = employeesPermission.has("payroll");
  const canDelete = employeesPermission.has("delete");

  const state = useSync(
    () =>
      orgId
        ? EmployeeSalaryStructureModel.find({ where: { organization: orgId }, order: { id: "asc" } })
        : Promise.resolve([]),
    [orgId],
  );
  const rows = state.data ?? [];

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-4">
      <SectionPageHeader
        title="Salary Structures"
        description="Define reusable pay grades with allowances and deductions"
        actions={
          canPayroll && (
            <Button
              size="sm"
              onClick={() =>
                Drawer.open("employees:salary_structure", { item: null }, {
                  title: "New Salary Structure",
                  onSuccess: () => void state.reload(),
                })
              }
            >
              <Plus className="mr-1.5 size-4" />
              New Structure
            </Button>
          )
        }
      />

      {state.isLoading ? (
        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Structure</TableHead>
                <TableHead className="text-right">Base</TableHead>
                <TableHead className="text-right">Allowances</TableHead>
                <TableHead className="text-right">Deductions</TableHead>
                <TableHead className="text-right">Net Total</TableHead>
                {(canPayroll || canDelete) && <TableHead className="w-24 text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {[0, 1, 2, 3].map((idx) => (
                <TableRow key={idx}>
                  <TableCell><Skeleton className="h-3.5 w-32" /></TableCell>
                  <TableCell className="text-right"><Skeleton className="ml-auto h-3.5 w-20" /></TableCell>
                  <TableCell className="text-right"><Skeleton className="ml-auto h-3.5 w-20" /></TableCell>
                  <TableCell className="text-right"><Skeleton className="ml-auto h-3.5 w-20" /></TableCell>
                  <TableCell className="text-right"><Skeleton className="ml-auto h-3.5 w-20" /></TableCell>
                  {(canPayroll || canDelete) && (
                    <TableCell className="text-right">
                      <div className="inline-flex gap-1">
                        <Skeleton className="size-7 rounded-md" />
                        <Skeleton className="size-7 rounded-md" />
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : rows.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Layers /></EmptyMedia>
            <EmptyTitle>No salary structures yet</EmptyTitle>
            <EmptyDescription>Create pay templates like Junior Staff, Executive, or Manager.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Structure</TableHead>
                <TableHead className="text-right">Base</TableHead>
                <TableHead className="text-right">Allowances</TableHead>
                <TableHead className="text-right">Deductions</TableHead>
                <TableHead className="text-right">Net Total</TableHead>
                {(canPayroll || canDelete) && <TableHead className="w-24 text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((s: any) => {
                const base = Number(s.baseSalary ?? 0);
                const allow =
                  Number(s.housingAllowance ?? 0) +
                  Number(s.transportAllowance ?? 0) +
                  Number(s.medicalAllowance ?? 0);
                const ded = Number(s.taxDeduction ?? 0) + Number(s.otherDeduction ?? 0);
                const net = base + allow - ded;
                return (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium text-xs">{s.name}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{currency} {base.toLocaleString()}</TableCell>
                    <TableCell className="text-right font-mono text-xs text-emerald-500">+{currency} {allow.toLocaleString()}</TableCell>
                    <TableCell className="text-right font-mono text-xs text-rose-500">-{currency} {ded.toLocaleString()}</TableCell>
                    <TableCell className="text-right font-mono text-xs font-semibold">{currency} {net.toLocaleString()}</TableCell>
                    {(canPayroll || canDelete) && (
                      <TableCell className="text-right">
                        <div className="inline-flex gap-1">
                          {canPayroll && (
                            <Button
                              size="icon-xs"
                              variant="ghost"
                              onClick={() =>
                                Drawer.open("employees:salary_structure", { item: s }, {
                                  title: `Edit ${s.name}`,
                                  onSuccess: () => void state.reload(),
                                })
                              }
                            >
                              <Pencil className="size-3.5" />
                            </Button>
                          )}
                          {canDelete && (
                            <Button
                              size="icon-xs"
                              variant="ghost"
                              className="text-muted-foreground hover:text-destructive"
                              onClick={() =>
                                void Confirm.danger({
                                  title: `Delete ${s.name}?`,
                                  onConfirm: async () => {
                                    await EmployeeSalaryStructureModel.delete({ where: { id: Number(s.id) } });
                                    toast.add({ title: `${s.name} deleted.`, type: "success" });
                                    await state.reload();
                                  },
                                })
                              }
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
