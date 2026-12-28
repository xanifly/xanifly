import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";
import TaskSchema from "./TaskSchema";

class TaskSubtaskSchema extends Model {
  table = "task_subtasks";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    task: XQL.one(TaskSchema).onDelete("CASCADE").index(),
    title: XQL.string(220),
    isDone: XQL.boolean().default(false),
    sortOrder: XQL.number().int().default(0),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default TaskSubtaskSchema;
