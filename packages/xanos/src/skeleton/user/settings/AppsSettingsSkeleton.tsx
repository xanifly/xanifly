import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CatalogGridSkeleton } from "./CatalogGridSkeleton";

export function AppsSettingsSkeleton() {
  return <CatalogGridSkeleton titleWidth="w-20" tabCount={2} />;
}

export function AppDetailSettingsSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-8 w-28 rounded-md" />
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <Skeleton className="size-20 shrink-0 rounded-2xl" />
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <Skeleton className="h-7 w-44" />
          <Skeleton className="h-3.5 w-52" />
          <Skeleton className="h-4 w-full max-w-xl" />
          <Skeleton className="h-8 w-24 rounded-md" />
        </div>
      </div>
      <div className="flex items-center gap-3 border-b pb-2">
        <Skeleton className="h-7 w-20 rounded-md" />
        <Skeleton className="h-7 w-28 rounded-md" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1].map((idx) => (
          <Card key={idx} size="sm" className="shadow-none">
            <CardHeader>
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-4 w-64 max-w-full" />
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Skeleton className="h-5 w-24 rounded-full" />
              <Skeleton className="h-5 w-28 rounded-full" />
              <Skeleton className="h-5 w-20 rounded-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
