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

export function extractOwnerId(rawOwner: unknown): number {
  if (typeof rawOwner === "object" && rawOwner !== null && "id" in rawOwner) {
    return Number((rawOwner as { id: unknown }).id ?? 0);
  }
  return Number(rawOwner ?? 0);
}
