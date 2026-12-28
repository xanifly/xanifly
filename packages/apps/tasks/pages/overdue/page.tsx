import { TasksListView } from "../../partials/TasksListView";

export default function TasksOverduePage() {
  return (
    <TasksListView
      mode="overdue"
      title="Overdue Tasks"
      description="Open tasks that have passed their due date."
    />
  );
}
