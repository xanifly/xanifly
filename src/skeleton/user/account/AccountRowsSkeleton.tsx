import { Skeleton } from "@/components/ui/skeleton";

export function AccountRowsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="flex flex-col gap-2">
      {Array.from({ length: count }).map((_, idx) => (
        <Skeleton key={idx} className="h-10 w-full rounded-md" />
      ))}
    </div>
  );
}
