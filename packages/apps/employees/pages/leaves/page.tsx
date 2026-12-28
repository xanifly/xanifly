import { useState } from "react";
import { CalendarOff, Check, Plus, Trash2, X } from "lucide-react";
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
import { EmployeeLeaveModel, type LeaveStatus } from "../../db";
import { buildEmployeeNameMap } from "../../lib/staffLoader";
import { employeesPermission } from "../../permission";

export default function HrmLeavesPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const canManage = employeesPermission.has("leaves");
  const canDelete = employeesPermission.has("delete");

  const [tab, setTab] = useState<"all" | LeaveStatus>("all");

  const state = useSync(async () => {
    if (!orgId) return { leaves: [], empMap: new Map<number, string>() };
    const [empMap, leaves] = await Promise.all([
      buildEmployeeNameMap(orgId),
      EmployeeLeaveModel.find({ where: { organization: orgId }, order: { id: "desc" } }),
    ]);
    return { leaves, empMap };
  }, [orgId]);

  const allLeaves = state.data?.leaves ?? [];
  const rows = tab === "all" ? allLeaves : allLeaves.filter((l: any) => l.status === tab);

  const updateStatus = async (id: number, status: LeaveStatus) => {
    await EmployeeLeaveModel.update({ where: { id }, data: { status } });
    toast.add({ title: `Leave marked as ${status}.`, type: "success" });
    await state.reload();
  };

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-4">
      <SectionPageHeader
        title="Leave Management"
        description="Submit, track, and approve employee leave requests"
        actions={
          <Button
            size="sm"
            onClick={() =>
              Drawer.open("employees:leave", { item: null }, {
                title: "Request Leave",
                onSuccess: () => void state.reload(),
              })
            }
          >
            <Plus className="mr-1.5 size-4" />
            New Leave
          </Button>
        }
      />

      <Tabs value={tab} onValueChange={(v) => setTab(v as "all" | LeaveStatus)}>
        <TabsList variant="line">
          <TabsTrigger value="all">All ({allLeaves.length})</TabsTrigger>
          <TabsTrigger value="pending">
            Pending ({allLeaves.filter((l: any) => l.status === "pending").length})
          </TabsTrigger>
          <TabsTrigger value="approved">Approved</TabsTrigger>
          <TabsTrigger value="rejected">Rejected</TabsTrigger>
        </TabsList>
      </Tabs>

      {state.isLoading ? (
        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Dates</TableHead>
                <TableHead className="text-right">Days</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-28 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[0, 1, 2, 3].map((idx) => (
                <TableRow key={idx}>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <Skeleton className="h-3.5 w-28" />
                      <Skeleton className="h-3 w-36" />
                    </div>
                  </TableCell>
                  <TableCell><Skeleton className="h-3.5 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-3.5 w-36" /></TableCell>
                  <TableCell className="text-right"><Skeleton className="ml-auto h-3.5 w-8" /></TableCell>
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
            <EmptyMedia variant="icon"><CalendarOff /></EmptyMedia>
            <EmptyTitle>No leave requests</EmptyTitle>
            <EmptyDescription>Submitted employee leave requests will appear here.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Dates</TableHead>
                <TableHead className="text-right">Days</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-28 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((l: any) => (
                <TableRow key={l.id}>
                  <TableCell>
                    <div className="font-medium text-xs">
                      {state.data?.empMap.get(extractRelationId(l.employee)) ?? "Employee"}
                    </div>
                    {l.reason && (
                      <div className="max-w-[240px] truncate text-[11px] text-muted-foreground">
                        {l.reason}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="capitalize text-xs">{l.type}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {l.startDate} → {l.endDate}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-semibold">
                    {l.days}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        l.status === "approved"
                          ? "default"
                          : l.status === "rejected"
                            ? "destructive"
                            : "outline"
                      }
                      className="text-[10px] capitalize"
                    >
                      {l.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1">
                      {canManage && l.status === "pending" && (
                        <>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            className="text-emerald-500 hover:bg-emerald-500/10"
                            title="Approve"
                            onClick={() => void updateStatus(Number(l.id), "approved")}
                          >
                            <Check className="size-3.5" />
                          </Button>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            className="text-rose-500 hover:bg-rose-500/10"
                            title="Reject"
                            onClick={() => void updateStatus(Number(l.id), "rejected")}
                          >
                            <X className="size-3.5" />
                          </Button>
                        </>
                      )}
                      {canDelete && (
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() =>
                            void Confirm.danger({
                              title: "Delete leave request?",
                              onConfirm: async () => {
                                await EmployeeLeaveModel.delete({ where: { id: Number(l.id) } });
                                toast.add({ title: "Leave deleted.", type: "success" });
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
