import { CalendarOff, Users } from "lucide-react";
import { useSync } from "xansync";
import { type AppWidgetConfig, type AppWidgetContext } from "xanos";
import { Badge, Skeleton } from "xanos/ui";
import { EmployeeLeaveModel } from "./db";
import { loadOrgStaff } from "./lib/staffLoader";

function HeadcountWidget({ context }: { context: AppWidgetContext }) {
  const state = useSync(async () => {
    if (!context.orgId) {
      return { total: 0, active: 0, onLeave: 0 };
    }
    const staff = await loadOrgStaff(context.orgId);
    let active = 0;
    let onLeave = 0;
    for (const s of staff) {
      if (s.status === "active") active += 1;
      else if (s.status === "on_leave") onLeave += 1;
    }
    return { total: staff.length, active, onLeave };
  }, [context.orgId]);

  const isLoading = state.isLoading && !state.data;
  const data = state.data ?? { total: 0, active: 0, onLeave: 0 };

  return (
    <div className="flex h-full flex-col justify-between gap-3 rounded-xl border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">Active Staff</span>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Users className="size-4" />
        </span>
      </div>
      <div>
        {isLoading ? (
          <Skeleton className="h-7 w-14" />
        ) : (
          <div className="font-mono text-2xl font-bold">{data.active}</div>
        )}
        <div className="mt-1 text-[11px] text-muted-foreground">
          {isLoading
            ? "Loading staff..."
            : `${data.total} total · ${data.onLeave} on leave`}
        </div>
      </div>
    </div>
  );
}

function PendingLeavesWidget({ context }: { context: AppWidgetContext }) {
  const state = useSync(async () => {
    if (!context.orgId) {
      return { items: [] as any[], staffMap: new Map<number, string>() };
    }
    const [staff, leaves] = await Promise.all([
      loadOrgStaff(context.orgId),
      EmployeeLeaveModel.find({
        where: { organization: context.orgId, status: "pending" },
        order: { id: "desc" },
        limit: { take: 6 },
        cache: true,
      }).catch(() => []),
    ]);
    const staffMap = new Map<number, string>();
    for (const s of staff) {
      staffMap.set(s.employeeId, s.name);
    }
    return { items: (leaves ?? []) as any[], staffMap };
  }, [context.orgId]);

  const isLoading = state.isLoading && !state.data;
  const items = state.data?.items ?? [];
  const staffMap = state.data?.staffMap ?? new Map<number, string>();

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden rounded-xl border bg-card p-4">
      <div className="flex shrink-0 items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarOff className="size-4 text-amber-500" />
          <span className="text-sm font-semibold">Pending Leaves</span>
        </div>
        <Badge variant="secondary" className="h-5 font-mono text-[10px]">
          {isLoading ? "…" : items.length}
        </Badge>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-1.5">
          <Skeleton className="h-8 w-full rounded-md" />
          <Skeleton className="h-8 w-full rounded-md" />
        </div>
      ) : items.length === 0 ? (
        <div className="flex items-center justify-center gap-1.5 py-3 text-xs text-muted-foreground">
          <CalendarOff className="size-3.5" />
          No pending leave requests
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto pr-1">
          {items.slice(0, 8).map((leave: any) => {
            const empId = Number(
              typeof leave.employee === "object"
                ? leave.employee?.id
                : leave.employee,
            );
            const name = staffMap.get(empId) ?? "Employee";
            return (
              <div
                key={leave.id}
                className="flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs"
              >
                <span className="truncate font-medium">{name}</span>
                <span className="shrink-0 text-[10px] capitalize text-muted-foreground">
                  {String(leave.type ?? "leave").replace(/_/g, " ")}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export const employeesWidgets: readonly AppWidgetConfig[] = [
  {
    id: "employees:headcount",
    title: "Active Staff",
    description: "Active headcount and staff currently on leave.",
    category: "kpi",
    size: "1/4",
    defaultEnabled: true,
    order: 60,
    permission: "employees:view",
    component: HeadcountWidget,
  },
  {
    id: "employees:pending_leaves",
    title: "Pending Leaves",
    description: "Recent staff leave requests waiting for approval.",
    category: "list",
    size: "1/3",
    defaultEnabled: false,
    order: 61,
    permission: "employees:leaves",
    component: PendingLeavesWidget,
  },
];
