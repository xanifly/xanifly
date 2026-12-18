import { context } from "xanix";
import { Auth } from "@/auth/session";
import { resolveUserOrgAccess } from "@/lib/orgAccess";
import { orgBranchHref } from "@/lib/utils";

export async function GET() {
  const ctx = context();
  const orgOid = ctx.params.get("org")?.trim();
  const user = Auth.data();

  if (!user || !orgOid) {
    return ctx.redirect("/");
  }

  const access = await resolveUserOrgAccess(user.id, orgOid);
  if (!access) {
    return ctx.redirect("/");
  }

  return ctx.redirect(
    orgBranchHref(access.org.oid, String(access.fallbackBranch.bid)),
  );
}
