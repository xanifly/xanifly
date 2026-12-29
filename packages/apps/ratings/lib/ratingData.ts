import { RatingModel, type RatingStatus } from "../db";
import {
  buildRatingDistribution,
  computeAverageRating,
} from "./ratingsUtils";

export type RatingsViewMode = "all" | "flagged";
export type RatingSortField = "id" | "rating" | "status" | "createdAt";

export interface RatingsMetaBundle {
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

export const EMPTY_RATINGS_META: RatingsMetaBundle = {
  availableApps: [],
  distribution: buildRatingDistribution([]),
  stats: {
    total: 0,
    average: 0,
    fiveStarPct: 0,
    flagged: 0,
    resolved: 0,
  },
};

export interface PaginatedRatingsResult {
  ratings: any[];
  total: number;
  page: number;
  pages: number;
}

export const EMPTY_PAGINATED_RATINGS: PaginatedRatingsResult = {
  ratings: [],
  total: 0,
  page: 1,
  pages: 1,
};

export async function fetchRatingsMeta({
  orgId,
  currentUserId,
  scopeToMine = false,
}: {
  orgId: number;
  currentUserId: number;
  scopeToMine?: boolean;
}): Promise<RatingsMetaBundle> {
  if (!orgId) return EMPTY_RATINGS_META;
  if (scopeToMine && !currentUserId) return EMPTY_RATINGS_META;

  const rows = (await RatingModel.find({
    where: {
      organization: orgId,
      ...(scopeToMine ? { ratedBy: currentUserId } : {}),
    },
    select: { id: true, rating: true, status: true, sourceApp: true },
    limit: { take: 5000 },
  }).catch(() => [])) as any[];

  const appSet = new Set<string>();
  let fiveStars = 0;
  let flagged = 0;
  let resolved = 0;

  for (const r of rows ?? []) {
    if (r.sourceApp) appSet.add(String(r.sourceApp));
    if (Number(r.rating ?? 0) === 5) fiveStars += 1;
    if (r.status === "flagged") flagged += 1;
    if (r.status === "resolved") resolved += 1;
  }

  const total = rows?.length ?? 0;
  return {
    availableApps: Array.from(appSet).sort((a, b) => a.localeCompare(b)),
    distribution: buildRatingDistribution(rows ?? []),
    stats: {
      total,
      average: computeAverageRating(rows ?? []),
      fiveStarPct: total > 0 ? Math.round((fiveStars / total) * 100) : 0,
      flagged,
      resolved,
    },
  };
}

export async function fetchPaginatedRatings({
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
  mode: RatingsViewMode;
  currentUserId: number;
  scopeToMine?: boolean;
  page: number;
  pageSize: number;
  statusFilter: string;
  starFilter: string;
  appFilter: string;
  searchQuery: string;
  sortField?: RatingSortField;
  sortDirection?: "asc" | "desc";
}): Promise<PaginatedRatingsResult> {
  if (!orgId) return EMPTY_PAGINATED_RATINGS;
  if (scopeToMine && !currentUserId) return EMPTY_PAGINATED_RATINGS;

  const where: Record<string, any> = {
    organization: orgId,
    ...(scopeToMine ? { ratedBy: currentUserId } : {}),
  };

  if (mode === "flagged") {
    where.status = "flagged";
  } else if (statusFilter !== "all") {
    where.status = statusFilter as RatingStatus;
  }

  if (starFilter !== "all") {
    const s = Number(starFilter);
    if (s >= 1 && s <= 5) {
      where.rating = s;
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
      { entityName: { contains: q } },
      { ratedByName: { contains: q } },
    ];
  }

  const result = await RatingModel.paginate({
    where,
    order: { [sortField]: sortDirection },
    page: Math.max(1, page),
    perpage: pageSize,
  });

  return {
    ratings: (result?.results ?? []) as any[],
    total: Number(result?.total ?? 0),
    page: Number(result?.page ?? 1),
    pages: Math.max(1, Number(result?.pages ?? 1)),
  };
}
