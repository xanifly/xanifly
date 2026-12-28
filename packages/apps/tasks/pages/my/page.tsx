import { TasksListView } from "../../partials/TasksListView";

export default function MyTasksPage() {
  return (
    <TasksListView
      mode="my"
      title="My Tasks"
      description="Tasks assigned directly to you across all apps."
    />
  );
}
