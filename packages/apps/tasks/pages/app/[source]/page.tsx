import { pathname } from "xanix";
import { getRegisteredApps } from "xanos/apps";
import { TasksListView } from "../../../partials/TasksListView";
import type { TasksIntegrationConfig } from "../../../types";

export default function TasksByAppPage() {
  const currentPath = pathname();
  const sourceAppId = decodeURIComponent(
    currentPath.segments[currentPath.segments.length - 1] ?? "",
  );

  const app = getRegisteredApps().find((a) => a.id === sourceAppId);
  const cfg = app?.apps?.tasks as TasksIntegrationConfig | undefined;
  const label = cfg?.sidebar?.label ?? cfg?.label ?? app?.name ?? sourceAppId;

  return (
    <TasksListView
      key={sourceAppId}
      mode="all"
      lockedSourceApp={sourceAppId}
      title={label}
      description={
        cfg?.sidebar?.description ?? `Manage tasks linked to ${label}.`
      }
    />
  );
}
