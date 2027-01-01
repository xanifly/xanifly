import { extractRelationId } from "xanos";
import {
  OrganizationModel,
  OrganizationTeamDepartmentModel,
  OrganizationTeamDesignationModel,
  OrganizationTeamModel,
  UserOrganizationModel,
} from "xanos/db";

export type OrgTeamMember = {
  /** Canonical `organization_teams.id` */
  id: number;
  /** Linked `users.id` when the staff member has a login account, otherwise null */
  userId: number | null;
  hasLogin: boolean;
  name: string;
  avatar?: string | null;
  departmentName?: string | null;
  designationTitle?: string | null;
};

function hasTaskAccess(
  permissionsRaw: unknown,
  userId: number,
  ownerId: number,
): boolean {
  if (ownerId > 0 && userId === ownerId) return true;
  let perms: unknown = permissionsRaw;
  if (typeof perms === "string") {
    try {
      perms = JSON.parse(perms);
    } catch {
      perms = [];
    }
  }
  if (!Array.isArray(perms)) return false;
  return (
    perms.includes("*") ||
    perms.includes("tasks:view") ||
    perms.includes("tasks:manage")
  );
}

/**
 * Resolves the `organization_teams.id` corresponding to a logged-in `userId`
 * inside `orgId`. Returns `0` when the user has no linked team record.
 */
export async function resolveUserTeamMemberId(
  orgId: number,
  userId: number,
): Promise<number> {
  if (!orgId || !userId) return 0;

  const [uo] = (await UserOrganizationModel.find({
    where: { organization: orgId, user: userId },
    select: { id: true },
    limit: { take: 1 },
  }).catch(() => [])) as any[];
  const uoId = Number(uo?.id ?? 0);
  if (!uoId) return 0;

  const [team] = (await OrganizationTeamModel.find({
    where: { organization: orgId, member: uoId },
    select: { id: true },
    limit: { take: 1 },
  }).catch(() => [])) as any[];
  return Number(team?.id ?? 0);
}

/**
 * Fetches all active/on-leave staff members from `organization_teams`
 * (including both login-enabled members and non-login employees).
 * When `options.requireTasksAccess` is true, login-enabled members who are
 * neither the org owner nor granted Tasks access are omitted, while non-login
 * organization staff remain assignable.
 */
export async function fetchOrgTeamMembers(
  orgId: number,
  options?: { requireTasksAccess?: boolean },
): Promise<OrgTeamMember[]> {
  if (!orgId) return [];

  const [org, teams, memberships, departments, designations] =
    await Promise.all([
      OrganizationModel.findById(orgId).catch(() => null),
      OrganizationTeamModel.find({
        where: { organization: orgId },
        order: { name: "asc" },
        limit: { take: 300 },
      }).catch(() => []),
      UserOrganizationModel.find({
        where: { organization: orgId },
        select: {
          id: true,
          user: { id: true, name: true, email: true, avatar: true },
          status: true,
          permissions: true,
        },
        limit: { take: 300 },
      }).catch(() => []),
      OrganizationTeamDepartmentModel.find({
        where: { organization: orgId },
        select: { id: true, name: true },
        limit: { take: 200 },
      }).catch(() => []),
      OrganizationTeamDesignationModel.find({
        where: { organization: orgId },
        select: { id: true, title: true },
        limit: { take: 200 },
      }).catch(() => []),
    ]);

  const ownerId = extractRelationId((org as any)?.owner);

  const deptMap = new Map<number, string>();
  for (const d of (departments ?? []) as any[]) {
    deptMap.set(Number(d.id), String(d.name ?? ""));
  }

  const desigMap = new Map<number, string>();
  for (const d of (designations ?? []) as any[]) {
    desigMap.set(Number(d.id), String(d.title ?? ""));
  }

  const membershipMap = new Map<number, any>();
  for (const m of (memberships ?? []) as any[]) {
    membershipMap.set(Number(m.id), m);
  }

  const out: OrgTeamMember[] = [];
  for (const t of (teams ?? []) as any[]) {
    const teamId = Number(t.id ?? 0);
    if (!teamId) continue;

    const teamStatus = String(t.status ?? "active");
    if (teamStatus === "inactive" || teamStatus === "terminated") continue;

    const memberRelId = extractRelationId(t.member);
    const uo = memberRelId > 0 ? membershipMap.get(memberRelId) : null;
    const uoStatus = String(uo?.status ?? "");
    if (
      uo &&
      (uoStatus === "removed" ||
        uoStatus === "suspended" ||
        uoStatus === "inactive")
    ) {
      continue;
    }

    const u = uo?.user ?? null;
    const userId = u ? Number(u.id ?? 0) : 0;
    const hasLogin = memberRelId > 0 && userId > 0;

    if (
      options?.requireTasksAccess &&
      hasLogin &&
      !hasTaskAccess(uo?.permissions, userId, ownerId)
    ) {
      continue;
    }

    const deptId = extractRelationId(t.department);
    const desigId = extractRelationId(t.designation);

    const name = String(
      (u && (u.name || u.email)) ||
        t.name ||
        t.email ||
        `Staff #${teamId}`,
    );

    const avatar =
      (typeof u?.avatar === "string" && u.avatar) ||
      (typeof t.avatar === "string" && t.avatar) ||
      null;

    out.push({
      id: teamId,
      userId: userId > 0 ? userId : null,
      hasLogin,
      name,
      avatar,
      departmentName: deptId > 0 ? (deptMap.get(deptId) ?? null) : null,
      designationTitle: desigId > 0 ? (desigMap.get(desigId) ?? null) : null,
    });
  }

  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Fetches assignable organization staff members for Tasks (all active
 * `organization_teams` staff, filtering login-enabled accounts by Tasks access).
 */
export async function fetchAssignableTaskMembers(
  orgId: number,
): Promise<OrgTeamMember[]> {
  return fetchOrgTeamMembers(orgId, { requireTasksAccess: false });
}
