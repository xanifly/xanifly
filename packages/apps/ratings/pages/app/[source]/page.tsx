import { pathname } from "xanix";
import { getRegisteredApps } from "xanos/apps";
import { RatingsListView } from "../../../partials/RatingsListView";
import type { RatingsIntegrationConfig } from "../../../types";

export default function RatingsByAppPage() {
  const currentPath = pathname();
  const sourceAppId = decodeURIComponent(
    currentPath.segments[currentPath.segments.length - 1] ?? "",
  );

  const app = getRegisteredApps().find((a) => a.id === sourceAppId);
  const cfg = app?.apps?.ratings as RatingsIntegrationConfig | undefined;
  const label = cfg?.sidebar?.label ?? cfg?.label ?? app?.name ?? sourceAppId;

  return (
    <RatingsListView
      key={sourceAppId}
      mode="all"
      lockedSourceApp={sourceAppId}
      title={label}
      description={
        cfg?.sidebar?.description ?? `Browse and manage ratings linked to ${label}.`
      }
    />
  );
}
