import { Plus, Star } from "lucide-react";
import { useSync } from "xansync";
import { Drawer } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { Badge, Button, Skeleton } from "xanos/ui";
import { type ReviewStatus } from "../db";
import { Reviews } from "../lib/reviews";
import { REVIEW_STATUS_META, formatShortDate } from "../lib/reviewsUtils";
import { reviewsPermission } from "../permission";

export interface EntityReviewsPanelProps {
  sourceApp: string;
  entityType: string;
  entityId: number;
  defaultCriteria?: string[];
  allowEdit?: boolean;
  title?: string;
}

export function EntityReviewsPanel({
  sourceApp,
  entityType,
  entityId,
  defaultCriteria,
  allowEdit,
  title = "Reviews & Feedback",
}: EntityReviewsPanelProps) {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const canRate =
    reviewsPermission.has("rate") ||
    reviewsPermission.has("manage") ||
    Boolean(allowEdit);

  const state = useSync(
    () =>
      orgId && entityId
        ? Reviews.getEntitySummary({
            organization: orgId,
            sourceApp,
            entityType,
            entityId,
          })
        : Promise.resolve({
            total: 0,
            average: 0,
            distribution: [],
            rows: [],
          }),
    [orgId, sourceApp, entityType, entityId],
  );

  const openRateDrawer = (review?: any) => {
    Drawer.open(
      "reviews:rate",
      {
        review: review ?? null,
        sourceApp,
        entityType,
        entityId,
        defaultCriteria,
        allowEdit,
        onChanged: () => void state.reload(),
      },
      {
        title: review ? "Review Details" : "Submit Review",
        onSuccess: () => void state.reload(),
      },
    );
  };

  const summary = state.data;

  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold">{title}</h4>
          <p className="text-xs text-muted-foreground">
            {summary && summary.total > 0
              ? `${summary.average.toFixed(1)} / 5.0 (${summary.total} review${summary.total === 1 ? "" : "s"})`
              : "No reviews yet"}
          </p>
        </div>
        {canRate && (
          <Button size="xs" variant="outline" onClick={() => openRateDrawer()}>
            <Plus className="mr-1 size-3.5" />
            Rate
          </Button>
        )}
      </div>

      {state.isLoading && !state.data ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-12 w-full rounded-lg" />
          <Skeleton className="h-12 w-full rounded-lg" />
        </div>
      ) : !summary || summary.rows.length === 0 ? (
        <div className="rounded-lg border border-dashed py-6 text-center text-xs text-muted-foreground">
          No reviews recorded yet.
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {summary.rows.slice(0, 5).map((r: any) => {
            const stMeta = REVIEW_STATUS_META[r.status as ReviewStatus];
            return (
              <div
                key={r.id}
                role="button"
                tabIndex={0}
                onClick={() => openRateDrawer(r)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") openRateDrawer(r);
                }}
                className="cursor-pointer rounded-lg border bg-background/60 p-2.5 transition-colors hover:bg-muted/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`size-3 ${
                          s <= Number(r.review ?? 0)
                            ? "fill-amber-400 text-amber-400"
                            : "text-muted-foreground/30"
                        }`}
                      />
                    ))}
                    {r.ratedByName && (
                      <span className="ml-1.5 text-[11px] font-medium">
                        {r.ratedByName}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {stMeta && r.status !== "published" && (
                      <Badge
                        variant="outline"
                        className={`text-[9px] ${stMeta.className}`}
                      >
                        {stMeta.label}
                      </Badge>
                    )}
                    <span className="text-[10px] text-muted-foreground">
                      {formatShortDate(r.createdAt)}
                    </span>
                  </div>
                </div>
                {(r.title || r.comment) && (
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                    {r.title ? `${r.title} — ` : ""}
                    {r.comment ?? ""}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
