import type { RatingCriteriaItem, RatingStatus } from "../db";

export const RATING_STATUS_META: Record<
  RatingStatus,
  { label: string; className: string }
> = {
  published: {
    label: "Published",
    className:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  flagged: {
    label: "Flagged",
    className:
      "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300",
  },
  resolved: {
    label: "Resolved",
    className:
      "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  },
};

export const RATING_SCORE_LABELS: Record<number, string> = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very Good",
  5: "Excellent",
};

export function clampStarRating(value: unknown): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return 5;
  return Math.max(1, Math.min(5, n));
}

export function formatRatingAppName(sourceApp?: string | null): string {
  const raw = String(sourceApp ?? "ratings").trim();
  if (!raw) return "Ratings";
  return raw
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function parseRatingCriteria(raw: unknown): RatingCriteriaItem[] {
  let parsed = raw;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];
  const out: RatingCriteriaItem[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const label = String((item as any).label ?? "").trim();
    if (!label) continue;
    out.push({
      label,
      score: clampStarRating((item as any).score ?? 5),
    });
  }
  return out;
}

export function computeAverageRating(
  rows: ReadonlyArray<{ rating?: number | null }>,
): number {
  if (!rows || rows.length === 0) return 0;
  let sum = 0;
  let count = 0;
  for (const r of rows) {
    const val = Number(r?.rating ?? 0);
    if (val >= 1 && val <= 5) {
      sum += val;
      count += 1;
    }
  }
  return count > 0 ? Number((sum / count).toFixed(2)) : 0;
}

export function buildRatingDistribution(
  rows: ReadonlyArray<{ rating?: number | null }>,
): Array<{ stars: number; count: number; pct: number }> {
  const counts = new Map<number, number>([
    [5, 0],
    [4, 0],
    [3, 0],
    [2, 0],
    [1, 0],
  ]);
  let total = 0;
  for (const r of rows ?? []) {
    const stars = Math.round(Number(r?.rating ?? 0));
    if (stars >= 1 && stars <= 5) {
      counts.set(stars, (counts.get(stars) ?? 0) + 1);
      total += 1;
    }
  }
  return [5, 4, 3, 2, 1].map((stars) => {
    const count = counts.get(stars) ?? 0;
    return {
      stars,
      count,
      pct: total > 0 ? Math.round((count / total) * 100) : 0,
    };
  });
}

export function formatShortDate(value: unknown): string {
  if (!value) return "—";
  const d = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
