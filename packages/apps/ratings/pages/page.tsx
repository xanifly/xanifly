import { CheckCircle2, Flag, Plus, Star, ThumbsUp } from "lucide-react";
import { useSync } from "xansync";
import { Auth, Drawer } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  SectionPageHeader,
  Skeleton,
} from "xanos/ui";
import { RatingModel } from "../db";
import { fetchRatingsMeta } from "../lib/ratingData";
import { formatRatingAppName, formatShortDate } from "../lib/ratingsUtils";
import { ratingsPermission } from "../permission";

export default function RatingsOverviewPage() {
  const workspace = useUserBranchWorkspace();
  const currentUserId = Auth.data()?.id ?? 0;
  const orgId = workspace?.org.id ?? 0;
  const canRate = ratingsPermission.has("rate") || ratingsPermission.has("manage");
  const canManage = ratingsPermission.has("manage");
  const canViewAll = ratingsPermission.has("view_all") || canManage;
  const scopeToMine = !canViewAll;

  const state = useSync(async () => {
    if (!orgId) {
      return {
        meta: await fetchRatingsMeta({
          orgId: 0,
          currentUserId: 0,
          scopeToMine: false,
        }),
        recent: [] as any[],
      };
    }
    const [meta, recent] = await Promise.all([
      fetchRatingsMeta({ orgId, currentUserId, scopeToMine }),
      RatingModel.find({
        where: {
          organization: orgId,
          ...(scopeToMine && currentUserId > 0 ? { ratedBy: currentUserId } : {}),
        },
        order: { id: "desc" },
        limit: { take: 8 },
      }).catch(() => []),
    ]);
    return { meta, recent: (recent ?? []) as any[] };
  }, [orgId, currentUserId, scopeToMine]);

  if (!workspace) return null;

  const isLoading = state.isLoading && !state.data;
  const meta = state.data?.meta;
  const recent = state.data?.recent ?? [];

  const openCreate = () => {
    Drawer.open(
      "ratings:rate",
      { rating: null, sourceApp: "ratings", onChanged: () => void state.reload() },
      { title: "Submit Rating", onSuccess: () => void state.reload() },
    );
  };

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Ratings Overview"
        description="Unified star scores, feedback distribution, and follow-up tracking across your apps."
        actions={
          canRate && (
            <Button size="sm" onClick={openCreate}>
              <Plus className="mr-1.5 size-4" />
              New Rating
            </Button>
          )
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="gap-1.5 py-4">
          <CardHeader className="flex flex-row items-center justify-between pb-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Average Rating
            </CardTitle>
            <Star className="size-4 fill-amber-400 text-amber-400" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-7 w-16" />
            ) : (
              <div className="text-2xl font-bold">
                {(meta?.stats.average ?? 0).toFixed(1)}
                <span className="ml-1 text-xs font-normal text-muted-foreground">
                  / 5.0
                </span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="gap-1.5 py-4">
          <CardHeader className="flex flex-row items-center justify-between pb-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Total Ratings
            </CardTitle>
            <ThumbsUp className="size-4 text-sky-500" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-7 w-16" />
            ) : (
              <div className="text-2xl font-bold">{meta?.stats.total ?? 0}</div>
            )}
          </CardContent>
        </Card>

        <Card className="gap-1.5 py-4">
          <CardHeader className="flex flex-row items-center justify-between pb-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              5-Star Share
            </CardTitle>
            <CheckCircle2 className="size-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-7 w-16" />
            ) : (
              <div className="text-2xl font-bold">
                {meta?.stats.fiveStarPct ?? 0}%
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="gap-1.5 py-4">
          <CardHeader className="flex flex-row items-center justify-between pb-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Flagged / Follow-up
            </CardTitle>
            <Flag className="size-4 text-rose-500" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-7 w-16" />
            ) : (
              <div className="text-2xl font-bold">
                {meta?.stats.flagged ?? 0}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm">Score Distribution</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2.5">
            {isLoading ? (
              [1, 2, 3, 4, 5].map((n) => (
                <Skeleton key={n} className="h-5 w-full" />
              ))
            ) : (
              (meta?.distribution ?? []).map((row) => (
                <div key={row.stars} className="flex items-center gap-2.5">
                  <span className="inline-flex w-10 items-center gap-1 text-xs font-medium">
                    {row.stars}
                    <Star className="size-3 fill-amber-400 text-amber-400" />
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-amber-400"
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                  <span className="w-14 text-right font-mono text-[11px] text-muted-foreground">
                    {row.count} ({row.pct}%)
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-sm">Recent Feedback</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {isLoading ? (
              [1, 2, 3].map((n) => (
                <Skeleton key={n} className="h-14 w-full rounded-lg" />
              ))
            ) : recent.length === 0 ? (
              <div className="rounded-lg border border-dashed py-10 text-center text-xs text-muted-foreground">
                No ratings yet. Click &quot;New Rating&quot; to record the first one.
              </div>
            ) : (
              recent.map((r: any) => (
                <div
                  key={r.id}
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    Drawer.open(
                      "ratings:rate",
                      { rating: r, onChanged: () => void state.reload() },
                      {
                        title: r.title || "Rating Details",
                        onSuccess: () => void state.reload(),
                      },
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      Drawer.open("ratings:rate", {
                        rating: r,
                        onChanged: () => void state.reload(),
                      });
                    }
                  }}
                  className="cursor-pointer rounded-lg border p-3 transition-colors hover:bg-muted/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="flex items-center gap-0.5 shrink-0">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`size-3 ${
                              s <= Number(r.rating ?? 0)
                                ? "fill-amber-400 text-amber-400"
                                : "text-muted-foreground/30"
                            }`}
                          />
                        ))}
                      </div>
                      <span className="truncate text-xs font-medium">
                        {r.title || r.entityName || "Rating"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Badge variant="outline" className="text-[10px]">
                        {formatRatingAppName(r.sourceApp)}
                      </Badge>
                      <span className="text-[10px] text-muted-foreground">
                        {formatShortDate(r.createdAt)}
                      </span>
                    </div>
                  </div>
                  {r.comment && (
                    <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                      {r.comment}
                    </p>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
