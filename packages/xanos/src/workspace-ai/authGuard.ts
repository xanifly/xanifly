import { OrganizationModel, UserOrganizationModel } from "xanos/db";

/**
 * Verifies that `userId` is either the owner of `orgId` or an active member
 * in `user_organizations`. Returns false if orgId is invalid or access is denied.
 */
export async function canUserAccessOrg(
  userId: number,
  orgId: number,
): Promise<boolean> {
  if (!userId || !orgId || userId <= 0 || orgId <= 0) return false;
  try {
    const owned = await OrganizationModel.count({
      id: orgId,
      owner: userId,
    });
    if (Number(owned ?? 0) > 0) return true;

    const member = await UserOrganizationModel.count({
      organization: orgId,
      user: userId,
      status: "active",
    });
    return Number(member ?? 0) > 0;
  } catch {
    return false;
  }
}

/**
 * Verifies that `userId` is the owner of `orgId`.
 */
export async function isUserOrgOwner(
  userId: number,
  orgId: number,
): Promise<boolean> {
  if (!userId || !orgId || userId <= 0 || orgId <= 0) return false;
  try {
    const owned = await OrganizationModel.count({
      id: orgId,
      owner: userId,
    });
    return Number(owned ?? 0) > 0;
  } catch {
    return false;
  }
}
