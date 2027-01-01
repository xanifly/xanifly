import { Star } from "lucide-react";
import { useSync } from "xansync";
import { type AppWidgetConfig, type AppWidgetContext } from "xanos";
import { Skeleton } from "xanos/ui";
import { RatingModel } from "./db";
import { computeAverageRating, formatShortDate } from "./lib/ratingsUtils";

function RatingsSummaryWidget({ context }: { context: AppWidgetContext }) {
  const state = useSync(async () => {
    if (!context.orgId) return [] as any[];
    return RatingModel.find({
      where: { organization: context.orgId },
      select: {
        id: true,
        rating: true,
        title: true,
        createdAt: true,
      },
      order: { id: "desc" },
      limit: { take: 50 },
      cache: true,
    }).catch(() => []);
  }, [context.orgId]);

  const isLoading = state.isLoading && !state.data;
  const rows = (state.data ?? []) as any[];
  const average = computeAverageRating(rows);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden rounded-xl border bg-card p-4">
      <div className="flex shrink-0 items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Star className="size-4 fill-amber-400 text-amber-400" />
          <span className="text-sm font-semibold">Ratings Summary</span>
        </div>
        <span className="font-mono text-xs font-semibold">
          {average.toFixed(1)}
          <span className="ml-0.5 text-[10px] font-normal text-muted-foreground">
            /5
          </span>
        </span>
      </div>
      <div className="text-[11px] text-muted-foreground">
        {rows.length} recent rating{rows.length === 1 ? "" : "s"}
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-1.5">
          <Skeleton className="h-8 w-full rounded-md" />
          <Skeleton className="h-8 w-full rounded-md" />
        </div>
      ) : rows.length === 0 ? (
        <div className="py-3 text-center text-xs text-muted-foreground">
          No ratings yet
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto pr-1">
          {rows.slice(0, 8).map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs"
            >
              <span className="truncate font-medium">
                {r.title || "Rating"}
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] text-muted-foreground">
                <Star className="size-3 fill-amber-400 text-amber-400" />
                {r.rating} · {formatShortDate(r.createdAt)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export const ratingsWidgets: readonly AppWidgetConfig[] = [
  {
    id: "ratings:summary",
    title: "Ratings Summary",
    description: "Average score and latest feedback across your apps.",
    category: "list",
    size: "1/3",
    defaultEnabled: true,
    order: 50,
    permission: "ratings:view",
    component: RatingsSummaryWidget,
  },
];
