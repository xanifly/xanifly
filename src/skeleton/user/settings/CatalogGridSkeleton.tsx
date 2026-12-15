import {
  Card,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function CatalogGridSkeleton({
  titleWidth,
  tabCount,
  hasActionButton = false,
  roundedLogo = false,
}: {
  titleWidth: string;
  tabCount: number;
  hasActionButton?: boolean;
  roundedLogo?: boolean;
}) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <Skeleton className={`h-6 ${titleWidth}`} />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-5 w-24 rounded-full" />
          {hasActionButton && <Skeleton className="h-8 w-28 rounded-md" />}
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 border-b pb-1.5">
          {Array.from({ length: tabCount }).map((_, idx) => (
            <Skeleton key={idx} className="h-7 w-18 rounded-md" />
          ))}
        </div>
        <Skeleton className="h-9 w-full rounded-md sm:w-64" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((idx) => (
          <Card
            key={idx}
            size="sm"
            className="flex flex-col justify-between shadow-none"
          >
            <CardHeader className="flex flex-row items-start justify-between gap-4">
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-4/5" />
              </div>
              <Skeleton
                className={`size-10 shrink-0 ${roundedLogo ? "rounded-xl" : "rounded-lg"}`}
              />
            </CardHeader>
            <CardFooter className="justify-between border-t">
              <Skeleton className="h-3.5 w-20" />
              <Skeleton className="h-7 w-18 rounded-md" />
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}
