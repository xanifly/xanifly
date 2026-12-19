import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function BranchDashboardSkeleton() {
  return (
    <div className="h-full min-h-0 w-full overflow-y-auto px-4 py-4 pb-24 md:px-6 md:py-5 md:pb-8">
      <div className="grid w-full grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-12">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="col-span-1 sm:col-span-1 lg:col-span-3"
          >
            <Card className="h-full gap-1.5 [--card-spacing:--spacing(4)]">
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="size-7 rounded-full" />
              </CardHeader>
              <CardContent className="flex flex-col gap-1.5">
                <Skeleton className="h-6 w-28" />
                <Skeleton className="h-3.5 w-32" />
              </CardContent>
            </Card>
          </div>
        ))}

        <div className="col-span-1 sm:col-span-2 lg:col-span-12">
          <Card className="h-full">
            <CardHeader className="pb-2">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-3.5 w-52" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-56 w-full rounded-md" />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
