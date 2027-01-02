import { useMemo, useState } from "react";
import {
  AlertCircleIcon,
  Eye,
  Loader2,
  Mail,
  MoreHorizontal,
  Pencil,
  Search,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { useSync } from "xansync";
import { SectionPageHeader } from "@/components/layout/SectionSidebarLayout";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { Auth } from "@/auth/session";
import { useUserBranchWorkspace } from "@/hooks";
import { getRegisteredApps, sortOrgApps } from "@/lib/appRegistry";
import { extractRelationId } from "@/lib/utils";
import { sendInviteEmail } from "@/mail/actions/invite";
import { TeamDepartmentsTab } from "@/partials/user/settings/TeamDepartmentsTab";
import { TeamDesignationsTab } from "@/partials/user/settings/TeamDesignationsTab";
import {
  TeamMemberFormSheet,
  type TeamDepartmentOption,
  type TeamDesignationOption,
  type UnifiedTeamMemberRow,
} from "@/partials/user/settings/TeamMemberFormSheet";
import { TeamMemberPreviewSheet } from "@/partials/user/settings/TeamMemberPreviewSheet";
import { TeamTableSkeleton } from "@/skeleton/user/settings/TeamSettingsSkeleton";
import {
  OrganizationInvitationModel,
  OrganizationTeamDepartmentModel,
  OrganizationTeamDesignationModel,
  OrganizationTeamModel,
  UserModel,
  UserOrganizationModel,
} from "xanos/db";

type TeamInviteRow = {
  id: number;
  teamId: number | null;
  name: string | null;
  avatar: string | null;
  email: string | null;
  phone: string | null;
  branchId: number;
  branchName: string;
  departmentName: string | null;
  designationTitle: string | null;
  permissions: string[];
  createdAt: string | null;
  expiresAt: string;
};

type TeamTableEntry =
  | { kind: "member"; key: string; member: UnifiedTeamMemberRow }
  | { kind: "invite"; key: string; invite: TeamInviteRow };

type TeamStatusTab = "all" | "active" | "no_login" | "pending" | "suspended";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

export default function OrganizationTeamSettingsPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const registeredApps = useMemo(() => getRegisteredApps("organization"), []);
  const installedApps = useMemo(() => {
    const installedSet = new Set(workspace?.org.installedApps ?? []);
    return sortOrgApps(
      registeredApps.filter((app) => installedSet.has(app.id)),
      workspace?.org.businessType,
    );
  }, [
    registeredApps,
    workspace?.org.installedApps,
    workspace?.org.businessType,
  ]);

  const [activeTab, setActiveTab] = useState<
    "members" | "departments" | "designations"
  >("members");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [previewMember, setPreviewMember] =
    useState<UnifiedTeamMemberRow | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [sheetMode, setSheetMode] = useState<"create" | "edit">("create");
  const [editingMember, setEditingMember] =
    useState<UnifiedTeamMemberRow | null>(null);

  const [confirmTarget, setConfirmTarget] = useState<
    | { kind: "member"; member: UnifiedTeamMemberRow }
    | { kind: "invite"; invite: TeamInviteRow }
    | null
  >(null);
  const [statusFilter, setStatusFilter] = useState<TeamStatusTab>("all");
  const [branchFilter, setBranchFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const orgId = workspace?.org.id ?? 0;
  const ownerId = workspace?.org.owner ?? 0;

  const {
    data: teamData,
    isLoading: teamLoading,
    reload: reloadTeam,
  } = useSync(async () => {
    if (!orgId) {
      return {
        members: [] as UnifiedTeamMemberRow[],
        invites: [] as TeamInviteRow[],
        departments: [] as TeamDepartmentOption[],
        designations: [] as TeamDesignationOption[],
      };
    }

    const [
      memberRows,
      teamRows,
      inviteRows,
      departmentRows,
      designationRows,
    ] = await Promise.all([
      UserOrganizationModel.find({
        where: { organization: orgId },
        select: {
          id: true,
          permissions: true,
          status: true,
          joinedAt: true,
          user: { id: true, name: true, email: true, phone: true, avatar: true },
          branch: { id: true, name: true },
        },
        order: { id: "asc" },
      }),
      OrganizationTeamModel.find({
        where: { organization: orgId },
        order: { id: "asc" },
      }),
      OrganizationInvitationModel.find({
        where: { organization: orgId, status: "pending" },
        select: {
          id: true,
          team: true,
          department: true,
          designation: true,
          email: true,
          phone: true,
          permissions: true,
          createdAt: true,
          expiresAt: true,
          branch: { id: true, name: true },
        },
        order: { id: "desc" },
      }),
      OrganizationTeamDepartmentModel.find({
        where: { organization: orgId },
        order: { name: "asc" },
      }),
      OrganizationTeamDesignationModel.find({
        where: { organization: orgId },
        order: { title: "asc" },
      }),
    ]);

    const departments: TeamDepartmentOption[] = (departmentRows ?? [])
      .filter((d: any) => d.status !== "inactive")
      .map((d: any) => ({
        id: Number(d.id),
        name: String(d.name ?? ""),
      }));
    const designations: TeamDesignationOption[] = (designationRows ?? [])
      .filter((d: any) => d.status !== "inactive")
      .map((d: any) => {
        const depId = extractRelationId(d.department);
        return {
          id: Number(d.id),
          title: String(d.title ?? ""),
          departmentId: depId > 0 ? depId : null,
        };
      });

    const deptMap = new Map<number, string>();
    for (const d of departmentRows ?? []) {
      deptMap.set(Number(d.id), String(d.name ?? ""));
    }
    const desigMap = new Map<number, string>();
    for (const d of designationRows ?? []) {
      desigMap.set(Number(d.id), String(d.title ?? ""));
    }

    const branchMap = new Map<number, string>();
    for (const b of workspace?.branches ?? []) {
      branchMap.set(b.id, b.name);
    }

    // Index organization_teams by linked memberId
    const teamByMemberId = new Map<number, any>();
    const nonLoginTeams: any[] = [];
    for (const t of (teamRows ?? []) as any[]) {
      const linkedMemberId = extractRelationId(t.member);
      if (linkedMemberId > 0) {
        teamByMemberId.set(linkedMemberId, t);
      } else {
        nonLoginTeams.push(t);
      }
    }

    // Build unified login members list
    const loginMembers: UnifiedTeamMemberRow[] = (memberRows as any[]).map(
      (m) => {
        const mId = Number(m.id);
        const uId = Number(m.user?.id ?? m.user ?? 0);
        const team = teamByMemberId.get(mId);
        const depId = team ? extractRelationId(team.department) : 0;
        const desId = team ? extractRelationId(team.designation) : 0;
        const bId = Number(m.branch?.id ?? m.branch ?? 0);

        return {
          key: `member-${mId}`,
          teamId: team ? Number(team.id) : null,
          team: team ?? null,
          memberId: mId,
          userId: uId,
          name: String(m.user?.name || m.user?.email || `User #${uId || ""}`),
          email: m.user?.email ?? null,
          phone: m.user?.phone ?? null,
          avatar: typeof m.user?.avatar === "string" ? m.user.avatar : null,
          branchId: bId,
          branchName: String(
            m.branch?.name ?? branchMap.get(bId) ?? "Main Branch",
          ),
          departmentId: depId > 0 ? depId : null,
          departmentName: depId > 0 ? (deptMap.get(depId) ?? null) : null,
          designationId: desId > 0 ? desId : null,
          designationTitle: desId > 0 ? (desigMap.get(desId) ?? null) : null,
          permissions: Array.isArray(m.permissions) ? m.permissions : [],
          status:
            m.status === "suspended"
              ? "suspended"
              : m.status === "inactive"
                ? "inactive"
                : "active",
          joinedAt:
            m.joinedAt instanceof Date
              ? m.joinedAt.toISOString()
              : m.joinedAt
                ? String(m.joinedAt)
                : null,
          hasLogin: true,
          isOwner: uId === ownerId,
        };
      },
    );

    // Build non-login staff rows from organization_teams
    const staffMembers: UnifiedTeamMemberRow[] = nonLoginTeams.map((t) => {
      const tId = Number(t.id);
      const depId = extractRelationId(t.department);
      const desId = extractRelationId(t.designation);
      const bId = extractRelationId(t.branch);
      const st =
        t.status === "on_leave" ||
        t.status === "inactive" ||
        t.status === "terminated"
          ? t.status
          : "active";

      return {
        key: `team-${tId}`,
        teamId: tId,
        team: t,
        memberId: null,
        userId: null,
        name: String(t.name ?? "Staff Member"),
        email: typeof t.email === "string" ? t.email : null,
        phone: typeof t.phone === "string" ? t.phone : null,
        avatar: typeof t.avatar === "string" ? t.avatar : null,
        branchId: bId,
        branchName: bId > 0 ? (branchMap.get(bId) ?? "—") : "—",
        departmentId: depId > 0 ? depId : null,
        departmentName: depId > 0 ? (deptMap.get(depId) ?? null) : null,
        designationId: desId > 0 ? desId : null,
        designationTitle: desId > 0 ? (desigMap.get(desId) ?? null) : null,
        permissions: [],
        status: st,
        joinedAt:
          t.createdAt instanceof Date
            ? t.createdAt.toISOString()
            : t.createdAt
              ? String(t.createdAt)
              : null,
        hasLogin: false,
        isOwner: false,
      };
    });

    const now = Date.now();
    const activeInviteRows = (inviteRows as any[]).filter(
      (inv) => new Date(inv.expiresAt).getTime() > now,
    );

    const inviteEmails = Array.from(
      new Set(
        activeInviteRows
          .map((inv) =>
            typeof inv.email === "string" ? inv.email.trim().toLowerCase() : "",
          )
          .filter(Boolean),
      ),
    );
    const invitePhones = Array.from(
      new Set(
        activeInviteRows
          .map((inv) => (typeof inv.phone === "string" ? inv.phone.trim() : ""))
          .filter(Boolean),
      ),
    );

    const [usersByEmail, usersByPhone] = await Promise.all([
      inviteEmails.length > 0
        ? UserModel.find({
            where: { email: { in: inviteEmails } },
            select: { id: true, name: true, email: true, avatar: true },
          })
        : Promise.resolve([]),
      invitePhones.length > 0
        ? UserModel.find({
            where: { phone: { in: invitePhones } },
            select: { id: true, name: true, phone: true, avatar: true },
          })
        : Promise.resolve([]),
    ]);

    const userByEmail = new Map<
      string,
      { name: string | null; avatar: string | null }
    >();
    for (const u of usersByEmail as any[]) {
      if (typeof u.email === "string") {
        userByEmail.set(u.email.toLowerCase(), {
          name:
            typeof u.name === "string" && u.name.trim() ? u.name.trim() : null,
          avatar: typeof u.avatar === "string" ? u.avatar : null,
        });
      }
    }
    const userByPhone = new Map<
      string,
      { name: string | null; avatar: string | null }
    >();
    for (const u of usersByPhone as any[]) {
      if (typeof u.phone === "string") {
        userByPhone.set(u.phone, {
          name:
            typeof u.name === "string" && u.name.trim() ? u.name.trim() : null,
          avatar: typeof u.avatar === "string" ? u.avatar : null,
        });
      }
    }

    const invites: TeamInviteRow[] = activeInviteRows.map((inv) => {
      const cleanInvEmail =
        typeof inv.email === "string" ? inv.email.trim().toLowerCase() : null;
      const cleanInvPhone =
        typeof inv.phone === "string" ? inv.phone.trim() : null;
      const matchedUser =
        (cleanInvEmail ? userByEmail.get(cleanInvEmail) : undefined) ??
        (cleanInvPhone ? userByPhone.get(cleanInvPhone) : undefined);
      const depId = extractRelationId(inv.department);
      const desId = extractRelationId(inv.designation);
      const tId = extractRelationId(inv.team);

      return {
        id: Number(inv.id),
        teamId: tId > 0 ? tId : null,
        name: matchedUser?.name ?? null,
        avatar: matchedUser?.avatar ?? null,
        email: cleanInvEmail,
        phone: cleanInvPhone,
        branchId: Number(inv.branch?.id ?? inv.branch ?? 0),
        branchName: String(inv.branch?.name ?? "Main Branch"),
        departmentName: depId > 0 ? (deptMap.get(depId) ?? null) : null,
        designationTitle: desId > 0 ? (desigMap.get(desId) ?? null) : null,
        permissions: Array.isArray(inv.permissions) ? inv.permissions : [],
        createdAt:
          inv.createdAt instanceof Date
            ? inv.createdAt.toISOString()
            : inv.createdAt
              ? String(inv.createdAt)
              : null,
        expiresAt:
          inv.expiresAt instanceof Date
            ? inv.expiresAt.toISOString()
            : String(inv.expiresAt),
      };
    });

    // If a non-login staff row already has a pending upgrade invite, mark/hide duplicate display gently
    const members = [...loginMembers, ...staffMembers];
    return { members, invites, departments, designations };
  }, [orgId, ownerId]);

  if (!workspace) return null;
  const { org, branch, branches } = workspace;

  if (!org.isOwner) {
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertDescription>
          Only the organization owner can manage team members and invitations.
        </AlertDescription>
      </Alert>
    );
  }

  const members = teamData?.members ?? [];
  const invites = teamData?.invites ?? [];
  const departments = teamData?.departments ?? [];
  const designations = teamData?.designations ?? [];
  const pendingTeamIds = new Set(
    invites.map((i) => i.teamId).filter((id): id is number => Boolean(id)),
  );

  const needle = searchQuery.trim().toLowerCase();
  const branchFilterId = branchFilter !== "all" ? Number(branchFilter) : null;
  const hasActiveFilter =
    Boolean(needle) || statusFilter !== "all" || branchFilter !== "all";

  const tableRows: TeamTableEntry[] = [
    ...(statusFilter !== "pending"
      ? members
          .filter((m) => {
            if (statusFilter === "active" && m.status !== "active") {
              return false;
            }
            if (statusFilter === "no_login" && m.hasLogin) {
              return false;
            }
            if (
              statusFilter === "suspended" &&
              m.status !== "suspended" &&
              m.status !== "inactive" &&
              m.status !== "terminated"
            ) {
              return false;
            }
            if (branchFilterId !== null && m.branchId !== branchFilterId) {
              return false;
            }
            if (!needle) return true;
            return (
              m.name.toLowerCase().includes(needle) ||
              (m.email ?? "").toLowerCase().includes(needle) ||
              (m.phone ?? "").toLowerCase().includes(needle) ||
              (m.departmentName ?? "").toLowerCase().includes(needle) ||
              (m.designationTitle ?? "").toLowerCase().includes(needle) ||
              m.branchName.toLowerCase().includes(needle)
            );
          })
          .map((member) => ({
            kind: "member" as const,
            key: member.key,
            member,
          }))
      : []),
    ...(statusFilter === "all" || statusFilter === "pending"
      ? invites
          .filter((inv) => {
            if (branchFilterId !== null && inv.branchId !== branchFilterId) {
              return false;
            }
            if (!needle) return true;
            return (
              (inv.name ?? "").toLowerCase().includes(needle) ||
              (inv.email ?? "").toLowerCase().includes(needle) ||
              (inv.phone ?? "").toLowerCase().includes(needle) ||
              (inv.departmentName ?? "").toLowerCase().includes(needle) ||
              (inv.designationTitle ?? "").toLowerCase().includes(needle) ||
              inv.branchName.toLowerCase().includes(needle)
            );
          })
          .map((invite) => ({
            kind: "invite" as const,
            key: `invite-${invite.id}`,
            invite,
          }))
      : []),
  ];

  const openAddMember = () => {
    setSheetMode("create");
    setEditingMember(null);
    setError(null);
    setSheetOpen(true);
  };

  const openEditMember = (m: UnifiedTeamMemberRow) => {
    setSheetMode("edit");
    setEditingMember(m);
    setError(null);
    setSheetOpen(true);
  };

  const openPreviewMember = (m: UnifiedTeamMemberRow) => {
    setPreviewMember(m);
    setPreviewOpen(true);
  };

  const handleResendInviteEmail = async (inv: TeamInviteRow) => {
    if (!inv.email) return;
    const mailResult = await sendInviteEmail({
      to: inv.email,
      organizationName: org.name,
      branchName: inv.branchName,
      inviterName: user.name ?? user.email ?? "Owner",
    });
    if (!mailResult.ok) {
      toast.add({
        title: "Failed to resend invitation email",
        description: mailResult.error,
        type: "error",
      });
      return;
    }
    toast.add({
      title: mailResult.delivered
        ? `Invitation email resent to ${inv.email}.`
        : `Email skipped in dev mode for ${inv.email}.`,
      type: mailResult.delivered ? "success" : "info",
    });
  };

  const handleConfirmRemove = async () => {
    if (!confirmTarget) return;
    setBusy(true);
    setError(null);
    try {
      if (confirmTarget.kind === "member") {
        const { member } = confirmTarget;
        if (member.isOwner) return;
        if (member.hasLogin && member.memberId) {
          await UserOrganizationModel.delete({ where: { id: member.memberId } });
          toast.add({
            title: `${member.name}'s login access removed from ${member.branchName}.`,
            type: "success",
          });
        } else if (member.teamId) {
          await OrganizationTeamModel.delete({ where: { id: member.teamId } });
          toast.add({
            title: `${member.name} removed from team.`,
            type: "success",
          });
        }
      } else {
        const { invite } = confirmTarget;
        await OrganizationInvitationModel.update({
          where: { id: invite.id },
          data: { status: "revoked" },
        });
        toast.add({ title: "Invitation revoked.", type: "success" });
      }
      setConfirmTarget(null);
      await reloadTeam();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to complete action",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleMarkTerminated = async () => {
    if (!confirmTarget || confirmTarget.kind !== "member") return;
    const { member } = confirmTarget;
    if (!member.teamId) return;
    setBusy(true);
    setError(null);
    try {
      await OrganizationTeamModel.update({
        where: { id: member.teamId },
        data: { status: "terminated" },
      });
      toast.add({
        title: `${member.name} marked as terminated. History preserved.`,
        type: "success",
      });
      setConfirmTarget(null);
      await reloadTeam();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update status",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <SectionPageHeader
        title={<>Team &amp; Access Control</>}
        headingAs="h2"
        description="Manage members, departments, designations, branches, and app permissions."
      />

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as typeof activeTab)}
      >
        <TabsList variant="line">
          <TabsTrigger value="members">All Members</TabsTrigger>
          <TabsTrigger value="departments">Departments</TabsTrigger>
          <TabsTrigger value="designations">Designations</TabsTrigger>
        </TabsList>
      </Tabs>

      {activeTab === "departments" ? (
        <TeamDepartmentsTab orgId={orgId} onChanged={() => void reloadTeam()} />
      ) : activeTab === "designations" ? (
        <TeamDesignationsTab orgId={orgId} onChanged={() => void reloadTeam()} />
      ) : (
        <div className="flex flex-col gap-4">
          {error && (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Filter members"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-8 rounded-lg bg-card pl-8 text-sm"
              />
            </div>

            <Select
              value={statusFilter}
              onValueChange={(v) => v && setStatusFilter(v as TeamStatusTab)}
            >
              <SelectTrigger
                size="sm"
                className="rounded-lg bg-card text-muted-foreground data-[state=open]:text-foreground"
              >
                <SelectValue>
                  {statusFilter === "all" ? (
                    "Status"
                  ) : statusFilter === "no_login" ? (
                    <span className="text-foreground">No Login</span>
                  ) : (
                    <span className="text-foreground capitalize">
                      {statusFilter}
                    </span>
                  )}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="shadow-none">
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="no_login">No Login</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="suspended">Suspended / Inactive</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={branchFilter}
              onValueChange={(v) => v && setBranchFilter(v)}
            >
              <SelectTrigger
                size="sm"
                className="rounded-lg bg-card text-muted-foreground data-[state=open]:text-foreground"
              >
                <SelectValue>
                  {branchFilter === "all" ? (
                    "Branches"
                  ) : (
                    <span className="text-foreground">
                      {branches.find((b) => String(b.id) === branchFilter)
                        ?.name ?? "Branches"}
                    </span>
                  )}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="shadow-none">
                <SelectItem value="all">All branches</SelectItem>
                {branches.map((b) => (
                  <SelectItem key={b.id} value={String(b.id)}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {hasActiveFilter && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 px-2 text-xs text-muted-foreground"
                onClick={() => {
                  setSearchQuery("");
                  setStatusFilter("all");
                  setBranchFilter("all");
                }}
              >
                Reset
              </Button>
            )}

            <Button
              type="button"
              size="sm"
              className="ml-auto"
              onClick={openAddMember}
            >
              <UserPlus data-icon="inline-start" />
              Add Member
            </Button>
          </div>

          {teamLoading ? (
            <TeamTableSkeleton />
          ) : tableRows.length === 0 ? (
            <Empty className="rounded-xl border bg-card py-10">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  {hasActiveFilter ? <Search /> : <Users />}
                </EmptyMedia>
                <EmptyTitle>
                  {hasActiveFilter ? "No matching members" : "No team members yet"}
                </EmptyTitle>
                <EmptyDescription>
                  {hasActiveFilter
                    ? "No team members or invitations matched your active filters."
                    : `Add staff members or send login invitations for ${org.name}.`}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="overflow-hidden rounded-xl border bg-card">
              <Table className="[&_th:first-child]:pl-4 [&_td:first-child]:pl-4 [&_th:last-child]:pr-4 [&_td:last-child]:pr-4">
                <TableHeader>
                  <TableRow>
                    <TableHead>Member</TableHead>
                    <TableHead>Role &amp; Dept</TableHead>
                    <TableHead>Branch</TableHead>
                    <TableHead>Access</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tableRows.map((entry) => {
                    if (entry.kind === "invite") {
                      const inv = entry.invite;
                      return (
                        <TableRow key={entry.key}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              {inv.name ? (
                                <Avatar className="size-8 shrink-0 rounded-full">
                                  {inv.avatar && (
                                    <AvatarImage
                                      src={inv.avatar}
                                      alt={inv.name}
                                    />
                                  )}
                                  <AvatarFallback className="text-xs font-medium">
                                    {getInitials(inv.name)}
                                  </AvatarFallback>
                                </Avatar>
                              ) : (
                                <div className="flex size-8 shrink-0 items-center justify-center rounded-full border bg-muted">
                                  <Mail className="size-3.5 text-muted-foreground" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <div
                                  className={
                                    inv.name
                                      ? "truncate font-medium"
                                      : "truncate font-medium text-muted-foreground"
                                  }
                                >
                                  {inv.name ?? "Invited user"}
                                </div>
                                <div className="truncate text-xs text-muted-foreground">
                                  {inv.email ?? inv.phone ?? "No contact"}
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {inv.designationTitle || inv.departmentName ? (
                              <div>
                                <div className="text-foreground">
                                  {inv.designationTitle || "—"}
                                </div>
                                {inv.departmentName && (
                                  <div className="text-[11px] text-muted-foreground">
                                    {inv.departmentName}
                                  </div>
                                )}
                              </div>
                            ) : (
                              "—"
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{inv.branchName}</Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {inv.permissions.length} permissions
                          </TableCell>
                          <TableCell>
                            <Badge variant="warning">Pending</Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger
                                render={
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`Actions for ${inv.email ?? inv.phone ?? "invitation"}`}
                                  />
                                }
                              >
                                <MoreHorizontal className="size-4" />
                              </DropdownMenuTrigger>
                              <DropdownMenuContent
                                align="end"
                                className="w-40 shadow-none"
                              >
                                {inv.email && (
                                  <>
                                    <DropdownMenuItem
                                      onClick={() =>
                                        void handleResendInviteEmail(inv)
                                      }
                                    >
                                      <Mail />
                                      Resend email
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                  </>
                                )}
                                <DropdownMenuItem
                                  variant="destructive"
                                  onClick={() =>
                                    setConfirmTarget({
                                      kind: "invite",
                                      invite: inv,
                                    })
                                  }
                                >
                                  <Trash2 />
                                  Remove
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      );
                    }

                    const m = entry.member;
                    const hasPendingUpgrade = Boolean(
                      !m.hasLogin && m.teamId && pendingTeamIds.has(m.teamId),
                    );

                    return (
                      <TableRow key={entry.key}>
                        <TableCell>
                          <button
                            type="button"
                            onClick={() => openPreviewMember(m)}
                            className="group flex cursor-pointer items-center gap-3 text-left"
                          >
                            <Avatar className="size-8 shrink-0 rounded-full">
                              {m.avatar && (
                                <AvatarImage src={m.avatar} alt={m.name} />
                              )}
                              <AvatarFallback className="text-xs font-medium">
                                {getInitials(m.name)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <div className="truncate font-medium group-hover:underline">
                                {m.name}
                              </div>
                              <div className="truncate text-xs text-muted-foreground">
                                {m.email ?? m.phone ?? "No contact"}
                              </div>
                            </div>
                          </button>
                        </TableCell>
                        <TableCell className="text-xs">
                          {m.isOwner ? (
                            <div>
                              <div className="flex items-center gap-1.5">
                                <Badge variant="secondary">Owner</Badge>
                                {m.designationTitle && (
                                  <span className="font-medium">
                                    {m.designationTitle}
                                  </span>
                                )}
                              </div>
                              {m.departmentName && (
                                <div className="mt-0.5 text-[11px] text-muted-foreground">
                                  {m.departmentName}
                                </div>
                              )}
                            </div>
                          ) : m.designationTitle || m.departmentName ? (
                            <div>
                              <div className="font-medium">
                                {m.designationTitle || "—"}
                              </div>
                              {m.departmentName && (
                                <div className="text-[11px] text-muted-foreground">
                                  {m.departmentName}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{m.branchName}</Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {!m.hasLogin
                            ? hasPendingUpgrade
                              ? "Invite pending"
                              : "No login"
                            : m.isOwner || m.permissions.includes("*")
                              ? "Full permissions (*)"
                              : `${m.permissions.length} permissions`}
                        </TableCell>
                        <TableCell>
                          {m.status === "suspended" ? (
                            <Badge variant="destructive">Suspended</Badge>
                          ) : m.status === "terminated" ? (
                            <Badge variant="destructive">Terminated</Badge>
                          ) : m.status === "on_leave" ? (
                            <Badge variant="warning">On Leave</Badge>
                          ) : m.status === "inactive" ? (
                            <Badge variant="secondary">Inactive</Badge>
                          ) : (
                            <Badge variant="success">Active</Badge>
                          )}
                        </TableCell>
                        <TableCell
                          className="text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Actions for ${m.name}`}
                                />
                              }
                            >
                              <MoreHorizontal className="size-4" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                              align="end"
                              className="w-40 shadow-none"
                            >
                              <DropdownMenuItem
                                onClick={() => openPreviewMember(m)}
                              >
                                <Eye />
                                View
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => openEditMember(m)}
                              >
                                <Pencil />
                                Edit
                              </DropdownMenuItem>
                              {!m.isOwner && (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    variant="destructive"
                                    onClick={() =>
                                      setConfirmTarget({
                                        kind: "member",
                                        member: m,
                                      })
                                    }
                                  >
                                    <Trash2 />
                                    Remove
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      )}

      <TeamMemberFormSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        mode={sheetMode}
        member={editingMember}
        existingMembers={members}
        org={{ id: org.id, name: org.name }}
        defaultBranchId={branch.id}
        branches={branches}
        departments={departments}
        designations={designations}
        installedApps={installedApps}
        inviterName={user.name ?? user.email ?? "Owner"}
        inviterId={user.id}
        onSuccess={() => void reloadTeam()}
      />

      <TeamMemberPreviewSheet
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        member={previewMember}
        onEdit={(member) => openEditMember(member)}
      />

      <Dialog
        open={Boolean(confirmTarget)}
        onOpenChange={(open) => {
          if (!open && !busy) setConfirmTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-lg shadow-none">
          <DialogHeader>
            <DialogTitle>
              {confirmTarget?.kind === "member"
                ? confirmTarget.member.hasLogin
                  ? `Remove login access for ${confirmTarget.member.name}?`
                  : `Remove ${confirmTarget.member.name}?`
                : "Remove invitation?"}
            </DialogTitle>
            <DialogDescription>
              {confirmTarget?.kind === "member"
                ? confirmTarget.member.hasLogin
                  ? `This will remove ${confirmTarget.member.name}'s login access to ${confirmTarget.member.branchName} in ${org.name}. Their team record and HR history will remain safely preserved.`
                  : `Mark ${confirmTarget.member.name} as Terminated to keep all payroll, attendance, leave, and document history safe. Deleting permanently will erase all linked records.`
                : `This will revoke the pending invitation for ${confirmTarget?.invite.email ?? confirmTarget?.invite.phone} (${confirmTarget?.invite.branchName}).`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setConfirmTarget(null)}
            >
              Cancel
            </Button>
            {confirmTarget?.kind === "member" &&
              !confirmTarget.member.hasLogin &&
              confirmTarget.member.status !== "terminated" &&
              confirmTarget.member.teamId && (
                <Button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleMarkTerminated()}
                >
                  {busy && (
                    <Loader2 data-icon="inline-start" className="animate-spin" />
                  )}
                  Mark Terminated
                </Button>
              )}
            <Button
              type="button"
              variant="destructive"
              disabled={busy}
              onClick={() => void handleConfirmRemove()}
            >
              {busy && (
                <Loader2 data-icon="inline-start" className="animate-spin" />
              )}
              {confirmTarget?.kind === "member" &&
              !confirmTarget.member.hasLogin
                ? "Delete Permanently"
                : "Remove"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
