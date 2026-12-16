import { getRegisteredApps } from "@/lib/appRegistry";
import { createPermissionChecker } from "@/lib/permissions";
import { orgBranchHref } from "@/lib/utils";

type ResolveSwitchHrefOptions = {
  targetOrgOid: string;
  targetBranchBid: string;
  currentSegments: string[];
  isOwner: boolean;
  permissions?: readonly string[];
  installedApps?: readonly string[];
  preserveAppSubpath?: boolean;
};

/**
 * Resolves the destination URL when switching organizations or branches while
 * preserving safe settings or app sub-routes whenever the target permits them.
 */
export function resolveWorkspaceSwitchHref({
  targetOrgOid,
  targetBranchBid,
  currentSegments,
  isOwner,
  permissions = [],
  installedApps = [],
  preserveAppSubpath = false,
}: ResolveSwitchHrefOptions): string {
  const baseHref = orgBranchHref(targetOrgOid, targetBranchBid);
  const subSegments = currentSegments.slice(2);
  if (subSegments.length === 0) {
    return baseHref;
  }

  const head = subSegments[0] ?? "";
  const encodedSubPath = subSegments.map((s) => encodeURIComponent(s)).join("/");

  if (head === "settings") {
    const section = subSegments[1];
    if (!section) {
      return `${baseHref}/settings`;
    }
    return isOwner ? `${baseHref}/${encodedSubPath}` : `${baseHref}/settings`;
  }

  const registeredOrgApps = getRegisteredApps("organization");
  if (registeredOrgApps.some((app) => app.id === head)) {
    const installedSet = new Set(installedApps);
    const checker = createPermissionChecker([...permissions], {
      isOwner,
      installedApps: [...installedApps],
    });
    if (installedSet.has(head) && checker.canApp(head)) {
      return preserveAppSubpath
        ? `${baseHref}/${encodedSubPath}`
        : `${baseHref}/${encodeURIComponent(head)}`;
    }
    return baseHref;
  }

  return baseHref;
}
