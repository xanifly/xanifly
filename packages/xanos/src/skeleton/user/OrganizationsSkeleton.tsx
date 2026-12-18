import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
} from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";

export function OrganizationsSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Skeleton className="h-9 w-full sm:w-80" />
        <Skeleton className="h-8 w-36" />
      </div>
      <ItemGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((idx) => (
          <Item key={idx} variant="outline" className="bg-card">
            <Skeleton className="size-10 shrink-0 rounded-full" />
            <ItemContent className="min-w-0">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-4 w-44" />
            </ItemContent>
            <ItemActions>
              <Skeleton className="size-8 rounded-md" />
            </ItemActions>
          </Item>
        ))}
      </ItemGroup>
    </div>
  );
}
