import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function AccountProfileSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Profile &amp; Account
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your personal information, avatar, and regional preferences.
        </p>
      </div>
      <Card className="shadow-none">
        <CardHeader>
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-64" />
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          {[0, 1, 2, 3].map((idx) => (
            <Skeleton key={idx} className="h-10 w-full rounded-md" />
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
