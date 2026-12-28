import { useMemo } from "react";
import { BadgeCheck, Pencil, Plus, Trash2 } from "lucide-react";
import { useSync } from "xansync";
import { Confirm, Drawer, extractRelationId } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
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
import { EmployeeDepartmentModel, EmployeeDesignationModel } from "../../db";
import { employeesPermission } from "../../permission";

export default function HrmDesignationsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const canManage = employeesPermission.has("manage");
  const canDelete = employeesPermission.has("delete");

  const state = useSync(async () => {
    if (!orgId) return { depts: [], desigs: [] };
    const [depts, desigs] = await Promise.all([
      EmployeeDepartmentModel.find({
        where: { organization: orgId },
        order: { name: "asc" },
      }),
      EmployeeDesignationModel.find({
        where: { organization: orgId },
        order: { title: "asc" },
      }),
    ]);
    return { depts, desigs };
  }, [orgId]);

  const depts = state.data?.depts ?? [];
  const desigs = state.data?.desigs ?? [];

  const deptMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const d of depts) map.set(Number(d.id), String(d.name ?? ""));
    return map;
  }, [depts]);

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-4">
      <SectionPageHeader
        title="Roles & Designations"
        description={`${desigs.length} job title${desigs.length === 1 ? "" : "s"} across your organization`}
        actions={
          canManage && (
            <Button
              size="sm"
              onClick={() =>
                Drawer.open(
                  "employees:designation",
                  { item: null },
                  {
                    title: "New Role / Designation",
                    onSuccess: () => void state.reload(),
                  },
                )
              }
            >
              <Plus className="mr-1.5 size-4" />
              Add Role
            </Button>
          )
        }
      />

      {desigs.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BadgeCheck />
            </EmptyMedia>
            <EmptyTitle>No roles or designations yet</EmptyTitle>
            <EmptyDescription>
              Add job titles like Cashier, Manager, Accountant, or Delivery Rider.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Role / Title</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Description</TableHead>
                {(canManage || canDelete) && (
                  <TableHead className="w-24 text-right">Actions</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {desigs.map((d: any) => {
                const deptName = deptMap.get(extractRelationId(d.department));
                return (
                  <TableRow key={d.id}>
                    <TableCell className="text-xs font-medium">
                      {d.title}
                    </TableCell>
                    <TableCell className="text-xs">
                      {deptName ? (
                        <Badge variant="outline" className="text-[10px]">
                          {deptName}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {d.description || "—"}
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
                                  "employees:designation",
                                  { item: d },
                                  {
                                    title: `Edit ${d.title}`,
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
                                  title: `Delete ${d.title}?`,
                                  onConfirm: async () => {
                                    await EmployeeDesignationModel.delete({
                                      where: { id: Number(d.id) },
                                    });
                                    toast.add({
                                      title: `${d.title} deleted.`,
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
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
