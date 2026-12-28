import { Building2, Pencil, Plus, Trash2 } from "lucide-react";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "xanos/ui";
import { EmployeeDepartmentModel } from "../../db";
import { employeesPermission } from "../../permission";

export default function EmployeeDepartmentsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const canManage = employeesPermission.has("manage");
  const canDelete = employeesPermission.has("delete");

  const state = useSync(async () => {
    if (!orgId) return [];
    return EmployeeDepartmentModel.find({
      where: { organization: orgId },
      order: { name: "asc" },
    });
  }, [orgId]);

  const depts = state.data ?? [];

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-4">
      <SectionPageHeader
        title="Departments"
        description="Organize your teams and departments"
        actions={
          canManage && (
            <Button
              size="sm"
              onClick={() =>
                Drawer.open(
                  "employees:department",
                  { item: null },
                  {
                    title: "New Department",
                    onSuccess: () => void state.reload(),
                  },
                )
              }
            >
              <Plus className="mr-1.5 size-4" />
              Add Department
            </Button>
          )
        }
      />

      {depts.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Building2 />
            </EmptyMedia>
            <EmptyTitle>No departments yet</EmptyTitle>
            <EmptyDescription>
              Create departments like Sales, Warehouse, or Finance.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Department</TableHead>
                <TableHead>Description</TableHead>
                {(canManage || canDelete) && (
                  <TableHead className="w-24 text-right">Actions</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {depts.map((d: any) => (
                <TableRow key={d.id}>
                  <TableCell className="text-xs font-medium">{d.name}</TableCell>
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
                                "employees:department",
                                { item: d },
                                {
                                  title: `Edit ${d.name}`,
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
                                title: `Delete ${d.name}?`,
                                onConfirm: async () => {
                                  await EmployeeDepartmentModel.delete({
                                    where: { id: Number(d.id) },
                                  });
                                  toast.add({
                                    title: `${d.name} deleted.`,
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
        </div>
      )}
    </div>
  );
}
