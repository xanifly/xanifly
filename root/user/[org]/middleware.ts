import { context, pathname, redirect, states } from "xanix";
import { Auth } from "@/auth/session";
import { setActiveWorkspacePermissions } from "@/lib/permissions";
import { extractOwnerId, orgBranchHref } from "@/lib/utils";
import {
  BranchModel,
  OrganizationAppModel,
  OrganizationModel,
  UserOrganizationModel,
} from "../../../xansql/main";

export const ORG_MIDDLEWARE_STATE_KEY = "_org_mw_context";

export type OrgMiddlewareState = {
  orgSlug: string;
  branchCodes: string[];
  fallbackBranchCode: string;
};

export default async function middleware() {
  const ctx = context();
  const orgSlug = ctx.params.get("org");
  if (!orgSlug) return redirect("/");
  if (orgSlug === "create-org" || orgSlug === "account") return;

  const user = Auth.data()!;

  const orgRow = await OrganizationModel.findOne({
    where: { slug: orgSlug, status: "active" },
    cache: true,
  });
  if (!orgRow) return redirect("/");

  const [membership, branches, orgApps] = await Promise.all([
    UserOrganizationModel.findOne({
      where: { user: user.id, organization: orgRow.id, status: "active" },
      select: {
        id: true,
        permissions: true,
        branch: { id: true, code: true },
      },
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

  if (!membership || !(branches as any[]).length) {
    return redirect("/");
  }

  const memberBranchId =
    typeof (membership as any).branch === "object" &&
    (membership as any).branch !== null
      ? Number((membership as any).branch.id)
      : Number((membership as any).branch ?? 0);

  const fallbackBranch =
    (branches as any[]).find((b) => Number(b.id) === memberBranchId) ??
    (branches as any[]).find((b) => Boolean(b.isMain)) ??
    (branches as any[])[0];

  if (pathname().segments.length === 1) {
    return redirect(orgBranchHref(orgRow.slug, String(fallbackBranch.code)));
  }

  const isOwner = extractOwnerId(orgRow.owner) === user.id;
  setActiveWorkspacePermissions({
    organizationId: orgRow.id,
    permissions: isOwner ? ["*"] : ((membership as any).permissions ?? []),
    isOwner,
    installedApps: (orgApps as any[]).map((a) => String(a.app)),
  });

  states().set(ORG_MIDDLEWARE_STATE_KEY, {
    orgSlug: orgRow.slug,
    branchCodes: (branches as any[]).map((b) => String(b.code).toLowerCase()),
    fallbackBranchCode: String(fallbackBranch.code),
  } satisfies OrgMiddlewareState);
}
