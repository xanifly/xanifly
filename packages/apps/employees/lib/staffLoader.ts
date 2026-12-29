import { extractRelationId } from "xanos";
import {
  OrganizationTeamDepartmentModel,
  OrganizationTeamDesignationModel,
  OrganizationTeamModel,
  UserOrganizationModel,
  type OrganizationTeamEmploymentType,
  type OrganizationTeamStatus,
} from "xanos/db";

export interface StaffMember {
  /** Core `organization_teams.id` (single source of truth for every staff member) */
  teamId: number;
  /** Alias equal to `teamId` for readability in child HR modules */
  employeeId: number;
  /** Auth `user_organizations.id` (null for non-login staff) */
  memberId: number | null;
  /** Auth `users.id` (null for non-login staff) */
  userId: number | null;
  hasLogin: boolean;
  branchId: number;
  branchName: string;
  departmentId: number | null;
  departmentName: string | null;
  designationId: number | null;
  designationTitle: string;
  managerId: number | null; // references organization_teams.id
  name: string;
  phone: string | null;
  email: string | null;
  avatar: string | null;
  status: OrganizationTeamStatus;
  employeeCode: string | null;
  employmentType: OrganizationTeamEmploymentType;
  baseSalary: number;
  joinedAt: string | null;
  team: any;
}

/**
 * Loads the complete staff directory directly from core `organization_teams`,
 * enriched with login user profile (`user_organizations` -> `users`)
 * and core departments & designations.
 */
export async function loadOrgStaff(
  orgId: number,
  options?: { branchId?: number | null },
): Promise<StaffMember[]> {
  if (!orgId) return [];

  const [teams, memberships, departments, designations] = await Promise.all([
    OrganizationTeamModel.find({
      where: { organization: orgId },
      order: { name: "asc" },
    }),
    UserOrganizationModel.find({
      where: { organization: orgId },
      select: {
        id: true,
        user: { id: true, name: true, email: true, phone: true, avatar: true },
        branch: { id: true, name: true },
      },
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

  const memberMap = new Map<number, any>();
  for (const m of (memberships ?? []) as any[]) {
    memberMap.set(Number(m.id), m);
  }
  const deptMap = new Map<number, string>();
  for (const d of (departments ?? []) as any[]) {
    deptMap.set(Number(d.id), String(d.name ?? ""));
  }
  const desigMap = new Map<number, string>();
  for (const d of (designations ?? []) as any[]) {
    desigMap.set(Number(d.id), String(d.title ?? ""));
  }

  const list: StaffMember[] = [];
  for (const t of (teams ?? []) as any[]) {
    const teamId = Number(t.id);
    const memberId = extractRelationId(t.member);
    const member = memberId > 0 ? memberMap.get(memberId) : null;
    const rawBranchId = extractRelationId(t.branch);
    const branchId =
      rawBranchId > 0 ? rawBranchId : Number(member?.branch?.id ?? 0);
    if (options?.branchId && branchId > 0 && branchId !== options.branchId) {
      continue;
    }

    const u = member?.user;
    const userId = u ? Number(u.id ?? 0) : 0;
    const deptId = extractRelationId(t.department);
    const desigId = extractRelationId(t.designation);

    const statusRaw = String(t.status ?? "active");
    const status: OrganizationTeamStatus =
      statusRaw === "on_leave" ||
      statusRaw === "inactive" ||
      statusRaw === "terminated"
        ? statusRaw
        : "active";

    const name = String(
      (u && (u.name || u.email)) || t.name || t.email || `Staff #${teamId}`,
    );

    list.push({
      teamId,
      employeeId: teamId,
      memberId: memberId > 0 ? memberId : null,
      userId: userId > 0 ? userId : null,
      hasLogin: memberId > 0,
      branchId: branchId > 0 ? branchId : Number(member?.branch?.id ?? 0),
      branchName: String(member?.branch?.name ?? "—"),
      departmentId: deptId > 0 ? deptId : null,
      departmentName: deptId > 0 ? (deptMap.get(deptId) ?? null) : null,
      designationId: desigId > 0 ? desigId : null,
      designationTitle:
        desigId > 0 ? (desigMap.get(desigId) ?? "Staff") : "Staff",
      managerId: t.managerId ? Number(t.managerId) : null,
      name,
      phone:
        (typeof u?.phone === "string" && u.phone) ||
        (typeof t.phone === "string" && t.phone) ||
        null,
      email:
        (typeof u?.email === "string" && u.email) ||
        (typeof t.email === "string" && t.email) ||
        null,
      avatar:
        (typeof u?.avatar === "string" && u.avatar) ||
        (typeof t.avatar === "string" && t.avatar) ||
        null,
      status,
      employeeCode:
        typeof t.employeeCode === "string" ? t.employeeCode : null,
      employmentType:
        (t.employmentType as OrganizationTeamEmploymentType) || "full_time",
      baseSalary: Number(t.baseSalary ?? 0),
      joinedAt: t.joinedAt ? String(t.joinedAt) : null,
      team: t,
    });
  }

  return list.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Builds a lookup map `organization_teams.id -> display name`.
 */
export async function buildEmployeeNameMap(
  orgId: number,
): Promise<Map<number, string>> {
  const staff = await loadOrgStaff(orgId);
  const map = new Map<number, string>();
  for (const s of staff) {
    map.set(s.teamId, s.name);
  }
  return map;
}
