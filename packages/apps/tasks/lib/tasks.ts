import { Notification, extractRelationId, orgBranchHref } from "xanos";
import {
  TaskAssigneeModel,
  TaskCommentModel,
  TaskModel,
  TaskSubtaskModel,
  type TaskPriority,
  type TaskRecurrence,
  type TaskStatus,
} from "../db";
import {
  getNextRecurringDate,
  normalizeAssigneeIds,
} from "./tasksUtils";

export interface CreateTaskInput {
  organization: number;
  branch: number;
  title: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  recurrence?: TaskRecurrence;
  coverColor?: string | null;
  dueDate?: string | null;
  dueTime?: string | null;
  assignees?: number[] | null;
  assignBy?: number | null;
  createdBy?: number | null;
  sourceApp?: string;
  entityType?: string | null;
  entityId?: number | null;
  entityGroup?: string | null;
}

export interface EntityTaskQuery {
  organization: number;
  sourceApp: string;
  entityType: string;
  entityId: number;
  entityGroup?: string;
}

export interface TaskNotificationContext {
  orgId: number;
  branchId?: number | null;
  orgOid?: string | null;
  branchBid?: string | null;
  actorId?: number | null;
  taskTitle: string;
}

/**
 * Reusable Tasks API for any Xanifly app (employees, customers, orders, warranty, chat, etc.).
 */
export const Tasks = {
  async create(input: CreateTaskInput) {
    const assigneeList = normalizeAssigneeIds(input.assignees);
    const created = await TaskModel.create({
      data: {
        organization: input.organization,
        branch: input.branch,
        title: input.title.trim(),
        description: input.description?.trim() || null,
        status: input.status ?? "todo",
        priority: input.priority ?? "medium",
        recurrence: input.recurrence ?? "none",
        coverColor: input.coverColor ?? null,
        dueDate: input.dueDate || null,
        dueTime: input.dueTime || null,
        createdBy: input.createdBy ?? null,
        sourceApp: input.sourceApp ?? "tasks",
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
        entityGroup: input.entityGroup ?? null,
      },
    });
    const newTaskId = Number((created as any)?.id ?? 0);
    if (newTaskId > 0 && assigneeList.length > 0) {
      await Tasks.setAssignees(
        input.organization,
        newTaskId,
        assigneeList,
        input.assignBy ?? input.createdBy ?? null,
      );
    }
    return created;
  },

  async listForEntity(query: EntityTaskQuery) {
    const where: Record<string, any> = {
      organization: query.organization,
      sourceApp: query.sourceApp,
      entityType: query.entityType,
      entityId: query.entityId,
    };
    if (query.entityGroup) where.entityGroup = query.entityGroup;

    return TaskModel.find({
      where,
      order: { id: "asc" },
      limit: { take: 200 },
    });
  },

  /**
   * When a recurring task is completed, automatically spawns its next occurrence.
   */
  async spawnNextRecurrence(task: any): Promise<boolean> {
    const recurrence = (task?.recurrence as TaskRecurrence) || "none";
    if (recurrence === "none") return false;
    const nextDue = getNextRecurringDate(task.dueDate, recurrence);
    if (!nextDue) return false;

    const orgId = extractRelationId(task.organization);
    const branchId = extractRelationId(task.branch);
    if (!orgId || !branchId) return false;

    const taskId = Number(task?.id ?? 0);
    const relIds = taskId > 0 ? await Tasks.listTaskAssignees(taskId) : [];
    const assigneeList = normalizeAssigneeIds(
      Array.isArray(task?.assignees) ? task.assignees : relIds,
    );
    const createdById = extractRelationId(task.createdBy);

    await Tasks.create({
      organization: orgId,
      branch: branchId,
      title: String(task.title ?? ""),
      description: task.description ?? null,
      status: "todo",
      priority: (task.priority as TaskPriority) || "medium",
      recurrence,
      coverColor: task.coverColor ?? null,
      dueDate: nextDue,
      dueTime: task.dueTime ?? null,
      assignees: assigneeList,
      createdBy: createdById > 0 ? createdById : null,
      sourceApp: String(task.sourceApp ?? "tasks"),
      entityType: task.entityType ?? null,
      entityId: task.entityId ?? null,
      entityGroup: task.entityGroup ?? null,
    });
    return true;
  },

  async toggleDone(
    taskId: number,
    currentStatus: TaskStatus,
    taskRecord?: any,
  ): Promise<{ status: TaskStatus; spawnedNext: boolean }> {
    const nextStatus: TaskStatus =
      currentStatus === "completed" ? "todo" : "completed";
    await TaskModel.update({
      where: { id: taskId },
      data: {
        status: nextStatus,
        completedAt: nextStatus === "completed" ? new Date() : null,
      },
    });
    let spawnedNext = false;
    if (nextStatus === "completed" && taskRecord) {
      spawnedNext = await Tasks.spawnNextRecurrence(taskRecord);
    }
    return { status: nextStatus, spawnedNext };
  },

  async setStatus(taskId: number, status: TaskStatus, taskRecord?: any) {
    const prevStatus = taskRecord?.status as TaskStatus | undefined;
    await TaskModel.update({
      where: { id: taskId },
      data: {
        status,
        completedAt: status === "completed" ? new Date() : null,
      },
    });
    if (
      status === "completed" &&
      prevStatus !== "completed" &&
      taskRecord &&
      taskRecord.recurrence &&
      taskRecord.recurrence !== "none"
    ) {
      return Tasks.spawnNextRecurrence(taskRecord);
    }
    return false;
  },

  async delete(taskId: number) {
    return TaskModel.delete({ where: { id: taskId } });
  },

  async bulkComplete(taskIds: readonly number[]) {
    if (taskIds.length === 0) return;
    await TaskModel.update({
      where: { id: { in: [...taskIds] } },
      data: { status: "completed", completedAt: new Date() },
    });
  },

  async bulkDelete(taskIds: readonly number[]) {
    if (taskIds.length === 0) return;
    await TaskModel.delete({
      where: { id: { in: [...taskIds] } },
    });
  },

  async applyChecklist(
    target: Omit<CreateTaskInput, "title">,
    titles: readonly string[],
  ) {
    const created = [];
    for (let i = 0; i < titles.length; i++) {
      const title = titles[i]?.trim();
      if (!title) continue;
      created.push(
        await Tasks.create({
          ...target,
          title,
        }),
      );
    }
    return created;
  },

  // --- Subtasks / Checklist ---
  async listSubtasks(taskId: number) {
    if (!taskId) return [];
    return TaskSubtaskModel.find({
      where: { task: taskId },
      order: { sortOrder: "asc", id: "asc" },
      limit: { take: 200 },
    });
  },

  async listSubtaskCounts(
    orgId: number,
    taskIds?: readonly number[],
  ): Promise<Map<number, { done: number; total: number }>> {
    const map = new Map<number, { done: number; total: number }>();
    if (!orgId || (taskIds && taskIds.length === 0)) return map;
    const rows = (await TaskSubtaskModel.find({
      where: {
        organization: orgId,
        ...(taskIds ? { task: { in: [...taskIds] } } : {}),
      },
      select: { task: true, isDone: true },
      limit: { take: 2000 },
    }).catch(() => [])) as any[];
    for (const r of rows ?? []) {
      const tid = extractRelationId(r.task);
      if (!tid) continue;
      const cur = map.get(tid) ?? { done: 0, total: 0 };
      cur.total += 1;
      if (r.isDone) cur.done += 1;
      map.set(tid, cur);
    }
    return map;
  },

  async addSubtask(
    organization: number,
    taskId: number,
    title: string,
    sortOrder = 0,
  ) {
    return TaskSubtaskModel.create({
      data: {
        organization,
        task: taskId,
        title: title.trim(),
        isDone: false,
        sortOrder,
      },
    });
  },

  async toggleSubtask(subtaskId: number, currentDone: boolean) {
    await TaskSubtaskModel.update({
      where: { id: subtaskId },
      data: { isDone: !currentDone },
    });
    return !currentDone;
  },

  async deleteSubtask(subtaskId: number) {
    return TaskSubtaskModel.delete({ where: { id: subtaskId } });
  },

  // --- Comments ---
  async listComments(taskId: number) {
    if (!taskId) return [];
    return TaskCommentModel.find({
      where: { task: taskId },
      order: { id: "asc" },
      limit: { take: 200 },
    });
  },

  async listCommentCounts(
    orgId: number,
    taskIds?: readonly number[],
  ): Promise<Map<number, number>> {
    const map = new Map<number, number>();
    if (!orgId || (taskIds && taskIds.length === 0)) return map;
    const rows = (await TaskCommentModel.find({
      where: {
        organization: orgId,
        ...(taskIds ? { task: { in: [...taskIds] } } : {}),
      },
      select: { task: true },
      limit: { take: 2000 },
    }).catch(() => [])) as any[];
    for (const r of rows ?? []) {
      const tid = extractRelationId(r.task);
      if (!tid) continue;
      map.set(tid, (map.get(tid) ?? 0) + 1);
    }
    return map;
  },

  async addComment(input: {
    organization: number;
    task: number;
    author: number | null;
    body: string;
  }) {
    return TaskCommentModel.create({
      data: {
        organization: input.organization,
        task: input.task,
        author: input.author,
        body: input.body.trim(),
      },
    });
  },

  async deleteComment(commentId: number) {
    return TaskCommentModel.delete({ where: { id: commentId } });
  },

  // --- Assignees (relational `task_assignees`) ---
  async listTaskAssigneeDetails(
    taskId: number,
  ): Promise<Array<{ teamMemberId: number; assignById: number | null }>> {
    if (!taskId) return [];
    const rows = (await TaskAssigneeModel.find({
      where: { task: taskId },
      select: { teamMember: true, assignBy: true },
      order: { id: "asc" },
      limit: { take: 100 },
    }).catch(() => [])) as any[];
    const seen = new Set<number>();
    const out: Array<{ teamMemberId: number; assignById: number | null }> = [];
    for (const r of rows ?? []) {
      const teamMemberId = extractRelationId(r.teamMember);
      if (teamMemberId <= 0 || seen.has(teamMemberId)) continue;
      seen.add(teamMemberId);
      const ab = extractRelationId(r.assignBy);
      out.push({ teamMemberId, assignById: ab > 0 ? ab : null });
    }
    return out;
  },

  async listTaskAssignees(taskId: number): Promise<number[]> {
    const details = await Tasks.listTaskAssigneeDetails(taskId);
    return details.map((d) => d.teamMemberId);
  },

  async listAssigneeMap(
    orgId: number,
    taskIds?: readonly number[],
  ): Promise<Map<number, number[]>> {
    const map = new Map<number, number[]>();
    if (!orgId || (taskIds && taskIds.length === 0)) return map;
    const rows = (await TaskAssigneeModel.find({
      where: {
        organization: orgId,
        ...(taskIds ? { task: { in: [...taskIds] } } : {}),
      },
      select: { task: true, teamMember: true },
      order: { id: "asc" },
      limit: { take: 5000 },
    }).catch(() => [])) as any[];
    for (const r of rows ?? []) {
      const tid = extractRelationId(r.task);
      const mid = extractRelationId(r.teamMember);
      if (!tid || !mid) continue;
      const list = map.get(tid) ?? [];
      if (!list.includes(mid)) {
        list.push(mid);
        map.set(tid, list);
      }
    }
    return map;
  },

  async setAssignees(
    organization: number,
    taskId: number,
    teamMemberIds: readonly number[],
    assignBy?: number | null,
  ): Promise<number[]> {
    const desired = normalizeAssigneeIds(teamMemberIds);
    if (!organization || !taskId) return desired;

    const existingRows = (await TaskAssigneeModel.find({
      where: { task: taskId },
      select: { id: true, teamMember: true },
      limit: { take: 200 },
    }).catch(() => [])) as any[];

    const desiredSet = new Set(desired);
    const existingMemberSet = new Set<number>();

    for (const row of existingRows ?? []) {
      const mid = extractRelationId(row.teamMember);
      if (!mid || !desiredSet.has(mid) || existingMemberSet.has(mid)) {
        await TaskAssigneeModel.delete({ where: { id: Number(row.id) } });
      } else {
        existingMemberSet.add(mid);
      }
    }

    const assignById = assignBy && assignBy > 0 ? assignBy : null;
    for (const mid of desired) {
      if (!existingMemberSet.has(mid)) {
        await TaskAssigneeModel.create({
          data: {
            organization,
            task: taskId,
            teamMember: mid,
            assignBy: assignById,
          },
        });
      }
    }

    return desired;
  },

  // --- Notifications (reusing core `Notification`) ---
  notifyAssigned(
    ctx: TaskNotificationContext & { assigneeId: number },
  ) {
    if (!ctx.assigneeId || (ctx.actorId && ctx.assigneeId === ctx.actorId)) {
      return;
    }
    const href =
      ctx.orgOid && ctx.branchBid
        ? `${orgBranchHref(ctx.orgOid, ctx.branchBid)}/tasks/my`
        : null;
    void Notification.toUser(ctx.assigneeId, {
      orgId: ctx.orgId,
      branchId: ctx.branchId ?? null,
      type: "info",
      title: "New task assigned to you",
      message: ctx.taskTitle,
      href,
      excludeUserId: ctx.actorId ?? null,
    }).catch(() => {});
  },

  notifyCompleted(
    ctx: TaskNotificationContext & { createdById: number },
  ) {
    if (!ctx.createdById || (ctx.actorId && ctx.createdById === ctx.actorId)) {
      return;
    }
    const href =
      ctx.orgOid && ctx.branchBid
        ? `${orgBranchHref(ctx.orgOid, ctx.branchBid)}/tasks`
        : null;
    void Notification.toUser(ctx.createdById, {
      orgId: ctx.orgId,
      branchId: ctx.branchId ?? null,
      type: "success",
      title: "Task completed",
      message: ctx.taskTitle,
      href,
      excludeUserId: ctx.actorId ?? null,
    }).catch(() => {});
  },
};
