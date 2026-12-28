import {
  TaskModel,
  TaskSubtaskModel,
  type TaskPriority,
  type TaskStatus,
  type TaskType,
} from "../db";

export interface CreateTaskInput {
  organization: number;
  branch: number;
  title: string;
  description?: string | null;
  type?: TaskType;
  status?: TaskStatus;
  priority?: TaskPriority;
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

  async toggleDone(taskId: number, currentStatus: TaskStatus) {
    const nextStatus: TaskStatus =
      currentStatus === "completed" ? "todo" : "completed";
    await TaskModel.update({
      where: { id: taskId },
      data: {
        status: nextStatus,
        completedAt: nextStatus === "completed" ? new Date() : null,
      },
    });
    return nextStatus;
  },

  async setStatus(taskId: number, status: TaskStatus) {
    await TaskModel.update({
      where: { id: taskId },
      data: {
        status,
        completedAt: status === "completed" ? new Date() : null,
      },
    });
  },

  async delete(taskId: number) {
    return TaskModel.delete({ where: { id: taskId } });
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

  async addSubtask(organization: number, taskId: number, title: string, sortOrder = 0) {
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
};
