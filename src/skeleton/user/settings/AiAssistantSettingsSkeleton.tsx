import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function AiAssistantSettingsSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="h-5 w-14 rounded-full" />
      </div>

      <Card className="shadow-none">
        <CardContent className="flex items-center justify-between gap-4 py-4">
          <div className="flex items-center gap-3">
            <Skeleton className="size-10 shrink-0 rounded-lg" />
            <div className="flex flex-col gap-1.5">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-3.5 w-72 max-w-full" />
            </div>
          </div>
          <Skeleton className="h-5 w-9 rounded-full" />
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-2 border-b pb-1.5">
        <Skeleton className="h-7 w-32 rounded-md" />
        <Skeleton className="h-7 w-36 rounded-md" />
        <Skeleton className="h-7 w-32 rounded-md" />
      </div>

      <Card className="shadow-none">
        <CardHeader>
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="flex flex-col gap-1.5">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-9 w-full rounded-md" />
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-1.5">
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-16 w-full rounded-md" />
          </div>
        </CardContent>
        <CardFooter className="justify-end border-t">
          <Skeleton className="h-8 w-32 rounded-md" />
        </CardFooter>
      </Card>
    </div>
  );
}
