import { Notification, extractRelationId, orgBranchHref } from "xanos";
import {
  TaskCommentModel,
  TaskModel,
  TaskSubtaskModel,
  type TaskPriority,
  type TaskRecurrence,
  type TaskStatus,
  type TaskType,
} from "../db";
import { getNextRecurringDate } from "./tasksUtils";

export interface CreateTaskInput {
  organization: number;
  branch: number;
  title: string;
  description?: string | null;
  type?: TaskType;
  status?: TaskStatus;
  priority?: TaskPriority;
  recurrence?: TaskRecurrence;
  dueDate?: string | null;
  dueTime?: string | null;
  assignee?: number | null;
  createdBy?: number | null;
  sourceApp?: string;
  entityType?: string | null;
  entityId?: number | null;
  groupKey?: string | null;
  sortOrder?: number;
}

export interface EntityTaskQuery {
  organization: number;
  sourceApp: string;
  entityType: string;
  entityId: number;
  groupKey?: string;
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
    return TaskModel.create({
      data: {
        organization: input.organization,
        branch: input.branch,
        title: input.title.trim(),
        description: input.description?.trim() || null,
        type: input.type ?? "general",
        status: input.status ?? "todo",
        priority: input.priority ?? "medium",
        recurrence: input.recurrence ?? "none",
        dueDate: input.dueDate || null,
        dueTime: input.dueTime || null,
        assignee: input.assignee ?? null,
        createdBy: input.createdBy ?? null,
        sourceApp: input.sourceApp ?? "tasks",
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
        groupKey: input.groupKey ?? null,
        sortOrder: input.sortOrder ?? 0,
      },
    });
  },

  async listForEntity(query: EntityTaskQuery) {
    const where: Record<string, any> = {
      organization: query.organization,
      sourceApp: query.sourceApp,
      entityType: query.entityType,
      entityId: query.entityId,
    };
    if (query.groupKey) where.groupKey = query.groupKey;

    return TaskModel.find({
      where,
      order: { sortOrder: "asc", id: "asc" },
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

    const assigneeId = extractRelationId(task.assignee);
    const createdById = extractRelationId(task.createdBy);

    await Tasks.create({
      organization: orgId,
      branch: branchId,
      title: String(task.title ?? ""),
      description: task.description ?? null,
      type: (task.type as TaskType) || "general",
      status: "todo",
      priority: (task.priority as TaskPriority) || "medium",
      recurrence,
      dueDate: nextDue,
      dueTime: task.dueTime ?? null,
      assignee: assigneeId > 0 ? assigneeId : null,
      createdBy: createdById > 0 ? createdById : null,
      sourceApp: String(task.sourceApp ?? "tasks"),
      entityType: task.entityType ?? null,
      entityId: task.entityId ?? null,
      groupKey: task.groupKey ?? null,
      sortOrder: Number(task.sortOrder ?? 0),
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
    target: Omit<CreateTaskInput, "title" | "sortOrder">,
    titles: readonly string[],
  ) {
    const created = [];
    for (let i = 0; i < titles.length; i++) {
      const title = titles[i]?.trim();
      if (!title) continue;
      created.push(
        await Tasks.create({
          ...target,
          type: target.type ?? "checklist",
          title,
          sortOrder: i,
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

  async listSubtaskCounts(orgId: number): Promise<Map<number, { done: number; total: number }>> {
    const map = new Map<number, { done: number; total: number }>();
    if (!orgId) return map;
    const rows = (await TaskSubtaskModel.find({
      where: { organization: orgId },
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

  async listCommentCounts(orgId: number): Promise<Map<number, number>> {
    const map = new Map<number, number>();
    if (!orgId) return map;
    const rows = (await TaskCommentModel.find({
      where: { organization: orgId },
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
