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
      order: { id: "desc" },
      limit: { take: 50 },
    }).catch(() => []);
  }, [context.orgId]);

  const isLoading = state.isLoading && !state.data;
  const rows = (state.data ?? []) as any[];
  const average = computeAverageRating(rows);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xl font-bold">
            {average.toFixed(1)}
            <span className="ml-1 text-xs font-normal text-muted-foreground">
              / 5.0
            </span>
          </div>
          <div className="text-[11px] text-muted-foreground">
            {rows.length} recent rating{rows.length === 1 ? "" : "s"}
          </div>
        </div>
        <Star className="size-5 fill-amber-400 text-amber-400" />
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
        <div className="flex flex-col gap-1.5">
          {rows.slice(0, 4).map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs"
            >
              <span className="truncate font-medium">
                {r.title || r.entityName || "Rating"}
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
