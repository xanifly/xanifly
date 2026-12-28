import { TasksListView } from "../../partials/TasksListView";

export default function TasksTodayPage() {
  return (
    <TasksListView
      mode="today"
      title="Today's Focus"
      description="Tasks due today and overdue items needing immediate attention."
    />
  );
}
