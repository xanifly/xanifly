import { useState } from "react";
import { Check, CheckSquare, Plus, Trash2 } from "lucide-react";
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
  Skeleton,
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
import { EmployeeLifecycleTaskModel, type LifecycleType } from "../../db";
import { buildEmployeeNameMap } from "../../lib/staffLoader";
import { employeesPermission } from "../../permission";

export default function HrmLifecyclePage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const canManage = employeesPermission.has("manage");
  const canDelete = employeesPermission.has("delete");

  const [tab, setTab] = useState<LifecycleType>("onboarding");

  const state = useSync(async () => {
    if (!orgId) return { tasks: [], empMap: new Map<number, string>() };
    const [empMap, tasks] = await Promise.all([
      buildEmployeeNameMap(orgId),
      EmployeeLifecycleTaskModel.find({ where: { organization: orgId }, order: { id: "desc" } }),
    ]);
    return { tasks, empMap };
  }, [orgId]);

  const all = state.data?.tasks ?? [];
  const rows = all.filter((t: any) => t.type === tab);

  const toggleDone = async (task: any) => {
    const next = task.status === "completed" ? "pending" : "completed";
    await EmployeeLifecycleTaskModel.update({ where: { id: Number(task.id) }, data: { status: next } });
    toast.add({ title: `Task marked as ${next}.`, type: "success" });
    await state.reload();
  };

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-4">
      <SectionPageHeader
        title="Onboarding & Offboarding"
        description="Checklist tasks for new hires and exiting staff"
        actions={
          canManage && (
            <Button
              size="sm"
              onClick={() =>
                Drawer.open(
                  "employees:lifecycle_task",
                  { item: null, defaultType: tab },
                  { title: "Add Checklist Task", onSuccess: () => void state.reload() },
                )
              }
            >
              <Plus className="mr-1.5 size-4" />
              Add Task
            </Button>
          )
        }
      />

      <Tabs value={tab} onValueChange={(v) => setTab(v as LifecycleType)}>
        <TabsList variant="line">
          <TabsTrigger value="onboarding">
            Onboarding ({all.filter((t: any) => t.type === "onboarding").length})
          </TabsTrigger>
          <TabsTrigger value="offboarding">
            Offboarding ({all.filter((t: any) => t.type === "offboarding").length})
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {state.isLoading ? (
        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Task</TableHead>
                <TableHead>Employee</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-24 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[0, 1, 2, 3].map((idx) => (
                <TableRow key={idx}>
                  <TableCell><Skeleton className="h-3.5 w-40" /></TableCell>
                  <TableCell><Skeleton className="h-3.5 w-28" /></TableCell>
                  <TableCell><Skeleton className="h-3.5 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-16 rounded-full" /></TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex gap-1">
                      <Skeleton className="size-7 rounded-md" />
                      <Skeleton className="size-7 rounded-md" />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : rows.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon"><CheckSquare /></EmptyMedia>
            <EmptyTitle>No {tab} tasks yet</EmptyTitle>
            <EmptyDescription>Add checklist items like ID card issuance, laptop handover, or exit clearance.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Task</TableHead>
                <TableHead>Employee</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-24 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((t: any) => (
                <TableRow key={t.id}>
                  <TableCell className={t.status === "completed" ? "text-xs line-through text-muted-foreground" : "text-xs font-medium"}>
                    {t.title}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {state.data?.empMap.get(extractRelationId(t.employee)) ?? "Employee"}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{t.dueDate || "—"}</TableCell>
                  <TableCell>
                    <Badge variant={t.status === "completed" ? "default" : "outline"} className="text-[10px] capitalize">
                      {String(t.status).replace("_", " ")}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex gap-1">
                      {canManage && (
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          className="text-emerald-500"
                          title="Toggle complete"
                          onClick={() => void toggleDone(t)}
                        >
                          <Check className="size-3.5" />
                        </Button>
                      )}
                      {canDelete && (
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() =>
                            void Confirm.danger({
                              title: `Delete "${t.title}"?`,
                              onConfirm: async () => {
                                await EmployeeLifecycleTaskModel.delete({ where: { id: Number(t.id) } });
                                toast.add({ title: "Task deleted.", type: "success" });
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
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
