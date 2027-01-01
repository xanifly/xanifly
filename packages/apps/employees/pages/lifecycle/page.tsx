import { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Check,
  CheckSquare,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  UserMinus,
  UserPlus,
} from "lucide-react";
import { useSync } from "xansync";
import { Confirm, Drawer } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  SectionPageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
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
import { TaskModel, type TaskPriority, type TaskStatus } from "@xanos/tasks/db";
import { Tasks } from "@xanos/tasks/lib";
import {
  TASK_PRIORITY_META,
  TASK_STATUS_META,
  formatShortDate,
  isTaskOverdue,
  parseTaskLabels,
} from "@xanos/tasks/utils";
import { loadOrgStaff, type StaffMember } from "../../lib/staffLoader";
import { employeesPermission } from "../../permission";

type LifecycleType = "onboarding" | "offboarding";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

export default function HrmLifecyclePage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const canManage = employeesPermission.has("manage");
  const canDelete = employeesPermission.has("delete");

  const [tab, setTab] = useState<LifecycleType>("onboarding");
  const [employeeFilter, setEmployeeFilter] = useState<string>("all");

  const state = useSync(async () => {
    if (!orgId) {
      return {
        tasks: [] as any[],
        staff: [] as StaffMember[],
        staffMap: new Map<number, StaffMember>(),
        assigneeMap: new Map<number, number[]>(),
        subtaskCounts: new Map<number, { done: number; total: number }>(),
        commentCounts: new Map<number, number>(),
      };
    }
    const [staff, tasks, assigneeMap, subtaskCounts, commentCounts] =
      await Promise.all([
        loadOrgStaff(orgId),
        TaskModel.find({
          where: {
            organization: orgId,
            sourceApp: "employees",
            entityType: "employee",
          },
          order: { id: "desc" },
          limit: { take: 500 },
        }),
        Tasks.listAssigneeMap(orgId),
        Tasks.listSubtaskCounts(orgId),
        Tasks.listCommentCounts(orgId),
      ]);
    const staffMap = new Map<number, StaffMember>();
    for (const s of staff) {
      staffMap.set(s.employeeId, s);
    }
    return {
      tasks: (tasks ?? []) as any[],
      staff,
      staffMap,
      assigneeMap,
      subtaskCounts,
      commentCounts,
    };
  }, [orgId]);

  const allTasks = state.data?.tasks ?? [];
  const staff = state.data?.staff ?? [];
  const staffMap = state.data?.staffMap ?? new Map<number, StaffMember>();
  const assigneeMap = state.data?.assigneeMap ?? new Map<number, number[]>();
  const subtaskCounts =
    state.data?.subtaskCounts ?? new Map<number, { done: number; total: number }>();
  const commentCounts = state.data?.commentCounts ?? new Map<number, number>();

  const rows = useMemo(() => {
    return allTasks.filter((t: any) => {
      const grp = (t.entityGroup as LifecycleType) || "onboarding";
      if (grp !== tab) return false;
      if (employeeFilter !== "all") {
        const targetId = Number(employeeFilter);
        const matchesEntity = Number(t.entityId ?? 0) === targetId;
        const matchesAssignee = (assigneeMap.get(Number(t.id)) ?? []).includes(
          targetId,
        );
        if (!matchesEntity && !matchesAssignee) return false;
      }
      return true;
    });
  }, [allTasks, tab, employeeFilter, assigneeMap]);

  const onboardingCount = useMemo(
    () =>
      allTasks.filter(
        (t: any) => ((t.entityGroup as LifecycleType) || "onboarding") === "onboarding",
      ).length,
    [allTasks],
  );
  const offboardingCount = useMemo(
    () =>
      allTasks.filter((t: any) => t.entityGroup === "offboarding").length,
    [allTasks],
  );

  const selectedStaffMember =
    employeeFilter !== "all" ? staffMap.get(Number(employeeFilter)) : undefined;

  const openAddDrawer = (targetTab: LifecycleType = tab) => {
    const lifecycleLabel =
      targetTab === "offboarding"
        ? { id: "lifecycle:offboarding", name: "Offboarding", color: "rose" as const }
        : { id: "lifecycle:onboarding", name: "Onboarding", color: "emerald" as const };
    Drawer.open(
      "tasks:task",
      {
        item: null,
        sourceApp: "employees",
        entityType: "employee",
        ...(selectedStaffMember
          ? {
              entityId: selectedStaffMember.employeeId,
              initialAssigneeIds: [selectedStaffMember.employeeId],
            }
          : {}),
        entityGroup: targetTab,
        defaultType: "checklist",
        defaultLabels: [lifecycleLabel],
        allowManage: canManage,
        onChanged: () => void state.reload(),
      },
      {
        title:
          targetTab === "offboarding"
            ? "New Offboarding Task"
            : "New Onboarding Task",
        onSuccess: () => void state.reload(),
      },
    );
  };

  const openTaskDrawer = (
    task: any,
    defaultTab: "details" | "checklist" | "comments" = "details",
  ) => {
    Drawer.open(
      "tasks:task",
      {
        task,
        defaultTab,
        allowManage: canManage,
        onChanged: () => void state.reload(),
      },
      {
        title: task?.title || "Task Details",
        onSuccess: () => void state.reload(),
      },
    );
  };

  const toggleDone = async (task: any) => {
    try {
      const { status: next } = await Tasks.toggleDone(
        Number(task.id),
        task.status as TaskStatus,
        task,
      );
      toast.add({
        title: next === "completed" ? "Task completed." : "Task reopened.",
        type: "success",
      });
      await state.reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to update task.",
        type: "error",
      });
    }
  };

  const switchLifecycleGroup = async (task: any, nextGroup: LifecycleType) => {
    try {
      const existingLabels = parseTaskLabels(task.labels).filter(
        (lbl) =>
          lbl.id !== "lifecycle:onboarding" &&
          lbl.id !== "lifecycle:offboarding",
      );
      const nextLabel =
        nextGroup === "offboarding"
          ? {
              id: "lifecycle:offboarding",
              name: "Offboarding",
              color: "rose" as const,
            }
          : {
              id: "lifecycle:onboarding",
              name: "Onboarding",
              color: "emerald" as const,
            };
      await TaskModel.update({
        where: { id: Number(task.id) },
        data: {
          entityGroup: nextGroup,
          labels: [...existingLabels, nextLabel] as any,
        },
      });
      toast.add({
        title:
          nextGroup === "offboarding"
            ? "Moved to Offboarding."
            : "Moved to Onboarding.",
        type: "success",
      });
      await state.reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to move task.",
        type: "error",
      });
    }
  };

  const deleteTask = (task: any) => {
    void Confirm.danger({
      title: `Delete "${task.title}"?`,
      description: "This will also remove its checklist items and comments.",
      onConfirm: async () => {
        await Tasks.delete(Number(task.id));
        toast.add({ title: "Task deleted.", type: "success" });
        await state.reload();
      },
    });
  };

  if (!workspace) return null;

  const renderAddTaskAction = () => {
    if (!canManage) return null;
    return (
      <Button size="sm" onClick={() => openAddDrawer(tab)}>
        <Plus className="mr-1.5 size-4" />
        Add {tab === "offboarding" ? "Offboarding" : "Onboarding"} Task
      </Button>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <SectionPageHeader
        title="Onboarding & Offboarding"
        description="Employee checklist tasks powered by the shared Tasks workspace."
        actions={renderAddTaskAction()}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={tab}
          onValueChange={(v) => v && setTab(v as LifecycleType)}
        >
          <TabsList className="h-9 p-1">
            <TabsTrigger value="onboarding" className="gap-1.5 px-3 text-xs">
              <UserPlus className="size-3.5" />
              Onboarding ({onboardingCount})
            </TabsTrigger>
            <TabsTrigger value="offboarding" className="gap-1.5 px-3 text-xs">
              <UserMinus className="size-3.5" />
              Offboarding ({offboardingCount})
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <Select
          value={employeeFilter}
          onValueChange={(v) => v && setEmployeeFilter(String(v))}
        >
          <SelectTrigger size="sm" className="w-full rounded-lg bg-card sm:w-52">
            <SelectValue>
              {employeeFilter === "all"
                ? "All Employees"
                : (staffMap.get(Number(employeeFilter))?.name ?? "Employee")}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Employees</SelectItem>
            {staff.map((s) => (
              <SelectItem key={s.employeeId} value={String(s.employeeId)}>
                {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {state.isLoading && !state.data ? (
        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Task</TableHead>
                <TableHead>Employee</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-14 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[0, 1, 2, 3].map((idx) => (
                <TableRow key={idx}>
                  <TableCell>
                    <Skeleton className="h-3.5 w-44" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-3.5 w-28" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-3.5 w-20" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-3.5 w-14" />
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
        </div>
      ) : rows.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CheckSquare />
            </EmptyMedia>
            <EmptyTitle>No {tab} tasks yet</EmptyTitle>
            <EmptyDescription>
              Add checklist items like ID card issuance, laptop handover, or
              exit clearance. They also appear in the Tasks app.
            </EmptyDescription>
          </EmptyHeader>
          {canManage && <EmptyContent>{renderAddTaskAction()}</EmptyContent>}
        </Empty>
      ) : (
        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Task</TableHead>
                <TableHead>Employee</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-14 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((t: any) => {
                const id = Number(t.id);
                const linkedIds = Array.from(
                  new Set([
                    ...(Number(t.entityId ?? 0) > 0 ? [Number(t.entityId)] : []),
                    ...(assigneeMap.get(id) ?? []),
                  ]),
                );
                const taskStaff = linkedIds
                  .map((empId) => staffMap.get(empId))
                  .filter((s): s is StaffMember => Boolean(s));
                const st = t.status as TaskStatus;
                const done = st === "completed";
                const overdue = isTaskOverdue(t.dueDate, st);
                const stMeta = TASK_STATUS_META[st];
                const prioMeta = TASK_PRIORITY_META[t.priority as TaskPriority];
                const subCount = subtaskCounts.get(id);
                const comCount = commentCounts.get(id) ?? 0;

                return (
                  <TableRow
                    key={id}
                    className="cursor-pointer"
                    onClick={() => openTaskDrawer(t, "details")}
                  >
                    <TableCell>
                      <div
                        className={
                          done
                            ? "text-xs text-muted-foreground line-through"
                            : "text-xs font-medium"
                        }
                      >
                        {t.title}
                      </div>
                      {(subCount?.total || comCount > 0) && (
                        <div className="mt-1 flex items-center gap-2 text-[10px] text-muted-foreground">
                          {subCount && subCount.total > 0 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openTaskDrawer(t, "checklist");
                              }}
                              className="inline-flex items-center gap-0.5 hover:text-foreground"
                            >
                              <CheckSquare className="size-2.5" />
                              {subCount.done}/{subCount.total}
                            </button>
                          )}
                          {comCount > 0 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openTaskDrawer(t, "comments");
                              }}
                              className="inline-flex items-center gap-0.5 hover:text-foreground"
                            >
                              <MessageSquare className="size-2.5" />
                              {comCount}
                            </button>
                          )}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      {taskStaff.length === 1 ? (
                        <div className="flex items-center gap-2">
                          <Avatar className="size-5.5 shrink-0">
                            {taskStaff[0]!.avatar && (
                              <AvatarImage
                                src={taskStaff[0]!.avatar}
                                alt={taskStaff[0]!.name}
                              />
                            )}
                            <AvatarFallback className="text-[9px] font-semibold">
                              {getInitials(taskStaff[0]!.name)}
                            </AvatarFallback>
                          </Avatar>
                          <span className="text-xs text-muted-foreground">
                            {taskStaff[0]!.name}
                          </span>
                        </div>
                      ) : taskStaff.length > 1 ? (
                        <AvatarGroup className="shrink-0">
                          {taskStaff.slice(0, 3).map((emp) => (
                            <Avatar key={emp.employeeId} className="size-5.5">
                              {emp.avatar && (
                                <AvatarImage src={emp.avatar} alt={emp.name} />
                              )}
                              <AvatarFallback className="text-[9px] font-semibold">
                                {getInitials(emp.name)}
                              </AvatarFallback>
                            </Avatar>
                          ))}
                          {taskStaff.length > 3 && (
                            <AvatarGroupCount className="size-5.5 text-[9px]">
                              +{taskStaff.length - 3}
                            </AvatarGroupCount>
                          )}
                        </AvatarGroup>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell
                      className={`whitespace-nowrap text-xs ${
                        overdue
                          ? "font-medium text-rose-600 dark:text-rose-400"
                          : "text-muted-foreground"
                      }`}
                    >
                      {t.dueDate ? formatShortDate(t.dueDate) : "—"}
                    </TableCell>
                    <TableCell
                      className={`text-xs font-medium ${prioMeta?.className ?? ""}`}
                    >
                      {prioMeta?.label ?? t.priority}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={`whitespace-nowrap text-[10px] ${stMeta?.className ?? ""}`}
                      >
                        {stMeta?.label ?? st}
                      </Badge>
                    </TableCell>
                    <TableCell
                      className="text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              type="button"
                              size="icon-sm"
                              variant="ghost"
                              aria-label={`Actions for ${t.title}`}
                            />
                          }
                        >
                          <MoreHorizontal className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          {canManage && (
                            <>
                              <DropdownMenuItem
                                onClick={() => void toggleDone(t)}
                              >
                                {done ? (
                                  <>
                                    <RotateCcw className="mr-2 size-3.5" />
                                    Reopen Task
                                  </>
                                ) : (
                                  <>
                                    <Check className="mr-2 size-3.5 text-emerald-600 dark:text-emerald-400" />
                                    Mark Completed
                                  </>
                                )}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => openTaskDrawer(t, "details")}
                              >
                                <Pencil className="mr-2 size-3.5" />
                                Open in Tasks
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() =>
                                  void switchLifecycleGroup(
                                    t,
                                    tab === "onboarding"
                                      ? "offboarding"
                                      : "onboarding",
                                  )
                                }
                              >
                                <ArrowLeftRight className="mr-2 size-3.5" />
                                Move to{" "}
                                {tab === "onboarding"
                                  ? "Offboarding"
                                  : "Onboarding"}
                              </DropdownMenuItem>
                            </>
                          )}
                          {canDelete && (
                            <>
                              {canManage && <DropdownMenuSeparator />}
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => deleteTask(t)}
                              >
                                <Trash2 className="mr-2 size-3.5" />
                                Delete
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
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
