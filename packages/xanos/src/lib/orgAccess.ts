import { getRequiredAppIdsForBusinessType } from "@/config/businessApps";
import { extractOwnerId, extractRelationId } from "@/lib/utils";
import {
  BranchModel,
  OrganizationAppModel,
  OrganizationModel,
  UserOrganizationModel,
} from "xanos/db";

export interface ResolvedOrgAccess {
  org: {
    id: number;
    oid: string;
    businessType: string;
  };
  isOwner: boolean;
  branches: Array<Record<string, any>>;
  fallbackBranch: Record<string, any>;
  membershipByBranchId: Map<number, Record<string, any>>;
  installedApps: string[];
}

export async function resolveUserOrgAccess(
  userId: number,
  orgOid: string,
): Promise<ResolvedOrgAccess | null> {
  const orgRow = await OrganizationModel.findOne({
    where: { oid: orgOid, status: "active" },
    cache: true,
  });
  if (!orgRow) return null;

  const [memberships, allBranches, orgApps] = await Promise.all([
    UserOrganizationModel.find({
      where: { user: userId, organization: orgRow.id, status: "active" },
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

  const membershipList = memberships as Array<Record<string, any>>;
  const isOwner = extractOwnerId(orgRow.owner) === userId;

  const membershipByBranchId = new Map<number, Record<string, any>>();
  for (const m of membershipList) {
    const branchId = extractRelationId(m.branch);
    if (branchId && !membershipByBranchId.has(branchId)) {
      membershipByBranchId.set(branchId, m);
    }
  }

  const branches = isOwner
    ? (allBranches as Array<Record<string, any>>)
    : (allBranches as Array<Record<string, any>>).filter((b) =>
        membershipByBranchId.has(Number(b.id)),
      );

  if (!membershipList.length || !branches.length) {
    return null;
  }

  const defaultMembership =
    membershipList.find((m) => Boolean(m.isDefault)) ?? membershipList[0];
  const memberBranchId = extractRelationId(defaultMembership?.branch);

  const fallbackBranch =
    branches.find((b) => Number(b.id) === memberBranchId) ??
    branches.find((b) => Boolean(b.isMain)) ??
    branches[0]!;

  const installedApps = Array.from(
    new Set([
      ...getRequiredAppIdsForBusinessType(orgRow.businessType),
      ...(orgApps as Array<Record<string, any>>).map((a) => String(a.app)),
    ]),
  );

  return {
    org: {
      id: orgRow.id,
      oid: orgRow.oid,
      businessType: orgRow.businessType,
    },
    isOwner,
    branches,
    fallbackBranch,
    membershipByBranchId,
    installedApps,
  };
}
