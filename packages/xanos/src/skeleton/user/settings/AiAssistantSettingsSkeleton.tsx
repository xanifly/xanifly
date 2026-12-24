import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function AiAssistantSettingsSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-6 w-16 rounded-full" />
      </div>

      {/* Single Clean Card */}
      <Card className="shadow-none">
        <CardContent className="flex flex-col gap-6 py-5">
          {/* Enable Row */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Skeleton className="size-10 shrink-0 rounded-xl" />
              <div className="flex flex-col gap-1.5">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3.5 w-52" />
              </div>
            </div>
            <Skeleton className="h-5 w-9 rounded-full" />
          </div>

          {/* Dock Mode Cards */}
          <div className="flex flex-col gap-2">
            <Skeleton className="h-3.5 w-12" />
            <div className="grid grid-cols-2 gap-3">
              {Array.from({ length: 2 }).map((_, i) => (
                <div
                  key={i}
                  className="flex items-center gap-3 rounded-xl bg-muted/50 px-4 py-3"
                >
                  <Skeleton className="size-9 shrink-0 rounded-lg" />
                  <Skeleton className="h-4 w-14" />
                </div>
              ))}
            </div>
          </div>

          {/* 2x2 Identity Grid */}
          <div className="grid gap-4 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex flex-col gap-1.5">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-9 w-full rounded-md" />
              </div>
            ))}
          </div>

          {/* Save Button */}
          <div className="flex justify-end pt-1">
            <Skeleton className="h-9 w-28 rounded-md" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
