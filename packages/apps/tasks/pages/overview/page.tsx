import { useMemo } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Flame,
  ListTodo,
} from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
import { Drawer, orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Bar,
  BarChart,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  KpiCard,
  CartesianGrid,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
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
  XAxis,
  YAxis,
  type ChartConfig,
} from "xanos/ui";
import { TaskModel, type TaskPriority, type TaskStatus } from "../../db";
import {
  TASK_PRIORITY_META,
  TASK_STATUS_META,
  formatShortDate,
  isTaskClosed,
  isTaskDueToday,
  isTaskOverdue,
} from "../../lib/tasksUtils";

const PRIORITY_ORDER: TaskPriority[] = ["urgent", "high", "medium", "low"];
const STATUS_ORDER: TaskStatus[] = [
  "todo",
  "in_progress",
  "waiting",
  "completed",
  "cancelled",
];

const PRIORITY_CHART_CONFIG = {
  count: {
    label: "Tasks",
    color: "var(--chart-5)",
  },
} satisfies ChartConfig;

const STATUS_CHART_CONFIG = {
  count: {
    label: "Tasks",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig;

const PRIORITY_RANK: Record<string, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

export default function TasksOverviewPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const state = useSync(async () => {
    if (!orgId) return [] as any[];
    const rows = (await TaskModel.find({
      where: { organization: orgId },
      select: {
        id: true,
        title: true,
        status: true,
        priority: true,
        dueDate: true,
        sourceApp: true,
      },
      order: { id: "desc" },
      limit: { take: 2000 },
      cache: true,
    }).catch(() => [])) as any[];
    return rows ?? [];
  }, [orgId]);

  const isLoading = state.isLoading && !state.data;
  const tasks = state.data ?? [];

  const stats = useMemo(() => {
    let total = 0;
    let open = 0;
    let urgent = 0;
    let high = 0;
    let today = 0;
    let overdue = 0;
    let completed = 0;

    const priorityCounts = new Map<TaskPriority, number>();
    const statusCounts = new Map<TaskStatus, number>();

    for (const t of tasks) {
      total += 1;
      const st = (t.status as TaskStatus) || "todo";
      const pr = (t.priority as TaskPriority) || "medium";
      statusCounts.set(st, (statusCounts.get(st) ?? 0) + 1);
      if (!isTaskClosed(st)) {
        open += 1;
        priorityCounts.set(pr, (priorityCounts.get(pr) ?? 0) + 1);
        if (pr === "urgent") urgent += 1;
        if (pr === "high") high += 1;
        if (isTaskDueToday(t.dueDate, st)) today += 1;
        if (isTaskOverdue(t.dueDate, st)) overdue += 1;
      } else if (st === "completed") {
        completed += 1;
      }
    }

    const priorityData = PRIORITY_ORDER.map((p) => ({
      priority: p,
      label: TASK_PRIORITY_META[p].label,
      count: priorityCounts.get(p) ?? 0,
    }));

    const statusData = STATUS_ORDER.map((s) => ({
      status: s,
      label: TASK_STATUS_META[s].label,
      count: statusCounts.get(s) ?? 0,
    })).filter((x) => x.count > 0);

    const priorityTasks = tasks
      .filter((t) => !isTaskClosed(t.status as TaskStatus))
      .sort((a, b) => {
        const pa = PRIORITY_RANK[String(a.priority ?? "medium")] ?? 9;
        const pb = PRIORITY_RANK[String(b.priority ?? "medium")] ?? 9;
        if (pa !== pb) return pa - pb;
        const da = a.dueDate ? String(a.dueDate) : "9999-12-31";
        const db = b.dueDate ? String(b.dueDate) : "9999-12-31";
        return da.localeCompare(db);
      })
      .slice(0, 10);

    return {
      total,
      open,
      urgent,
      high,
      urgentHigh: urgent + high,
      today,
      overdue,
      completed,
      priorityData,
      statusData,
      priorityTasks,
    };
  }, [tasks]);

  if (!workspace) return null;
  const baseHref = `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/tasks`;

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Tasks Overview"
        description="Focus on urgent priorities, overdue deadlines, and team workload."
        actions={
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={() => navigate(baseHref)}
          >
            All Tasks
            <ArrowRight className="size-3.5" />
          </Button>
        }
      />

      {/* Priority-First KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-3.5 lg:grid-cols-5">
        <KpiCard
          title="Urgent & High"
          value={stats.urgentHigh}
          subtitle={`${stats.urgent} urgent · ${stats.high} high`}
          icon={Flame}
          tone="rose"
          tintValue
          isLoading={isLoading}
          onClick={() =>
            navigate(`${baseHref}?priority=${stats.urgent > 0 ? "urgent" : "high"}`)
          }
        />
        <KpiCard
          title="Overdue"
          value={stats.overdue}
          subtitle="Past due date"
          icon={AlertTriangle}
          tone="orange"
          tintValue
          isLoading={isLoading}
          onClick={() => navigate(`${baseHref}/overdue`)}
        />
        <KpiCard
          title="Due Today"
          value={stats.today}
          subtitle="Scheduled today"
          icon={CalendarClock}
          tone="amber"
          isLoading={isLoading}
          onClick={() => navigate(`${baseHref}/today`)}
        />
        <KpiCard
          title="Open Tasks"
          value={stats.open}
          subtitle={`Of ${stats.total} total tasks`}
          icon={ListTodo}
          tone="sky"
          isLoading={isLoading}
          onClick={() => navigate(`${baseHref}?tab=open`)}
        />
        <KpiCard
          title="Completed"
          value={stats.completed}
          subtitle={
            stats.total > 0
              ? `${Math.round((stats.completed / stats.total) * 100)}% done`
              : "No tasks yet"
          }
          icon={CheckCircle2}
          tone="emerald"
          tintValue
          isLoading={isLoading}
          onClick={() => navigate(`${baseHref}?tab=closed`)}
          className="col-span-2 lg:col-span-1"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">
              Open Tasks by Priority
            </CardTitle>
            <CardDescription className="text-xs">
              Active workload ranked by urgency
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-[210px] w-full rounded-lg" />
            ) : (
              <ChartContainer
                config={PRIORITY_CHART_CONFIG}
                className="h-[210px] w-full"
              >
                <BarChart data={stats.priorityData}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    fontSize={11}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                    fontSize={11}
                    width={28}
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar
                    dataKey="count"
                    fill="var(--color-count)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Tasks by Status</CardTitle>
            <CardDescription className="text-xs">
              Distribution of all {stats.total} tasks
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-[210px] w-full rounded-lg" />
            ) : stats.statusData.length === 0 ? (
              <div className="flex h-[210px] items-center justify-center text-sm text-muted-foreground">
                No tasks recorded yet.
              </div>
            ) : (
              <ChartContainer
                config={STATUS_CHART_CONFIG}
                className="h-[210px] w-full"
              >
                <BarChart data={stats.statusData}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    fontSize={11}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                    fontSize={11}
                    width={28}
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar
                    dataKey="count"
                    fill="var(--color-count)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* High Priority Tasks Table */}
      <Card className="gap-0 overflow-hidden pb-0">
        <CardHeader className="border-b pb-3">
          <CardTitle className="text-sm font-medium">
            Top Priority Queue
          </CardTitle>
          <CardDescription className="text-xs">
            Open tasks sorted by priority and nearest due date
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-3 p-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-8 w-full" />
              ))}
            </div>
          ) : stats.priorityTasks.length === 0 ? (
            <Empty className="border-0 py-10">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <CheckCircle2 />
                </EmptyMedia>
                <EmptyTitle>All caught up</EmptyTitle>
                <EmptyDescription>
                  No open tasks requiring attention right now.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Task</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stats.priorityTasks.map((t) => {
                  const prMeta = TASK_PRIORITY_META[t.priority as TaskPriority];
                  const stMeta = TASK_STATUS_META[t.status as TaskStatus];
                  const overdue = isTaskOverdue(
                    t.dueDate,
                    t.status as TaskStatus,
                  );
                  const src = String(t.sourceApp ?? "").trim();

                  return (
                    <TableRow
                      key={t.id}
                      className="cursor-pointer"
                      onClick={() =>
                        Drawer.open(
                          "tasks:task",
                          {
                            task: t,
                            onChanged: () => void state.reload(),
                          },
                          {
                            title: String(t.title || "Task"),
                            onSuccess: () => void state.reload(),
                          },
                        )
                      }
                    >
                      <TableCell>
                        <div className="text-xs font-medium">{t.title}</div>
                        {src && src !== "tasks" && (
                          <span className="text-[10px] text-muted-foreground capitalize">
                            {src}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={`text-[10px] ${prMeta?.className ?? ""}`}
                        >
                          {prMeta?.label ?? t.priority}
                        </Badge>
                      </TableCell>
                      <TableCell
                        className={`text-xs ${overdue ? "font-medium text-rose-600 dark:text-rose-400" : "text-muted-foreground"}`}
                      >
                        {t.dueDate ? formatShortDate(t.dueDate) : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge
                          variant="outline"
                          className={`text-[10px] ${stMeta?.className ?? ""}`}
                        >
                          {stMeta?.label ?? t.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
