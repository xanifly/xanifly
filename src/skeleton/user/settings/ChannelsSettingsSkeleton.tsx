import { Skeleton } from "@/components/ui/skeleton";
import { CatalogGridSkeleton } from "./CatalogGridSkeleton";

export function ChannelsSettingsSkeleton() {
  return <CatalogGridSkeleton titleWidth="w-36" tabCount={5} roundedLogo />;
}

export function ChannelDetailSettingsSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-8 w-32 rounded-md" />
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <Skeleton className="size-20 shrink-0 rounded-2xl" />
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <Skeleton className="h-7 w-52" />
          <Skeleton className="h-3.5 w-44" />
          <Skeleton className="h-4 w-full max-w-xl" />
          <Skeleton className="h-8 w-24 rounded-md" />
        </div>
      </div>
      <div className="flex items-center gap-3 border-b pb-2">
        <Skeleton className="h-7 w-20 rounded-md" />
        <Skeleton className="h-7 w-24 rounded-md" />
      </div>
      <Skeleton className="aspect-video w-full max-w-2xl rounded-xl" />
    </div>
  );
}
