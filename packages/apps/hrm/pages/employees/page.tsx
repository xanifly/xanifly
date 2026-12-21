import { Pencil, Plus, Trash2, Users } from "lucide-react";
import { useSync } from "xansync";
import { Confirm, Drawer, extractRelationId } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Card,
  CardContent,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  SectionPageHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "xanos/ui";
import { HrmEmployeeModel, type EmployeeStatus } from "../../db";
import type { EmployeeRow } from "../../drawers";
import { hrmPermission } from "../../permission";

export default function HrmEmployeesPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const isOwner = Boolean(workspace?.org.isOwner);
  const currency = workspace?.org.currency ?? "BDT";
  const canManage = hrmPermission.has("manage");
  const canDelete = hrmPermission.has("delete");

  const state = useSync(async () => {
    if (!orgId) return [] as EmployeeRow[];
    const where: Record<string, any> = { organization: orgId };
    if (!isOwner && workspace?.branch.id) where.branch = workspace.branch.id;
    const rows = await HrmEmployeeModel.find({ where, order: { name: "asc" } });
    return rows.map((r: any) => {
      const linkedUid = extractRelationId(r.user);
      return {
        id: Number(r.id),
        branchId: extractRelationId(r.branch),
        userId: linkedUid > 0 ? linkedUid : null,
        managerId: r.managerId ? Number(r.managerId) : null,
        name: String(r.name ?? ""),
        phone: typeof r.phone === "string" ? r.phone : null,
        email: typeof r.email === "string" ? r.email : null,
        roleTitle: String(r.roleTitle ?? "Staff"),
        department: typeof r.department === "string" ? r.department : null,
        baseSalary: Number(r.baseSalary ?? 0),
        joinedAt: r.joinedAt ? String(r.joinedAt) : null,
        status: (r.status ?? "active") as EmployeeStatus,
      };
    });
  }, [orgId, isOwner, workspace?.branch.id]);

  const rows = state.data ?? [];
  const monthlyTotal = rows
    .filter((r) => r.status === "active")
    .reduce((s, r) => s + r.baseSalary, 0);

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Employees"
        description={`${rows.length} staff members · Monthly payroll: ${currency} ${monthlyTotal.toLocaleString()}`}
        actions={
          canManage && (
            <Button
              size="sm"
              onClick={() =>
                Drawer.open(
                  "hrm:employee",
                  { employee: null },
                  { title: "Add Employee", onSuccess: () => void state.reload() },
                )
              }
            >
              <Plus className="mr-1.5 size-4" />
              Add Employee
            </Button>
          )
        }
      />

      <div className="grid gap-3.5 sm:grid-cols-3">
        <Card className="py-0">
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground">Active Staff</span>
            <div className="mt-1 font-mono text-2xl font-bold">
              {rows.filter((r) => r.status === "active").length}
            </div>
          </CardContent>
        </Card>
        <Card className="py-0">
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground">On Leave</span>
            <div className="mt-1 font-mono text-2xl font-bold text-amber-500">
              {rows.filter((r) => r.status === "on_leave").length}
            </div>
          </CardContent>
        </Card>
        <Card className="py-0">
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground">
              Monthly Base Payroll
            </span>
            <div className="mt-1 font-mono text-2xl font-bold">
              {currency} {monthlyTotal.toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </div>
          </CardContent>
        </Card>
      </div>

      {rows.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Users />
            </EmptyMedia>
            <EmptyTitle>No employees yet</EmptyTitle>
            <EmptyDescription>
              Add your staff to start tracking attendance and monthly payroll.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <Card className="gap-0 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="hidden md:table-cell">Phone</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Salary</TableHead>
                {(canManage || canDelete) && (
                  <TableHead className="w-24 text-right">Actions</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((emp) => (
                <TableRow key={emp.id}>
                  <TableCell>
                    <div className="flex items-center gap-2 text-xs font-medium">
                      <span>{emp.name}</span>
                      {emp.userId && (
                        <Badge variant="secondary" className="h-4 px-1.5 text-[9px]">
                          Team
                        </Badge>
                      )}
                    </div>
                    {emp.department && (
                      <div className="text-[11px] text-muted-foreground">
                        {emp.department}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-xs">{emp.roleTitle}</TableCell>
                  <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                    {emp.phone || "—"}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={emp.status === "active" ? "default" : "outline"}
                      className="text-[10px] capitalize"
                    >
                      {emp.status.replace("_", " ")}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-semibold">
                    {currency} {emp.baseSalary.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </TableCell>
                  {(canManage || canDelete) && (
                    <TableCell className="text-right">
                      <div className="inline-flex gap-1">
                        {canManage && (
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            onClick={() =>
                              Drawer.open(
                                "hrm:employee",
                                { employee: emp },
                                {
                                  title: `Edit ${emp.name}`,
                                  onSuccess: () => void state.reload(),
                                },
                              )
                            }
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                        )}
                        {canDelete && (
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() =>
                              void Confirm.danger({
                                title: `Delete ${emp.name}?`,
                                description:
                                  "Attendance and payroll logs for this employee will also be deleted.",
                                onConfirm: async () => {
                                  await HrmEmployeeModel.delete({
                                    where: { id: emp.id },
                                  });
                                  toast.add({
                                    title: `${emp.name} deleted.`,
                                    type: "success",
                                  });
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
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
