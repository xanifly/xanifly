import { context, pathname, redirect } from "xanix";
import { Auth } from "@/auth/session";
import { resolveUserOrgAccess } from "@/lib/orgAccess";
import { setActiveWorkspacePermissions } from "@/lib/permissions";
import { orgBranchHref } from "@/lib/utils";

export default async function middleware() {
  const ctx = context();
  const segments = pathname().segments;
  const firstSegment = segments[0]?.trim();
  if (
    firstSegment === "create-org" ||
    firstSegment === "account" ||
    firstSegment === "api"
  ) {
    return;
  }

  const orgOid = (ctx.params.get("org") ?? segments[0])?.trim();
  const branchBid = (ctx.params.get("branch") ?? segments[1])?.trim();
  const user = Auth.data();
  if (!user || !orgOid || !branchBid) {
    return redirect("/");
  }

  const access = await resolveUserOrgAccess(user.id, orgOid);
  if (!access) {
    return redirect("/");
  }

  const activeBranch = access.branches.find((b) => String(b.bid) === branchBid);
  if (!activeBranch) {
    return redirect(
      orgBranchHref(access.org.oid, String(access.fallbackBranch.bid)),
    );
  }

  const activeMembership = access.membershipByBranchId.get(
    Number(activeBranch.id),
  );

  setActiveWorkspacePermissions({
    organizationId: access.org.id,
    permissions: access.isOwner
      ? ["*"]
      : Array.isArray(activeMembership?.permissions)
        ? activeMembership.permissions
        : [],
    isOwner: access.isOwner,
    installedApps: access.installedApps,
  });
}
