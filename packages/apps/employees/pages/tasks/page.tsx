import { TasksListView } from "@xanos/tasks/list";

export default function EmployeeTasksPage() {
  return (
    <TasksListView
      mode="all"
      lockedSourceApp="employees"
      title="Employee Tasks"
      description="Tasks linked to employees and HR workflows."
    />
  );
}
