import { extractRelationId } from "xanos";
import {
  OrganizationModel,
  UserModel,
  UserOrganizationModel,
} from "xanos/db";

export interface OrgTeamMember {
  id: number;
  name: string;
}

function hasTasksViewPermission(perms: unknown): boolean {
  if (!Array.isArray(perms)) return false;
  return perms.some(
    (p) => p === "tasks:view" || p === "tasks:manage" || p === "tasks:*" || p === "*",
  );
}

/**
 * Loads the organization's Owner + Team Members from core `xanos/db`
 * so `@xanos/tasks` has zero dependency on optional apps like `@xanos/employees`.
 * When `requireTasksAccess` is true, only the Owner and members with
 * `tasks:view` (or `tasks:manage` / `tasks:*` / `*`) are returned.
 */
export async function fetchOrgTeamMembers(
  orgId: number,
  options?: { requireTasksAccess?: boolean },
): Promise<OrgTeamMember[]> {
  if (!orgId) return [];

  const [org, memberships] = await Promise.all([
    OrganizationModel.findById(orgId),
    UserOrganizationModel.find({
      where: { organization: orgId },
      limit: { take: 200 },
    }),
  ]);

  const userIds = new Set<number>();
  const ownerId = extractRelationId((org as any)?.owner);
  if (ownerId > 0) userIds.add(ownerId);

  for (const m of memberships ?? []) {
    const status = (m as any)?.status;
    if (status === "inactive" || status === "removed" || status === "suspended") {
      continue;
    }
    const uid = extractRelationId((m as any)?.user);
    if (uid <= 0) continue;

    if (
      options?.requireTasksAccess &&
      uid !== ownerId &&
      !hasTasksViewPermission((m as any)?.permissions)
    ) {
      continue;
    }
    userIds.add(uid);
  }

  if (userIds.size === 0) return [];

  const users = await UserModel.find({
    where: { id: { in: Array.from(userIds) } },
    select: { id: true, name: true, email: true },
  });

  return (users ?? [])
    .map((u: any) => ({
      id: Number(u.id),
      name: String(u.name || u.email || `User #${u.id}`),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function fetchAssignableTaskMembers(
  orgId: number,
): Promise<OrgTeamMember[]> {
  return fetchOrgTeamMembers(orgId, { requireTasksAccess: true });
}
