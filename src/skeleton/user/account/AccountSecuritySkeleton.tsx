import { Skeleton } from "@/components/ui/skeleton";

export function AccountSessionsSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      {[0, 1].map((idx) => (
        <div
          key={idx}
          className="flex items-center justify-between gap-3 rounded-lg border p-3.5"
        >
          <div className="flex items-center gap-3">
            <Skeleton className="size-9 rounded-md" />
            <div className="flex flex-col gap-1.5">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-3 w-48" />
            </div>
          </div>
          <Skeleton className="h-7 w-16 rounded-md" />
        </div>
      ))}
    </div>
  );
}
