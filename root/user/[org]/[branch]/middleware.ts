import { context, redirect } from "xanix";
import { Auth } from "@/auth/session";
import { setActiveWorkspacePermissions } from "@/lib/permissions";
import { loadBranchWorkspace, orgBranchHref } from "@/lib/workspace";

export default async function middleware() {
  const user = Auth.data();
  if (!user) return redirect("/");

  const ctx = context();
  const orgSlug = ctx.params.get("org");
  const branchCode = ctx.params.get("branch");
  if (!orgSlug || !branchCode) return redirect("/");

  const workspace = await loadBranchWorkspace(user.id, orgSlug, branchCode, true);
  if (!workspace) {
    return redirect("/");
  }

  if (workspace.branch.code.toLowerCase() !== branchCode.toLowerCase()) {
    return redirect(orgBranchHref(workspace.org.slug, workspace.branch.code));
  }

  setActiveWorkspacePermissions({
    organizationId: workspace.org.id,
    permissions: workspace.org.permissions,
    isOwner: workspace.org.isOwner,
    installedApps: workspace.org.installedApps,
  });
}
