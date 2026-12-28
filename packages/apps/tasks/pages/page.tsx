import { TasksListView } from "../partials/TasksListView";

export default function TasksPage() {
  return (
    <TasksListView
      mode="all"
      title="Tasks"
      description="Manage general tasks, customer follow-ups, inquiries, and checklists across all apps."
    />
  );
}
