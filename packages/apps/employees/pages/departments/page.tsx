import { useMemo, useState } from "react";
import { Building2, Pencil, Plus, Trash2 } from "lucide-react";
import { useSync } from "xansync";
import { Confirm, Drawer, extractRelationId } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Button,
  Card,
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
  Tabs,
  TabsList,
  TabsTrigger,
  toast,
} from "xanos/ui";
import { HrmDepartmentModel, HrmDesignationModel } from "../../db";
import { employeesPermission } from "../../permission";

export default function HrmDepartmentsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const canManage = employeesPermission.has("manage");
  const canDelete = employeesPermission.has("delete");

  const [tab, setTab] = useState<"departments" | "designations">("departments");

  const state = useSync(async () => {
    if (!orgId) return { depts: [], desigs: [] };
    const [depts, desigs] = await Promise.all([
      HrmDepartmentModel.find({ where: { organization: orgId }, order: { name: "asc" } }),
      HrmDesignationModel.find({ where: { organization: orgId }, order: { title: "asc" } }),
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
        title="Departments & Designations"
        description="Structure your organization's departments and job titles"
        actions={
          canManage && (
            <Button
              size="sm"
              onClick={() =>
                Drawer.open(
                  tab === "departments" ? "employees:department" : "employees:designation",
                  { item: null },
                  {
                    title: tab === "departments" ? "New Department" : "New Designation",
                    onSuccess: () => void state.reload(),
                  },
                )
              }
            >
              <Plus className="mr-1.5 size-4" />
              Add {tab === "departments" ? "Department" : "Designation"}
            </Button>
          )
        }
      />

      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as "departments" | "designations")}
      >
        <TabsList variant="line">
          <TabsTrigger value="departments">
            Departments ({depts.length})
          </TabsTrigger>
          <TabsTrigger value="designations">
            Designations ({desigs.length})
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === "departments" ? (
        depts.length === 0 ? (
          <Empty className="border bg-card py-14">
            <EmptyHeader>
              <EmptyMedia variant="icon"><Building2 /></EmptyMedia>
              <EmptyTitle>No departments yet</EmptyTitle>
              <EmptyDescription>Create departments like Sales, Warehouse, or Finance.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <Card className="gap-0 overflow-hidden py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Department</TableHead>
                  <TableHead>Description</TableHead>
                  {(canManage || canDelete) && <TableHead className="w-24 text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {depts.map((d: any) => (
                  <TableRow key={d.id}>
                    <TableCell className="font-medium text-xs">{d.name}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{d.description || "—"}</TableCell>
                    {(canManage || canDelete) && (
                      <TableCell className="text-right">
                        <div className="inline-flex gap-1">
                          {canManage && (
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              onClick={() =>
                                Drawer.open("employees:department", { item: d }, {
                                  title: `Edit ${d.name}`,
                                  onSuccess: () => void state.reload(),
                                })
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
                                    await HrmDepartmentModel.delete({ where: { id: Number(d.id) } });
                                    toast.add({ title: `${d.name} deleted.`, type: "success" });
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
        )
      ) : desigs.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Building2 /></EmptyMedia>
            <EmptyTitle>No designations yet</EmptyTitle>
            <EmptyDescription>Add job titles like Cashier, Manager, or Delivery Rider.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <Card className="gap-0 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Description</TableHead>
                {(canManage || canDelete) && <TableHead className="w-24 text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {desigs.map((d: any) => (
                <TableRow key={d.id}>
                  <TableCell className="font-medium text-xs">{d.title}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {deptMap.get(extractRelationId(d.department)) ?? "—"}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{d.description || "—"}</TableCell>
                  {(canManage || canDelete) && (
                    <TableCell className="text-right">
                      <div className="inline-flex gap-1">
                        {canManage && (
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            onClick={() =>
                              Drawer.open("employees:designation", { item: d }, {
                                title: `Edit ${d.title}`,
                                onSuccess: () => void state.reload(),
                              })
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
                                  await HrmDesignationModel.delete({ where: { id: Number(d.id) } });
                                  toast.add({ title: `${d.title} deleted.`, type: "success" });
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
