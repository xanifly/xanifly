import { pathname } from "xanix";
import { getRegisteredApps } from "xanos/apps";
import { ReviewsListView } from "../../../partials/ReviewsListView";
import type { ReviewsIntegrationConfig } from "../../../types";

export default function ReviewsByAppPage() {
  const currentPath = pathname();
  const sourceAppId = decodeURIComponent(
    currentPath.segments[currentPath.segments.length - 1] ?? "",
  );

  const app = getRegisteredApps().find((a) => a.id === sourceAppId);
  const cfg = app?.apps?.reviews as ReviewsIntegrationConfig | undefined;
  const label = cfg?.sidebar?.label ?? cfg?.label ?? app?.name ?? sourceAppId;

  return (
    <ReviewsListView
      key={sourceAppId}
      mode="all"
      lockedSourceApp={sourceAppId}
      title={label}
      description={
        cfg?.sidebar?.description ?? `Browse and manage reviews linked to ${label}.`
      }
    />
  );
}
