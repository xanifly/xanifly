import { extractRelationId } from "xanos";
import { TaskAssigneeModel, TaskModel, type TaskStatus } from "../db";
import { Tasks } from "./tasks";
import {
  collectUniqueTaskLabels,
  getTodayYmd,
  isTaskClosed,
  isTaskDueToday,
  isTaskOverdue,
  parseTaskLabels,
  type TaskLabelItem,
} from "./tasksUtils";
import {
  fetchOrgTeamMembers,
  resolveUserTeamMemberId,
  type OrgTeamMember,
} from "./teamMembers";

export type TasksViewMode = "all" | "my" | "today" | "overdue";
export type TaskSortField = "id" | "title" | "dueDate" | "priority" | "status";

export interface TasksMetaBundle {
  members: OrgTeamMember[];
  myTeamMemberId: number;
  empMap: Map<number, string>;
  memberMap: Map<number, OrgTeamMember>;
  availableLabels: TaskLabelItem[];
  availableSources: string[];
  stats: {
    total: number;
    open: number;
    inProgress: number;
    waiting: number;
    today: number;
    overdue: number;
    completed: number;
  };
}

export const EMPTY_TASKS_META: TasksMetaBundle = {
  members: [],
  myTeamMemberId: 0,
  empMap: new Map(),
  memberMap: new Map(),
  availableLabels: collectUniqueTaskLabels([]),
  availableSources: [],
  stats: {
    total: 0,
    open: 0,
    inProgress: 0,
    waiting: 0,
    today: 0,
    overdue: 0,
    completed: 0,
  },
};

export interface PaginatedTasksResult {
  tasks: any[];
  assigneeMap: Map<number, number[]>;
  subtaskCounts: Map<number, { done: number; total: number }>;
  commentCounts: Map<number, number>;
  total: number;
  page: number;
  pages: number;
}

export const EMPTY_PAGINATED_TASKS: PaginatedTasksResult = {
  tasks: [],
  assigneeMap: new Map(),
  subtaskCounts: new Map(),
  commentCounts: new Map(),
  total: 0,
  page: 1,
  pages: 1,
};

function intersectIds(a: number[] | null, b: number[]): number[] {
  if (a === null) return b;
  const setB = new Set(b);
  return a.filter((id) => setB.has(id));
}

async function listTeamMemberAssignedTaskIds(
  orgId: number,
  teamMemberId: number,
): Promise<number[]> {
  if (!orgId || !teamMemberId) return [];
  const rows = (await TaskAssigneeModel.find({
    where: { organization: orgId, teamMember: teamMemberId },
    select: { task: true },
    limit: { take: 5000 },
  }).catch(() => [])) as any[];
  const ids = new Set<number>();
  for (const r of rows ?? []) {
    const tid = extractRelationId(r.task);
    if (tid > 0) ids.add(tid);
  }
  return Array.from(ids);
}

async function listUserAssignedTaskIds(
  orgId: number,
  userId: number,
): Promise<number[]> {
  if (!orgId || !userId) return [];
  const teamMemberId = await resolveUserTeamMemberId(orgId, userId);
  if (!teamMemberId) return [];
  return listTeamMemberAssignedTaskIds(orgId, teamMemberId);
}

export async function fetchTasksMeta({
  orgId,
  mode,
  currentUserId,
  scopeToMine = false,
  sourceFilter = "all",
  allowedSourceApps,
}: {
  orgId: number;
  mode: TasksViewMode;
  currentUserId: number;
  scopeToMine?: boolean;
  sourceFilter?: string;
  allowedSourceApps?: string[];
}): Promise<TasksMetaBundle> {
  if (!orgId) return EMPTY_TASKS_META;

  const myOnly = mode === "my" || scopeToMine;
  const myTeamMemberId =
    currentUserId > 0
      ? await resolveUserTeamMemberId(orgId, currentUserId)
      : 0;

  const [members, myTaskIds] = await Promise.all([
    fetchOrgTeamMembers(orgId),
    myOnly && myTeamMemberId > 0
      ? listTeamMemberAssignedTaskIds(orgId, myTeamMemberId)
      : Promise.resolve<number[] | null>(null),
  ]);

  const empMap = new Map<number, string>();
  const memberMap = new Map<number, OrgTeamMember>();
  for (const m of members) {
    empMap.set(m.id, m.name);
    memberMap.set(m.id, m);
  }

  let rows: any[] = [];
  if (myOnly && (!myTeamMemberId || (myTaskIds && myTaskIds.length === 0))) {
    rows = [];
  } else {
    const metaAnd: Record<string, any>[] = [
      { organization: orgId },
      ...(myTaskIds ? [{ id: { in: myTaskIds } }] : []),
    ];
    if (sourceFilter === "manual") {
      metaAnd.push({
        OR: [{ sourceApp: null }, { sourceApp: "" }, { sourceApp: "tasks" }],
      });
    } else if (sourceFilter !== "all") {
      metaAnd.push({ sourceApp: sourceFilter });
    } else if (
      mode === "all" &&
      Array.isArray(allowedSourceApps) &&
      allowedSourceApps.length > 0
    ) {
      metaAnd.push({
        OR: [
          { sourceApp: null },
          { sourceApp: "" },
          { sourceApp: { in: allowedSourceApps } },
        ],
      });
    }
    rows = (await TaskModel.find({
      where: metaAnd.length === 1 ? metaAnd[0]! : { AND: metaAnd },
      select: {
        id: true,
        status: true,
        dueDate: true,
        labels: true,
        sourceApp: true,
      },
      limit: { take: 5000 },
    }).catch(() => [])) as any[];
  }

  let total = 0;
  let open = 0;
  let inProgress = 0;
  let waiting = 0;
  let today = 0;
  let overdue = 0;
  let completed = 0;

  const sourceSet = new Set<string>();
  for (const t of rows ?? []) {
    const src = String(t.sourceApp ?? "").trim();
    if (src && src !== "tasks") sourceSet.add(src);
    total += 1;
    const st = t.status as TaskStatus;
    if (st === "completed") completed += 1;
    if (st === "in_progress") inProgress += 1;
    if (st === "waiting") waiting += 1;
    if (!isTaskClosed(st)) {
      open += 1;
      if (isTaskDueToday(t.dueDate, st)) today += 1;
      if (isTaskOverdue(t.dueDate, st)) overdue += 1;
    }
  }

  return {
    members,
    myTeamMemberId,
    empMap,
    memberMap,
    availableLabels: collectUniqueTaskLabels(rows ?? []),
    availableSources: Array.from(sourceSet).sort(),
    stats: {
      total,
      open,
      inProgress,
      waiting,
      today,
      overdue,
      completed,
    },
  };
}

export async function fetchPaginatedTasks({
  orgId,
  mode,
  currentUserId,
  scopeToMine = false,
  page,
  pageSize,
  statusFilter,
  priorityFilter,
  typeFilter,
  sourceFilter = "all",
  allowedSourceApps,
  labelFilter,
  assigneeFilter,
  searchQuery,
  sortField = "id",
  sortDirection = "desc",
}: {
  orgId: number;
  mode: TasksViewMode;
  currentUserId: number;
  scopeToMine?: boolean;
  page: number;
  pageSize: number;
  statusFilter: "all" | "open" | "closed";
  priorityFilter: string;
  typeFilter: string;
  sourceFilter?: string;
  allowedSourceApps?: string[];
  labelFilter: string;
  assigneeFilter: string;
  searchQuery: string;
  sortField?: TaskSortField;
  sortDirection?: "asc" | "desc";
}): Promise<PaginatedTasksResult> {
  if (!orgId) return EMPTY_PAGINATED_TASKS;
  if ((mode === "my" || scopeToMine) && !currentUserId) {
    return EMPTY_PAGINATED_TASKS;
  }

  const andClauses: Record<string, any>[] = [{ organization: orgId }];
  const todayYmd = getTodayYmd();

  // Mode constraints
  if (mode === "today") {
    andClauses.push({ status: { notIn: ["completed", "cancelled"] } });
    andClauses.push({ dueDate: { not: null, lte: todayYmd } });
  } else if (mode === "overdue") {
    andClauses.push({ status: { notIn: ["completed", "cancelled"] } });
    andClauses.push({ dueDate: { not: null, lt: todayYmd } });
  } else {
    if (statusFilter === "open") {
      andClauses.push({ status: { notIn: ["completed", "cancelled"] } });
    } else if (statusFilter === "closed") {
      andClauses.push({ status: { in: ["completed", "cancelled"] } });
    }
  }

  if (priorityFilter !== "all") {
    andClauses.push({ priority: priorityFilter });
  }
  if (typeFilter !== "all") {
    andClauses.push({ type: typeFilter });
  }
  if (sourceFilter === "manual") {
    andClauses.push({
      OR: [{ sourceApp: null }, { sourceApp: "" }, { sourceApp: "tasks" }],
    });
  } else if (sourceFilter !== "all") {
    andClauses.push({ sourceApp: sourceFilter });
  } else if (
    mode === "all" &&
    Array.isArray(allowedSourceApps) &&
    allowedSourceApps.length > 0
  ) {
    // Only show manual tasks + apps that opted in via config.apps.tasks (`showInAll !== false`).
    // My Tasks (`mode === "my"`) always shows ALL tasks including hidden ones.
    andClauses.push({
      OR: [
        { sourceApp: null },
        { sourceApp: "" },
        { sourceApp: { in: allowedSourceApps } },
      ],
    });
  }

  const needle = searchQuery.trim();
  if (needle) {
    andClauses.push({
      OR: [
        { title: { contains: needle } },
        { description: { contains: needle } },
        { groupKey: { contains: needle } },
      ],
    });
  }

  // Relational / JSON set constraints resolved server-side before paginate()
  let allowedIds: number[] | null = null;
  let excludedIds: number[] = [];

  if (mode === "my" || scopeToMine) {
    const myIds = await listUserAssignedTaskIds(orgId, currentUserId);
    if (myIds.length === 0) return EMPTY_PAGINATED_TASKS;
    allowedIds = intersectIds(allowedIds, myIds);
  }

  if (assigneeFilter === "unassigned") {
    const rows = (await TaskAssigneeModel.find({
      where: { organization: orgId },
      select: { task: true },
      limit: { take: 5000 },
    }).catch(() => [])) as any[];
    const assignedSet = new Set<number>();
    for (const r of rows ?? []) {
      const tid = extractRelationId(r.task);
      if (tid > 0) assignedSet.add(tid);
    }
    excludedIds = Array.from(assignedSet);
  } else if (assigneeFilter !== "all") {
    const teamMemberId = Number(assigneeFilter);
    if (teamMemberId > 0) {
      const memberTaskIds = await listTeamMemberAssignedTaskIds(
        orgId,
        teamMemberId,
      );
      if (memberTaskIds.length === 0) return EMPTY_PAGINATED_TASKS;
      allowedIds = intersectIds(allowedIds, memberTaskIds);
    }
  }

  if (labelFilter !== "all") {
    const labeledRows = (await TaskModel.find({
      where: { organization: orgId, labels: { not: null } },
      select: { id: true, labels: true },
      limit: { take: 5000 },
    }).catch(() => [])) as any[];
    const labelMatchedIds = (labeledRows ?? [])
      .filter((r) =>
        parseTaskLabels(r.labels).some((lbl) => lbl.id === labelFilter),
      )
      .map((r) => Number(r.id))
      .filter((id) => id > 0);
    if (labelMatchedIds.length === 0) return EMPTY_PAGINATED_TASKS;
    allowedIds = intersectIds(allowedIds, labelMatchedIds);
  }

  if (allowedIds !== null) {
    if (allowedIds.length === 0) return EMPTY_PAGINATED_TASKS;
    andClauses.push({ id: { in: allowedIds } });
  }
  if (excludedIds.length > 0) {
    andClauses.push({ id: { notIn: excludedIds } });
  }

  const where = andClauses.length === 1 ? andClauses[0]! : { AND: andClauses };

  const paged = await TaskModel.paginate({
    where,
    order: { [sortField]: sortDirection },
    page,
    perpage: pageSize,
  });

  const tasks = (paged.results ?? []) as any[];
  const pageTaskIds = tasks
    .map((t) => Number(t.id))
    .filter((id) => id > 0);

  const [assigneeMap, subtaskCounts, commentCounts] =
    pageTaskIds.length > 0
      ? await Promise.all([
          Tasks.listAssigneeMap(orgId, pageTaskIds),
          Tasks.listSubtaskCounts(orgId, pageTaskIds),
          Tasks.listCommentCounts(orgId, pageTaskIds),
        ])
      : [
          new Map<number, number[]>(),
          new Map<number, { done: number; total: number }>(),
          new Map<number, number>(),
        ];

  return {
    tasks,
    assigneeMap,
    subtaskCounts,
    commentCounts,
    total: paged.total,
    page: paged.page,
    pages: paged.pages,
  };
}
