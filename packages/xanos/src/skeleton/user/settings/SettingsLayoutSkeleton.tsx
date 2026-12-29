import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { AiAssistantSettingsSkeleton } from "./AiAssistantSettingsSkeleton";
import {
  AppDetailSettingsSkeleton,
  AppsSettingsSkeleton,
} from "./AppsSettingsSkeleton";
import { BranchesSettingsSkeleton } from "./BranchesSettingsSkeleton";
import {
  IntegrationDetailSettingsSkeleton,
  IntegrationsSettingsSkeleton,
} from "./IntegrationsSettingsSkeleton";
import { GeneralSettingsSkeleton } from "./GeneralSettingsSkeleton";
import { TeamSettingsSkeleton } from "./TeamSettingsSkeleton";

const SIDEBAR_GROUPS = [
  { labelWidth: "w-14", itemCount: 4 },
  { labelWidth: "w-20", itemCount: 3 },
  { labelWidth: "w-24", itemCount: 1 },
];

function OfficeHoursSettingsSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <div className="space-y-2">
        <Skeleton className="h-7 w-36" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="divide-y rounded-xl border bg-card">
        <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-56" />
          </div>
          <Skeleton className="h-8 w-36 shrink-0 rounded-md" />
        </div>
        <div className="flex items-center justify-between gap-4 px-5 py-4">
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-3 w-72 max-w-[60vw]" />
          </div>
          <Skeleton className="h-5 w-9 shrink-0 rounded-full" />
        </div>
        <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-64 max-w-[60vw]" />
          </div>
          <Skeleton className="h-8 w-28 shrink-0 rounded-md" />
        </div>
      </div>
    </div>
  );
}

function renderSettingsPageSkeleton(section: string, hasSubRoute: boolean) {
  switch (section) {
    case "branches":
      return <BranchesSettingsSkeleton />;
    case "office-hours":
      return <OfficeHoursSettingsSkeleton />;
    case "team":
      return <TeamSettingsSkeleton />;
    case "apps":
      return hasSubRoute ? (
        <AppDetailSettingsSkeleton />
      ) : (
        <AppsSettingsSkeleton />
      );
    case "integrations":
      return hasSubRoute ? (
        <IntegrationDetailSettingsSkeleton />
      ) : (
        <IntegrationsSettingsSkeleton />
      );
    case "ai-assistant":
      return <AiAssistantSettingsSkeleton />;
    default:
      return <GeneralSettingsSkeleton />;
  }
}

export function SettingsLayoutSkeleton({
  segments,
}: {
  segments: string[];
}) {
  // Path shape: /[org]/[branch]/settings/<section>/<subRoute?>
  const section = segments[3] ?? "";
  const hasSubRoute = Boolean(segments[4]);

  return (
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      <aside className="w-full shrink-0 border-b bg-card md:h-full md:w-60 md:border-r md:border-b-0">
        <ScrollArea className="w-full md:h-full">
          <div className="flex flex-col gap-4 px-3 py-3 md:py-4">
            <div className="flex gap-2 overflow-hidden md:hidden">
              {[0, 1, 2, 3, 4].map((idx) => (
                <Skeleton key={idx} className="h-8 w-20 shrink-0 rounded-md" />
              ))}
            </div>
            <div className="hidden md:flex md:flex-col md:gap-4">
              {SIDEBAR_GROUPS.map((group, gIdx) => (
                <div key={gIdx} className="flex flex-col gap-1">
                  <Skeleton
                    className={`mx-2.5 mb-1 h-3.5 ${group.labelWidth}`}
                  />
                  {Array.from({ length: group.itemCount }).map((_, iIdx) => (
                    <Skeleton key={iIdx} className="h-8 w-full rounded-md" />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </ScrollArea>
      </aside>

      <ScrollArea className="min-h-0 min-w-0 flex-1">
        <div className="p-4 md:p-8">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
            {renderSettingsPageSkeleton(section, hasSubRoute)}
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
