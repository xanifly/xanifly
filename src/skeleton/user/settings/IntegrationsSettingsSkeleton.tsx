import { Skeleton } from "@/components/ui/skeleton";
import { CatalogGridSkeleton } from "./CatalogGridSkeleton";

export function IntegrationsSettingsSkeleton() {
  return <CatalogGridSkeleton titleWidth="w-40" tabCount={4} roundedLogo />;
}

export function IntegrationDetailSettingsSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-8 w-32 rounded-md" />
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <Skeleton className="size-20 shrink-0 rounded-2xl" />
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <Skeleton className="h-7 w-52" />
          <Skeleton className="h-3.5 w-44" />
          <Skeleton className="h-4 w-full max-w-xl" />
        </div>
      </div>
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}
