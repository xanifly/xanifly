import { Model, XQL } from "xansql";
import {
  OrganizationSchema,
  OrganizationTeamSchema,
  UserSchema,
} from "xanos/db";
import TaskSchema from "./TaskSchema";

class TaskAssigneeSchema extends Model {
  table = "task_assignees";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    task: XQL.one(TaskSchema).onDelete("CASCADE").index(),
    teamMember: XQL.one(OrganizationTeamSchema).onDelete("CASCADE").index(),
    assignBy: XQL.one(UserSchema).nullable().onDelete("SET NULL").index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default TaskAssigneeSchema;
