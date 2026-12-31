import { TasksListView } from "@xanos/tasks/list";

export default function WarrantyTasksPage() {
  return (
    <TasksListView
      mode="all"
      lockedSourceApp="warranty"
      title="Warranty Tasks"
      description="Follow-up tasks linked to warranty claims."
    />
  );
}
