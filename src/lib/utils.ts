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
