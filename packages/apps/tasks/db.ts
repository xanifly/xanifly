import db from "xanos/db";
import TaskSchema from "./schemas/TaskSchema";
import TaskSubtaskSchema from "./schemas/TaskSubtaskSchema";

export const TaskModel = db.model(TaskSchema);
export const TaskSubtaskModel = db.model(TaskSubtaskSchema);

export { TaskSchema, TaskSubtaskSchema };
export {
  TASK_PRIORITIES,
  TASK_STATUSES,
  TASK_TYPES,
  type TaskPriority,
  type TaskStatus,
  type TaskType,
} from "./schemas/TaskSchema";

export default db;
