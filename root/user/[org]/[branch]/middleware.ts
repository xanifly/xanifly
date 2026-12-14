import { context, redirect, states } from "xanix";
import { orgBranchHref } from "@/lib/utils";
import type { OrgMiddlewareState } from "../middleware";

export default function middleware() {
  const ctx = context();
  const orgSlug = ctx.params.get("org");
  if (orgSlug === "create-org" || orgSlug === "account") return;

  const orgMw = states().get("_org_mw_context") as
    | OrgMiddlewareState
    | undefined;
  const branchCode = ctx.params.get("branch");

  if (!orgMw || !branchCode) {
    return redirect("/");
  }

  if (!orgMw.branchCodes.includes(branchCode.trim().toLowerCase())) {
    return redirect(orgBranchHref(orgMw.orgSlug, orgMw.fallbackBranchCode));
  }
}
