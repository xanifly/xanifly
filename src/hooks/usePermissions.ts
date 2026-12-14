import { useMemo } from "react";
import { perm, type PermissionChecker } from "@/lib/permissions";
import { useAuth } from "./useAuth";
import { useOrg } from "./useOrg";

export function usePermissions(): PermissionChecker {
  const { user, isAdmin } = useAuth();
  const org = useOrg();

  return useMemo(() => {
    if (!user) {
      return perm.from([], { isAdmin: false, isOwner: false });
    }
    if (isAdmin) {
      return perm.from(user.permissions ?? [], {
        isAdmin: true,
        isOwner: false,
      });
    }
    if (org) {
      return perm.from(org.permissions, {
        isAdmin: false,
        isOwner: org.isOwner,
        installedApps: org.installedApps,
      });
    }
    return perm;
  }, [isAdmin, org, user]);
}
