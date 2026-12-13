import { context, pathname, redirect } from "xanix";
import { Auth } from "@/auth/session";
import { loadBranchWorkspace, orgBranchHref } from "@/lib/workspace";

export default async function middleware() {
  const path = pathname();
  if (path.segments.length !== 1) return;

  const user = Auth.data();
  if (!user) return redirect("/");

  const orgSlug = context().params.get("org");
  if (!orgSlug) return redirect("/");

  const workspace = await loadBranchWorkspace(user.id, orgSlug, undefined, true);
  if (!workspace) {
    return redirect("/");
  }

  return redirect(orgBranchHref(workspace.org.slug, workspace.branch.code));
}
