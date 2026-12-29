import { Model, XQL } from "xansql";
import { BranchSchema, OrganizationSchema, UserSchema } from "xanos/db";

export const TASK_TYPES = [
  "general",
  "follow_up",
  "inquiry",
  "checklist",
  "reminder",
  "call",
  "meeting",
] as const;

export const TASK_STATUSES = [
  "todo",
  "in_progress",
  "waiting",
  "completed",
  "cancelled",
] as const;

export const TASK_PRIORITIES = ["low", "medium", "high", "urgent"] as const;

export const TASK_RECURRENCES = ["none", "daily", "weekly", "monthly"] as const;

export type TaskType = (typeof TASK_TYPES)[number];
export type TaskStatus = (typeof TASK_STATUSES)[number];
export type TaskPriority = (typeof TASK_PRIORITIES)[number];
export type TaskRecurrence = (typeof TASK_RECURRENCES)[number];

class TaskSchema extends Model {
  table = "tasks";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).onDelete("CASCADE").index(),
    title: XQL.string(220),
    description: XQL.string(1000).nullable(),
    type: XQL.enum(TASK_TYPES).default("general").index(),
    status: XQL.enum(TASK_STATUSES).default("todo").index(),
    priority: XQL.enum(TASK_PRIORITIES).default("medium").index(),
    recurrence: XQL.enum(TASK_RECURRENCES).default("none").index(),
    labels: XQL.json().nullable(),
    coverColor: XQL.string(30).nullable(),
    dueDate: XQL.string(10).nullable().index(), // YYYY-MM-DD
    dueTime: XQL.string(5).nullable(), // HH:mm
    completedAt: XQL.date().nullable(),
    createdBy: XQL.one(UserSchema).nullable().onDelete("SET NULL").index(),
    // Universal entity link so every app can reuse this single tasks table
    sourceApp: XQL.string(40).default("tasks").index(),
    entityType: XQL.string(60).nullable().index(),
    entityId: XQL.number().int().nullable().index(),
    groupKey: XQL.string(60).nullable().index(),
    sortOrder: XQL.number().int().default(0),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default TaskSchema;
