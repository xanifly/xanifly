import { extractRelationId } from "xanos";
import {
  OrganizationModel,
  OrganizationTeamDepartmentModel,
  OrganizationTeamDesignationModel,
  OrganizationTeamModel,
  UserModel,
  UserOrganizationModel,
} from "xanos/db";

export interface OrgTeamMember {
  id: number;
  name: string;
  departmentName?: string | null;
  designationTitle?: string | null;
}

function hasTasksViewPermission(perms: unknown): boolean {
  if (!Array.isArray(perms)) return false;
  return perms.some(
    (p) => p === "tasks:view" || p === "tasks:manage" || p === "tasks:*" || p === "*",
  );
}

/**
 * Loads the organization's Owner + Team Members from core `xanos/db`
 * enriched with `organization_teams` department & designation when available.
 * Zero dependency on optional apps like `@xanos/employees`.
 */
export async function fetchOrgTeamMembers(
  orgId: number,
  options?: { requireTasksAccess?: boolean },
): Promise<OrgTeamMember[]> {
  if (!orgId) return [];

  const [org, memberships, teams, depts, desigs] = await Promise.all([
    OrganizationModel.findById(orgId),
    UserOrganizationModel.find({
      where: { organization: orgId },
      limit: { take: 200 },
    }),
    OrganizationTeamModel.find({
      where: { organization: orgId },
      select: { member: true, department: true, designation: true },
      limit: { take: 200 },
    }),
    OrganizationTeamDepartmentModel.find({
      where: { organization: orgId },
      select: { id: true, name: true },
    }),
    OrganizationTeamDesignationModel.find({
      where: { organization: orgId },
      select: { id: true, title: true },
    }),
  ]);

  const deptMap = new Map<number, string>();
  for (const d of (depts ?? []) as any[]) {
    deptMap.set(Number(d.id), String(d.name ?? ""));
  }
  const desigMap = new Map<number, string>();
  for (const d of (desigs ?? []) as any[]) {
    desigMap.set(Number(d.id), String(d.title ?? ""));
  }

  const teamByMemberId = new Map<
    number,
    { departmentName: string | null; designationTitle: string | null }
  >();
  for (const t of (teams ?? []) as any[]) {
    const mId = extractRelationId(t.member);
    if (mId <= 0) continue;
    const depId = extractRelationId(t.department);
    const desId = extractRelationId(t.designation);
    teamByMemberId.set(mId, {
      departmentName: depId > 0 ? (deptMap.get(depId) ?? null) : null,
      designationTitle: desId > 0 ? (desigMap.get(desId) ?? null) : null,
    });
  }

  const userIds = new Set<number>();
  const memberIdByUserId = new Map<number, number>();
  const ownerId = extractRelationId((org as any)?.owner);
  if (ownerId > 0) userIds.add(ownerId);

  for (const m of (memberships ?? []) as any[]) {
    const status = m?.status;
    if (status === "inactive" || status === "removed" || status === "suspended") {
      continue;
    }
    const uid = extractRelationId(m?.user);
    if (uid <= 0) continue;

    if (
      options?.requireTasksAccess &&
      uid !== ownerId &&
      !hasTasksViewPermission(m?.permissions)
    ) {
      continue;
    }
    userIds.add(uid);
    if (!memberIdByUserId.has(uid)) {
      memberIdByUserId.set(uid, Number(m.id));
    }
  }

  if (userIds.size === 0) return [];

  const users = await UserModel.find({
    where: { id: { in: Array.from(userIds) } },
    select: { id: true, name: true, email: true },
  });

  return (users ?? [])
    .map((u: any) => {
      const uid = Number(u.id);
      const memberId = memberIdByUserId.get(uid) ?? 0;
      const role = memberId > 0 ? teamByMemberId.get(memberId) : undefined;
      return {
        id: uid,
        name: String(u.name || u.email || `User #${u.id}`),
        departmentName: role?.departmentName ?? null,
        designationTitle: role?.designationTitle ?? null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function fetchAssignableTaskMembers(
  orgId: number,
): Promise<OrgTeamMember[]> {
  return fetchOrgTeamMembers(orgId, { requireTasksAccess: true });
}
