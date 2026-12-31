import { useMemo } from "react";
import { getRegisteredApps } from "xanos/apps";
import { useUserBranchWorkspace } from "xanos/hooks";
import { TasksListView } from "../partials/TasksListView";
import type { TasksIntegrationConfig } from "../types";

export default function TasksPage() {
  const workspace = useUserBranchWorkspace();
  const installedApps = workspace?.org.installedApps ?? [];

  const allowedSourceApps = useMemo(() => {
    const allowed = new Set<string>(["tasks"]);
    for (const app of getRegisteredApps()) {
      if (!installedApps.includes(app.id)) continue;
      const cfg = app.apps?.tasks as TasksIntegrationConfig | undefined;
      if (!cfg) continue;
      if (cfg.showInAll !== false) allowed.add(app.id);
    }
    return Array.from(allowed);
  }, [installedApps]);

  return (
    <TasksListView
      mode="all"
      allowedSourceApps={allowedSourceApps}
      title="Tasks"
      description="Manage general tasks, customer follow-ups, inquiries, and checklists across configured apps."
    />
  );
}
