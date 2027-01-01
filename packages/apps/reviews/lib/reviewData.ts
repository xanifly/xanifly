import { ReviewModel, type ReviewStatus } from "../db";
import {
  buildReviewDistribution,
  computeAverageReview,
} from "./reviewsUtils";

export type ReviewsViewMode = "all" | "flagged";
export type ReviewSortField = "id" | "review" | "status" | "createdAt";

export interface ReviewsMetaBundle {
  availableApps: string[];
  distribution: Array<{ stars: number; count: number; pct: number }>;
  stats: {
    total: number;
    average: number;
    fiveStarPct: number;
    flagged: number;
    resolved: number;
  };
}

export const EMPTY_REVIEWS_META: ReviewsMetaBundle = {
  availableApps: [],
  distribution: buildReviewDistribution([]),
  stats: {
    total: 0,
    average: 0,
    fiveStarPct: 0,
    flagged: 0,
    resolved: 0,
  },
};

export interface PaginatedReviewsResult {
  reviews: any[];
  total: number;
  page: number;
  pages: number;
}

export const EMPTY_PAGINATED_REVIEWS: PaginatedReviewsResult = {
  reviews: [],
  total: 0,
  page: 1,
  pages: 1,
};

export async function fetchReviewsMeta({
  orgId,
  currentUserId,
  scopeToMine = false,
}: {
  orgId: number;
  currentUserId: number;
  scopeToMine?: boolean;
}): Promise<ReviewsMetaBundle> {
  if (!orgId) return EMPTY_REVIEWS_META;
  if (scopeToMine && !currentUserId) return EMPTY_REVIEWS_META;

  const rows = (await ReviewModel.find({
    where: {
      organization: orgId,
      ...(scopeToMine ? { ratedBy: currentUserId } : {}),
    },
    select: { id: true, review: true, status: true, sourceApp: true },
    limit: { take: 5000 },
  }).catch(() => [])) as any[];

  const appSet = new Set<string>();
  let fiveStars = 0;
  let flagged = 0;
  let resolved = 0;

  for (const r of rows ?? []) {
    if (r.sourceApp) appSet.add(String(r.sourceApp));
    if (Number(r.review ?? 0) === 5) fiveStars += 1;
    if (r.status === "flagged") flagged += 1;
    if (r.status === "resolved") resolved += 1;
  }

  const total = rows?.length ?? 0;
  return {
    availableApps: Array.from(appSet).sort((a, b) => a.localeCompare(b)),
    distribution: buildReviewDistribution(rows ?? []),
    stats: {
      total,
      average: computeAverageReview(rows ?? []),
      fiveStarPct: total > 0 ? Math.round((fiveStars / total) * 100) : 0,
      flagged,
      resolved,
    },
  };
}

export async function fetchPaginatedReviews({
  orgId,
  mode,
  currentUserId,
  scopeToMine = false,
  page,
  pageSize,
  statusFilter,
  starFilter,
  appFilter,
  searchQuery,
  sortField = "id",
  sortDirection = "desc",
}: {
  orgId: number;
  mode: ReviewsViewMode;
  currentUserId: number;
  scopeToMine?: boolean;
  page: number;
  pageSize: number;
  statusFilter: string;
  starFilter: string;
  appFilter: string;
  searchQuery: string;
  sortField?: ReviewSortField;
  sortDirection?: "asc" | "desc";
}): Promise<PaginatedReviewsResult> {
  if (!orgId) return EMPTY_PAGINATED_REVIEWS;
  if (scopeToMine && !currentUserId) return EMPTY_PAGINATED_REVIEWS;

  const where: Record<string, any> = {
    organization: orgId,
    ...(scopeToMine ? { ratedBy: currentUserId } : {}),
  };

  if (mode === "flagged") {
    where.status = "flagged";
  } else if (statusFilter !== "all") {
    where.status = statusFilter as ReviewStatus;
  }

  if (starFilter !== "all") {
    const s = Number(starFilter);
    if (s >= 1 && s <= 5) {
      where.review = s;
    }
  }

  if (appFilter !== "all") {
    where.sourceApp = appFilter;
  }

  const q = searchQuery.trim();
  if (q) {
    where.OR = [
      { title: { contains: q } },
      { comment: { contains: q } },
      { ratedByName: { contains: q } },
    ];
  }

  const result = await ReviewModel.paginate({
    where,
    order: { [sortField]: sortDirection },
    page: Math.max(1, page),
    perpage: pageSize,
  });

  return {
    reviews: (result?.results ?? []) as any[],
    total: Number(result?.total ?? 0),
    page: Number(result?.page ?? 1),
    pages: Math.max(1, Number(result?.pages ?? 1)),
  };
}
