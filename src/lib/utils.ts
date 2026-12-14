import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const ACTIVE_CARD_RING_CLASS =
  "border-ring shadow-xs ring-[3px] ring-ring/50";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function slugify(value: string): string {
  const base = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || `org-${Date.now().toString(36)}`;
}

export function normalizeBranchCode(code: string): string {
  const cleaned = code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "BRANCH";
}

export function branchUrlSegment(code: string): string {
  return encodeURIComponent(code.trim().toLowerCase());
}

export function orgBranchHref(orgSlug: string, branchCode: string): string {
  return `/${encodeURIComponent(orgSlug)}/${branchUrlSegment(branchCode)}`;
}

export function extractOwnerId(rawOwner: unknown): number {
  if (typeof rawOwner === "object" && rawOwner !== null && "id" in rawOwner) {
    return Number((rawOwner as { id: unknown }).id ?? 0);
  }
  return Number(rawOwner ?? 0);
}

export function resolveMediaUrl(value?: string | null): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("/")
  ) {
    return trimmed;
  }
  return `/api/uploads/${encodeURIComponent(trimmed)}`;
}
