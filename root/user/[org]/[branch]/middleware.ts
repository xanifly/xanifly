import { context, redirect, states } from "xanix";
import { orgBranchHref } from "@/lib/utils";
import type { OrgMiddlewareState } from "../middleware";

export default function middleware() {
  const ctx = context();
  const orgOid = ctx.params.get("org");
  if (orgOid === "create-org" || orgOid === "account" || orgOid === "api") {
    return;
  }

  const orgMw = states().get("_org_mw_context") as
    | OrgMiddlewareState
    | undefined;
  const branchBid = ctx.params.get("branch");

  if (!orgMw || !branchBid) {
    return redirect("/");
  }

  if (!orgMw.branchBids.includes(branchBid.trim())) {
    return redirect(orgBranchHref(orgMw.orgOid, orgMw.fallbackBranchBid));
  }
}
