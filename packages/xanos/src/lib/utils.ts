import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const ACTIVE_CARD_RING_CLASS =
  "border-ring shadow-xs ring-[3px] ring-ring/50";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function orgBranchHref(orgOid: string, branchBid: string): string {
  return `/${encodeURIComponent(orgOid)}/${encodeURIComponent(branchBid)}`;
}

export function extractRelationId(rawValue: unknown): number {
  if (typeof rawValue === "object" && rawValue !== null && "id" in rawValue) {
    return Number((rawValue as { id: unknown }).id ?? 0);
  }
  return Number(rawValue ?? 0);
}

export function extractOwnerId(rawOwner: unknown): number {
  return extractRelationId(rawOwner);
}

export function normalizeCategoryKey(raw?: string | null): string {
  const trimmed = raw?.trim().toLowerCase();
  return trimmed || "other";
}

export function formatCategoryLabel(
  raw: string | undefined | null,
  labels: Record<string, string>,
): string {
  const key = normalizeCategoryKey(raw);
  if (labels[key]) return labels[key];
  return key
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function collectCategoryTabs<T extends { category?: string | null }>(
  items: readonly T[],
  labels: Record<string, string>,
  preferredOrder: readonly string[],
): Array<{ key: string; label: string }> {
  const present = new Set<string>();
  for (const item of items) {
    present.add(normalizeCategoryKey(item.category));
  }

  const orderedKeys: string[] = [];
  for (const key of preferredOrder) {
    if (key !== "other" && present.delete(key)) {
      orderedKeys.push(key);
    }
  }
  const extraKeys = Array.from(present)
    .filter((k) => k !== "other")
    .sort((a, b) => a.localeCompare(b));
  orderedKeys.push(...extraKeys);
  if (present.has("other")) {
    orderedKeys.push("other");
  }

  return orderedKeys.map((key) => ({
    key,
    label: formatCategoryLabel(key, labels),
  }));
}
