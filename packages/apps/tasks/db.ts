import db from "xanos/db";
import TaskAssigneeSchema from "./schemas/TaskAssigneeSchema";
import TaskCommentSchema from "./schemas/TaskCommentSchema";
import TaskSchema from "./schemas/TaskSchema";
import TaskSubtaskSchema from "./schemas/TaskSubtaskSchema";

export const TaskModel = db.model(TaskSchema);
export const TaskSubtaskModel = db.model(TaskSubtaskSchema);
export const TaskCommentModel = db.model(TaskCommentSchema);
export const TaskAssigneeModel = db.model(TaskAssigneeSchema);

export {
  TaskSchema,
  TaskSubtaskSchema,
  TaskCommentSchema,
  TaskAssigneeSchema,
};
export {
  TASK_PRIORITIES,
  TASK_RECURRENCES,
  TASK_STATUSES,
  TASK_TYPES,
  type TaskPriority,
  type TaskRecurrence,
  type TaskStatus,
  type TaskType,
} from "./schemas/TaskSchema";

export default db;
