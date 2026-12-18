import { useMemo } from "react";
import { permission, type PermissionChecker } from "@/lib/permissions";
import { useAuth } from "./useAuth";
import { useWorkspace } from "./useWorkspace";

export function usePermissions(): PermissionChecker {
  const { user, isAdmin } = useAuth();
  const { org } = useWorkspace();

  return useMemo(() => {
    if (!user) {
      return permission.from([], { isAdmin: false, isOwner: false });
    }
    if (isAdmin) {
      return permission.from(user.permissions ?? [], {
        isAdmin: true,
        isOwner: false,
      });
    }
    if (org) {
      return permission.from(org.permissions, {
        isAdmin: false,
        isOwner: org.isOwner,
        installedApps: org.installedApps,
      });
    }
    return permission;
  }, [isAdmin, org, user]);
}
