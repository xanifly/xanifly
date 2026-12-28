import { Model, XQL } from "xansql";
import { OrganizationSchema, UserSchema } from "xanos/db";
import TaskSchema from "./TaskSchema";

class TaskCommentSchema extends Model {
  table = "task_comments";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    task: XQL.one(TaskSchema).onDelete("CASCADE").index(),
    author: XQL.one(UserSchema).nullable().onDelete("SET NULL").index(),
    body: XQL.string(1000),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default TaskCommentSchema;
