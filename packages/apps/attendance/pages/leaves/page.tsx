import { useMemo, useState } from "react";
import {
  CalendarOff,
  Check,
  MoreHorizontal,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useSync } from "xansync";
import { Confirm, Drawer, extractRelationId } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Input,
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
import { EmployeeLeaveModel, type LeaveStatus } from "@xanos/employees/db";
import { loadOrgStaff } from "@xanos/employees/lib";
import { getInitials } from "../../lib/attendanceUtils";
import { attendancePermission } from "../../permission";

type LeaveTab = "all" | LeaveStatus;

const LEAVE_STATUS_STYLE: Record<LeaveStatus, string> = {
  pending:
    "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  approved:
    "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  rejected:
    "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400",
};

export default function AttendanceLeavesPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? null;
  const canManage = attendancePermission.has("manage");
  const canDelete = attendancePermission.has("delete");

  const [tab, setTab] = useState<LeaveTab>("all");
  const [search, setSearch] = useState("");

  const state = useSync(async () => {
    if (!orgId) {
      return {
        staffMap: new Map<number, any>(),
        leaves: [] as any[],
      };
    }

    const [staff, leavesRaw] = await Promise.all([
      loadOrgStaff(orgId, { branchId }),
      EmployeeLeaveModel.find({
        where: { organization: orgId },
        order: { id: "desc" },
        limit: { take: 500 },
      }).catch(() => []),
    ]);

    const staffMap = new Map<number, any>();
    for (const s of staff) staffMap.set(s.teamId, s);

    const leaves = ((leavesRaw ?? []) as any[]).filter((l) =>
      staffMap.has(extractRelationId(l.employee)),
    );

    return { staffMap, leaves };
  }, [orgId, branchId]);

  const allLeaves = state.data?.leaves ?? [];
  const staffMap = state.data?.staffMap ?? new Map<number, any>();

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const l of allLeaves) {
      if (l.status === "pending") pending += 1;
      else if (l.status === "approved") approved += 1;
      else if (l.status === "rejected") rejected += 1;
    }
    return { all: allLeaves.length, pending, approved, rejected };
  }, [allLeaves]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allLeaves.filter((l: any) => {
      if (tab !== "all" && l.status !== tab) return false;
      if (!q) return true;
      const emp = staffMap.get(extractRelationId(l.employee));
      const haystack = [
        emp?.name ?? "",
        emp?.departmentName ?? "",
        l.type ?? "",
        l.reason ?? "",
        l.startDate ?? "",
        l.endDate ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [allLeaves, tab, search, staffMap]);

  const updateStatus = async (id: number, status: LeaveStatus) => {
    await EmployeeLeaveModel.update({ where: { id }, data: { status } });
    toast.add({ title: `Leave marked as ${status}.`, type: "success" });
    await state.reload();
  };

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Leaves"
        description={`Submit, track, and approve leave requests for ${workspace.branch.name}`}
        actions={
          <Button
            type="button"
            size="sm"
            className="gap-1.5"
            onClick={() =>
              Drawer.open(
                "employees:leave",
                { item: null },
                {
                  title: "Request Leave",
                  onSuccess: () => void state.reload(),
                },
              )
            }
          >
            <Plus className="size-4" />
            Request Leave
          </Button>
        }
      />

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs
            value={tab}
            onValueChange={(v) => setTab((v as LeaveTab) || "all")}
          >
            <TabsList variant="line">
              <TabsTrigger value="all">All ({counts.all})</TabsTrigger>
              <TabsTrigger value="pending">
                Pending ({counts.pending})
              </TabsTrigger>
              <TabsTrigger value="approved">
                Approved ({counts.approved})
              </TabsTrigger>
              <TabsTrigger value="rejected">
                Rejected ({counts.rejected})
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee or reason..."
              className="h-9 bg-card pl-8 text-xs"
            />
          </div>
        </div>

        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          {state.isLoading && !state.data ? (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Employee</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Dates</TableHead>
                  <TableHead className="text-right">Days</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-12 text-right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <Skeleton className="size-8 rounded-full" />
                        <div className="space-y-1">
                          <Skeleton className="h-3.5 w-28" />
                          <Skeleton className="h-3 w-36" />
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-3.5 w-16" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-3.5 w-36" />
                    </TableCell>
                    <TableCell className="text-right">
                      <Skeleton className="ml-auto h-3.5 w-8" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-5 w-16 rounded-full" />
                    </TableCell>
                    <TableCell className="text-right">
                      <Skeleton className="ml-auto size-7 rounded-md" />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : filteredRows.length === 0 ? (
            <Empty className="border-0 py-14">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <CalendarOff />
                </EmptyMedia>
                <EmptyTitle>No leave requests</EmptyTitle>
                <EmptyDescription>
                  Submitted leave requests for this branch will appear here.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Employee</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Dates</TableHead>
                  <TableHead className="text-right">Days</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-12 text-right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRows.map((l: any) => {
                  const emp = staffMap.get(extractRelationId(l.employee));
                  const empName = emp?.name ?? "Employee";
                  const status = (l.status || "pending") as LeaveStatus;
                  const canApproveOrReject = canManage && status === "pending";
                  const hasMenuActions = canApproveOrReject || canDelete;

                  return (
                    <TableRow key={l.id}>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <Avatar className="size-8">
                            {emp?.avatar ? (
                              <AvatarImage src={emp.avatar} alt={empName} />
                            ) : null}
                            <AvatarFallback className="text-[11px]">
                              {getInitials(empName)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium">
                              {empName}
                            </div>
                            {l.reason ? (
                              <div className="max-w-[240px] truncate text-xs text-muted-foreground">
                                {l.reason}
                              </div>
                            ) : (
                              <div className="truncate text-xs text-muted-foreground">
                                {emp?.departmentName ||
                                  emp?.designationTitle ||
                                  "Staff"}
                              </div>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs capitalize">
                        {l.type}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {l.startDate} → {l.endDate}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs font-semibold">
                        {l.days}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={`text-[11px] capitalize ${LEAVE_STATUS_STYLE[status] ?? ""}`}
                        >
                          {status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {hasMenuActions ? (
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <Button
                                  type="button"
                                  size="icon-xs"
                                  variant="ghost"
                                  aria-label="Actions"
                                />
                              }
                            >
                              <MoreHorizontal className="size-4" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-40">
                              {canApproveOrReject && (
                                <>
                                  <DropdownMenuItem
                                    onClick={() =>
                                      void updateStatus(Number(l.id), "approved")
                                    }
                                  >
                                    <Check className="mr-2 size-3.5 text-emerald-500" />
                                    Approve
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() =>
                                      void updateStatus(Number(l.id), "rejected")
                                    }
                                  >
                                    <X className="mr-2 size-3.5 text-rose-500" />
                                    Reject
                                  </DropdownMenuItem>
                                </>
                              )}
                              {canApproveOrReject && canDelete && (
                                <DropdownMenuSeparator />
                              )}
                              {canDelete && (
                                <DropdownMenuItem
                                  className="text-destructive focus:text-destructive"
                                  onClick={() =>
                                    void Confirm.danger({
                                      title: "Delete leave request?",
                                      onConfirm: async () => {
                                        await EmployeeLeaveModel.delete({
                                          where: { id: Number(l.id) },
                                        });
                                        toast.add({
                                          title: "Leave deleted.",
                                          type: "success",
                                        });
                                        await state.reload();
                                      },
                                    })
                                  }
                                >
                                  <Trash2 className="mr-2 size-3.5" />
                                  Delete
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </div>
      </div>
    </div>
  );
}
