import { context, pathname, redirect, states } from "xanix";
import { Auth } from "@/auth/session";
import { getRequiredAppIdsForBusinessType } from "@/config/businessApps";
import { setActiveWorkspacePermissions } from "@/lib/permissions";
import { extractOwnerId, extractRelationId, orgBranchHref } from "@/lib/utils";
import {
  BranchModel,
  OrganizationAppModel,
  OrganizationModel,
  UserOrganizationModel,
} from "../../../xansql/main";

export const ORG_MIDDLEWARE_STATE_KEY = "_org_mw_context";

export type OrgMiddlewareState = {
  orgOid: string;
  branchBids: string[];
  fallbackBranchBid: string;
};

export default async function middleware() {
  const ctx = context();
  const orgOid = ctx.params.get("org");
  if (!orgOid) return redirect("/");
  if (orgOid === "create-org" || orgOid === "account" || orgOid === "api") {
    return;
  }

  const user = Auth.data()!;

  const orgRow = await OrganizationModel.findOne({
    where: { oid: orgOid, status: "active" },
    cache: true,
  });
  if (!orgRow) return redirect("/");

  const [memberships, allBranches, orgApps] = await Promise.all([
    UserOrganizationModel.find({
      where: { user: user.id, organization: orgRow.id, status: "active" },
      select: {
        id: true,
        permissions: true,
        isDefault: true,
        branch: { id: true, bid: true },
      },
      order: { isDefault: "desc", id: "asc" },
      cache: true,
    }),
    BranchModel.find({
      where: { organization: orgRow.id, status: "active" },
      order: { isMain: "desc", id: "asc" },
      cache: true,
    }),
    OrganizationAppModel.find({
      where: { organization: orgRow.id },
      cache: true,
    }),
  ]);

  const membershipList = memberships as any[];
  const isOwner = extractOwnerId(orgRow.owner) === user.id;

  const membershipByBranchId = new Map<number, any>();
  for (const m of membershipList) {
    const branchId = extractRelationId(m.branch);
    if (branchId && !membershipByBranchId.has(branchId)) {
      membershipByBranchId.set(branchId, m);
    }
  }

  const branches = isOwner
    ? (allBranches as any[])
    : (allBranches as any[]).filter((b) =>
        membershipByBranchId.has(Number(b.id)),
      );

  if (!membershipList.length || !branches.length) {
    return redirect("/");
  }

  const defaultMembership =
    membershipList.find((m) => Boolean(m.isDefault)) ?? membershipList[0];
  const memberBranchId = extractRelationId(defaultMembership?.branch);

  const fallbackBranch =
    branches.find((b) => Number(b.id) === memberBranchId) ??
    branches.find((b) => Boolean(b.isMain)) ??
    branches[0];

  const segments = pathname().segments;
  if (segments.length === 1) {
    return redirect(orgBranchHref(orgRow.oid, String(fallbackBranch.bid)));
  }

  const requestedBranchBid = (segments[1] ?? "").trim();
  const activeBranch =
    branches.find((b) => String(b.bid) === requestedBranchBid) ?? fallbackBranch;
  const activeMembership = membershipByBranchId.get(Number(activeBranch.id));

  setActiveWorkspacePermissions({
    organizationId: orgRow.id,
    permissions: isOwner
      ? ["*"]
      : Array.isArray(activeMembership?.permissions)
        ? activeMembership.permissions
        : [],
    isOwner,
    installedApps: Array.from(
      new Set([
        ...getRequiredAppIdsForBusinessType(orgRow.businessType),
        ...(orgApps as any[]).map((a) => String(a.app)),
      ]),
    ),
  });

  states().set(ORG_MIDDLEWARE_STATE_KEY, {
    orgOid: orgRow.oid,
    branchBids: branches.map((b) => String(b.bid)),
    fallbackBranchBid: String(fallbackBranch.bid),
  } satisfies OrgMiddlewareState);
}
