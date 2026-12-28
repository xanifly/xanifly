import { GraduationCap, Pencil, Plus, Trash2 } from "lucide-react";
import { useSync } from "xansync";
import { Confirm, Drawer } from "xanos";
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
  toast,
} from "xanos/ui";
import { EmployeeTrainingModel } from "../../db";
import { employeesPermission } from "../../permission";

export default function HrmTrainingPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const canManage = employeesPermission.has("training");
  const canDelete = employeesPermission.has("delete");

  const state = useSync(
    () =>
      orgId
        ? EmployeeTrainingModel.find({ where: { organization: orgId }, order: { id: "desc" } })
        : Promise.resolve([]),
    [orgId],
  );
  const rows = state.data ?? [];

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-4">
      <SectionPageHeader
        title="Training"
        description="Schedule workshops, onboarding courses & staff skill development"
        actions={
          canManage && (
            <Button
              size="sm"
              onClick={() =>
                Drawer.open("employees:training", { item: null }, {
                  title: "Schedule Training",
                  onSuccess: () => void state.reload(),
                })
              }
            >
              <Plus className="mr-1.5 size-4" />
              New Training
            </Button>
          )
        }
      />

      {state.isLoading ? (
        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Program</TableHead>
                <TableHead>Trainer</TableHead>
                <TableHead>Dates</TableHead>
                <TableHead className="text-right">Participants</TableHead>
                <TableHead>Status</TableHead>
                {(canManage || canDelete) && <TableHead className="w-24 text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {[0, 1, 2, 3].map((idx) => (
                <TableRow key={idx}>
                  <TableCell><Skeleton className="h-3.5 w-36" /></TableCell>
                  <TableCell><Skeleton className="h-3.5 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-3.5 w-32" /></TableCell>
                  <TableCell className="text-right"><Skeleton className="ml-auto h-3.5 w-10" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-16 rounded-full" /></TableCell>
                  {(canManage || canDelete) && (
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
            <EmptyMedia variant="icon"><GraduationCap /></EmptyMedia>
            <EmptyTitle>No training sessions yet</EmptyTitle>
            <EmptyDescription>Plan training programs and track participant counts.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Program</TableHead>
                <TableHead>Trainer</TableHead>
                <TableHead>Dates</TableHead>
                <TableHead className="text-right">Participants</TableHead>
                <TableHead>Status</TableHead>
                {(canManage || canDelete) && <TableHead className="w-24 text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((t: any) => (
                <TableRow key={t.id}>
                  <TableCell className="font-medium text-xs">{t.title}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{t.trainer || "—"}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {t.startDate}{t.endDate ? ` → ${t.endDate}` : ""}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs">{t.participantsCount}</TableCell>
                  <TableCell>
                    <Badge
                      variant={t.status === "completed" ? "default" : t.status === "cancelled" ? "destructive" : "outline"}
                      className="text-[10px] capitalize"
                    >
                      {String(t.status).replace("_", " ")}
                    </Badge>
                  </TableCell>
                  {(canManage || canDelete) && (
                    <TableCell className="text-right">
                      <div className="inline-flex gap-1">
                        {canManage && (
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            onClick={() =>
                              Drawer.open("employees:training", { item: t }, {
                                title: `Edit ${t.title}`,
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
                                title: `Delete "${t.title}"?`,
                                onConfirm: async () => {
                                  await EmployeeTrainingModel.delete({ where: { id: Number(t.id) } });
                                  toast.add({ title: "Training deleted.", type: "success" });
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
