import { useMemo, useState } from "react";
import {
  AlertCircleIcon,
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
import { xv } from "xanv";
import { SectionPageHeader } from "@/components/layout/SectionSidebarLayout";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "@/components/ui/toast";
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
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Auth } from "@/auth/session";
import { getRegisteredApps, sortOrgApps } from "@/lib/appRegistry";
import { assertCanInviteToBranch, sendInviteEmail } from "@/mail/actions/invite";
import { AppPermissionCards } from "@/partials/user/settings/AppPermissionCards";
import { TeamTableSkeleton } from "@/skeleton/user/settings/TeamSettingsSkeleton";
import { useUserBranchWorkspace } from "@/hooks";
import {
  OrganizationInvitationModel,
  UserModel,
  UserOrganizationModel,
} from "xanos/db";

type TeamMemberRow = {
  id: number;
  userId: number;
  name: string;
  email: string | null;
  phone: string | null;
  avatar: string | null;
  branchId: number;
  branchName: string;
  permissions: string[];
  status: "active" | "inactive" | "suspended";
  joinedAt: string | null;
};

type TeamInviteRow = {
  id: number;
  name: string | null;
  avatar: string | null;
  email: string | null;
  phone: string | null;
  branchId: number;
  branchName: string;
  permissions: string[];
  createdAt: string | null;
  expiresAt: string;
};

function formatShortDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

type TeamTableEntry =
  | { kind: "member"; key: string; member: TeamMemberRow }
  | { kind: "invite"; key: string; invite: TeamInviteRow };

type TeamStatusTab = "all" | "active" | "pending" | "suspended";

const inviteSchema = xv.object({
  contact: xv.string().min(3),
  branchId: xv.string().min(1),
});

function randomHex64(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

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

  const [inviteOpen, setInviteOpen] = useState(false);
  const [contact, setContact] = useState("");
  const [inviteBranchId, setInviteBranchId] = useState("");
  const [invitePerms, setInvitePerms] = useState<string[]>([]);

  const [editingMember, setEditingMember] = useState<TeamMemberRow | null>(
    null,
  );
  const [editBranchId, setEditBranchId] = useState("");
  const [editStatus, setEditStatus] = useState<"active" | "suspended">("active");
  const [editPerms, setEditPerms] = useState<string[]>([]);
  const [confirmTarget, setConfirmTarget] = useState<
    | { kind: "member"; member: TeamMemberRow }
    | { kind: "invite"; invite: TeamInviteRow }
    | null
  >(null);
  const [statusFilter, setStatusFilter] = useState<TeamStatusTab>("all");
  const [branchFilter, setBranchFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sheetError, setSheetError] = useState<string | null>(null);

  const orgId = workspace?.org.id ?? 0;

  const {
    data: teamData,
    setData: setTeamData,
    isLoading: teamLoading,
  } = useSync(async () => {
    if (!orgId) return { members: [] as TeamMemberRow[], invites: [] as TeamInviteRow[] };
    const [memberRows, inviteRows] = await Promise.all([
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
      OrganizationInvitationModel.find({
        where: { organization: orgId, status: "pending" },
        select: {
          id: true,
          email: true,
          phone: true,
          permissions: true,
          createdAt: true,
          expiresAt: true,
          branch: { id: true, name: true },
        },
        order: { id: "desc" },
      }),
    ]);

    const members: TeamMemberRow[] = (memberRows as any[]).map((m) => ({
      id: Number(m.id),
      userId: Number(m.user?.id ?? m.user ?? 0),
      name: String(m.user?.name || m.user?.email || `User #${m.user?.id ?? ""}`),
      email: m.user?.email ?? null,
      phone: m.user?.phone ?? null,
      avatar: typeof m.user?.avatar === "string" ? m.user.avatar : null,
      branchId: Number(m.branch?.id ?? m.branch ?? 0),
      branchName: String(m.branch?.name ?? "Main Branch"),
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
    }));

    const now = Date.now();
    const activeInviteRows = (inviteRows as any[]).filter(
      (inv) => new Date(inv.expiresAt).getTime() > now,
    );

    const inviteEmails = Array.from(
      new Set(
        activeInviteRows
          .map((inv) =>
            typeof inv.email === "string"
              ? inv.email.trim().toLowerCase()
              : "",
          )
          .filter(Boolean),
      ),
    );
    const invitePhones = Array.from(
      new Set(
        activeInviteRows
          .map((inv) =>
            typeof inv.phone === "string" ? inv.phone.trim() : "",
          )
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

    const userByEmail = new Map<string, { name: string | null; avatar: string | null }>();
    for (const u of usersByEmail as any[]) {
      if (typeof u.email === "string") {
        userByEmail.set(u.email.toLowerCase(), {
          name: typeof u.name === "string" && u.name.trim() ? u.name.trim() : null,
          avatar: typeof u.avatar === "string" ? u.avatar : null,
        });
      }
    }
    const userByPhone = new Map<string, { name: string | null; avatar: string | null }>();
    for (const u of usersByPhone as any[]) {
      if (typeof u.phone === "string") {
        userByPhone.set(u.phone, {
          name: typeof u.name === "string" && u.name.trim() ? u.name.trim() : null,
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

      return {
        id: Number(inv.id),
        name: matchedUser?.name ?? null,
        avatar: matchedUser?.avatar ?? null,
        email: cleanInvEmail,
        phone: cleanInvPhone,
        branchId: Number(inv.branch?.id ?? inv.branch ?? 0),
        branchName: String(inv.branch?.name ?? "Main Branch"),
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

    return { members, invites };
  }, [orgId]);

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
  const needle = searchQuery.trim().toLowerCase();
  const branchFilterId =
    branchFilter !== "all" ? Number(branchFilter) : null;
  const hasActiveFilter =
    Boolean(needle) || statusFilter !== "all" || branchFilter !== "all";
  const tableRows: TeamTableEntry[] = [
    ...(statusFilter === "all" ||
    statusFilter === "active" ||
    statusFilter === "suspended"
      ? members
          .filter((m) => {
            if (statusFilter === "active" && m.status !== "active") {
              return false;
            }
            if (
              statusFilter === "suspended" &&
              m.status !== "suspended" &&
              m.status !== "inactive"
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
              m.branchName.toLowerCase().includes(needle)
            );
          })
          .map((member) => ({
            kind: "member" as const,
            key: `member-${member.id}`,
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

  const openInviteDialog = () => {
    setContact("");
    setInviteBranchId(String(branch.id));
    setInvitePerms([]);
    setError(null);
    setSheetError(null);
    setInviteOpen(true);
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSheetError(null);
    try {
      const parsed = inviteSchema.parse({
        contact: contact.trim(),
        branchId: inviteBranchId,
      })!;
      const isEmail = parsed.contact.includes("@");
      const cleanEmail = isEmail ? parsed.contact.toLowerCase() : null;
      const cleanPhone = !isEmail ? parsed.contact : null;

      if (cleanEmail) {
        xv.string().email().parse(cleanEmail);
      }

      if (invitePerms.length === 0) {
        throw new Error(
          "Please select at least one permission before sending an invitation.",
        );
      }

      const targetBranchId = Number(parsed.branchId);
      const targetBranch = branches.find((b) => b.id === targetBranchId);
      const targetBranchName = targetBranch?.name ?? branch.name;

      const { existingUser } = await assertCanInviteToBranch({
        organizationId: org.id,
        branchId: targetBranchId,
        branchName: targetBranchName,
        email: cleanEmail,
        phone: cleanPhone,
      });

      const token = randomHex64();
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      const created = await OrganizationInvitationModel.create({
        data: {
          organization: org.id,
          branch: Number(parsed.branchId),
          invitedBy: user.id,
          email: cleanEmail,
          phone: cleanPhone,
          permissions: invitePerms,
          token,
          status: "pending",
          expiresAt,
        },
      });
      const createdRow = Array.isArray(created) ? created[0] : created;

      let mailResult: { ok: boolean; delivered: boolean; error?: string } | null =
        null;
      if (cleanEmail) {
        mailResult = await sendInviteEmail({
          to: cleanEmail,
          organizationName: org.name,
          branchName: targetBranch?.name ?? branch.name,
          inviterName: user.name ?? user.email ?? "Owner",
        });
      }

      if (createdRow?.id) {
        const newInvite: TeamInviteRow = {
          id: Number(createdRow.id),
          name: existingUser?.name ?? null,
          avatar: existingUser?.avatar ?? null,
          email: cleanEmail,
          phone: cleanPhone,
          branchId: targetBranchId,
          branchName: targetBranchName,
          permissions: invitePerms,
          createdAt: new Date().toISOString(),
          expiresAt: expiresAt.toISOString(),
        };
        setTeamData((prev) =>
          prev
            ? { ...prev, invites: [newInvite, ...prev.invites] }
            : { members: [], invites: [newInvite] },
        );
      }
      setInviteOpen(false);
      if (mailResult && !mailResult.ok) {
        toast.add({
          title: "Invitation saved, but email failed",
          description: mailResult.error,
          type: "warning",
        });
      } else if (mailResult && mailResult.delivered) {
        toast.add({
          title: `Invitation email sent to ${parsed.contact}.`,
          type: "success",
        });
      } else {
        toast.add({
          title: `Invitation created for ${parsed.contact}.`,
          type: "success",
        });
      }
    } catch (err) {
      setSheetError(
        err instanceof Error ? err.message : "Failed to send invitation",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    setBusy(true);
    setError(null);
    setSheetError(null);
    try {
      const nextBranchId = Number(editBranchId);
      const duplicateAssignment = members.some(
        (m) =>
          m.id !== editingMember.id &&
          m.userId === editingMember.userId &&
          m.branchId === nextBranchId,
      );
      if (duplicateAssignment) {
        throw new Error(
          "This member already has a separate access record for the selected branch.",
        );
      }

      if (editPerms.length === 0) {
        throw new Error(
          "Please select at least one permission for this member.",
        );
      }

      await UserOrganizationModel.update({
        where: { id: editingMember.id },
        data: {
          branch: nextBranchId,
          status: editStatus,
          permissions: editPerms,
        },
      });
      const nextBranchName =
        branches.find((b) => String(b.id) === editBranchId)?.name ??
        editingMember.branchName;
      const targetId = editingMember.id;
      const targetName = editingMember.name;
      setTeamData((prev) =>
        prev
          ? {
              ...prev,
              members: prev.members.map((m) =>
                m.id === targetId
                  ? {
                      ...m,
                      branchId: Number(editBranchId),
                      branchName: nextBranchName,
                      status: editStatus,
                      permissions: editPerms,
                    }
                  : m,
              ),
            }
          : prev,
      );
      setEditingMember(null);
      toast.add({
        title: `Permissions updated for ${targetName}.`,
        type: "success",
      });
    } catch (err) {
      setSheetError(
        err instanceof Error ? err.message : "Failed to update member",
      );
    } finally {
      setBusy(false);
    }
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
        if (member.userId === org.owner) return;
        await UserOrganizationModel.delete({ where: { id: member.id } });
        setTeamData((prev) =>
          prev
            ? {
                ...prev,
                members: prev.members.filter((m) => m.id !== member.id),
              }
            : prev,
        );
        toast.add({
          title: `${member.name} removed from ${member.branchName}.`,
          type: "success",
        });
      } else {
        const { invite } = confirmTarget;
        await OrganizationInvitationModel.update({
          where: { id: invite.id },
          data: { status: "revoked" },
        });
        setTeamData((prev) =>
          prev
            ? {
                ...prev,
                invites: prev.invites.filter((i) => i.id !== invite.id),
              }
            : prev,
        );
        toast.add({ title: "Invitation revoked.", type: "success" });
      }
      setConfirmTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to complete action");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <SectionPageHeader
        title={<>Team &amp; Access Control</>}
        headingAs="h2"
        description="Manage members, assign branches, and set granular app permissions."
        actions={
          <Button
            type="button"
            size="sm"
            responsiveIcon
            aria-label="Invite Member"
            title="Invite Member"
            onClick={openInviteDialog}
          >
            <UserPlus data-icon="inline-start" />
            <span className="hidden sm:inline">Invite Member</span>
          </Button>
        }
      />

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
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="suspended">Suspended</SelectItem>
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
                  {branches.find((b) => String(b.id) === branchFilter)?.name ??
                    "Branches"}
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
      </div>

      {teamLoading ? (
        <TeamTableSkeleton />
      ) : tableRows.length === 0 ? (
        <Empty className="border bg-card py-8">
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
                : `Invite teammates by email or phone to collaborate on ${org.name}.`}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table className="[&_th:first-child]:pl-4 [&_td:first-child]:pl-4 [&_th:last-child]:pr-4 [&_td:last-child]:pr-4">
            <TableHeader>
              <TableRow>
                <TableHead>Member</TableHead>
                <TableHead>Branch</TableHead>
                <TableHead>Permissions</TableHead>
                <TableHead>Joined</TableHead>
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
                                <AvatarImage src={inv.avatar} alt={inv.name} />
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
                      <TableCell>
                        <Badge variant="outline">{inv.branchName}</Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {inv.permissions.length} permissions
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        Invited {formatShortDate(inv.createdAt)}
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
                                  onClick={() => handleResendInviteEmail(inv)}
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
                                setConfirmTarget({ kind: "invite", invite: inv })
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
                const isOrgOwner = m.userId === org.owner;

                return (
                  <TableRow key={entry.key}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="size-8 shrink-0 rounded-full">
                          {m.avatar && (
                            <AvatarImage src={m.avatar} alt={m.name} />
                          )}
                          <AvatarFallback className="text-xs font-medium">
                            {getInitials(m.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-medium">
                              {m.name}
                            </span>
                            {isOrgOwner && (
                              <Badge variant="secondary">Owner</Badge>
                            )}
                          </div>
                          <div className="truncate text-xs text-muted-foreground">
                            {m.email ?? m.phone ?? "No contact"}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{m.branchName}</Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {isOrgOwner || m.permissions.includes("*")
                        ? "Full permissions (*)"
                        : `${m.permissions.length} permissions`}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatShortDate(m.joinedAt)}
                    </TableCell>
                    <TableCell>
                      {m.status === "suspended" ? (
                        <Badge variant="destructive">Suspended</Badge>
                      ) : m.status === "inactive" ? (
                        <Badge variant="secondary">Inactive</Badge>
                      ) : (
                        <Badge variant="success">Active</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {isOrgOwner ? (
                        <span className="text-xs text-muted-foreground">—</span>
                      ) : (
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
                              onClick={() => {
                                setEditingMember(m);
                                setEditBranchId(String(m.branchId));
                                setEditStatus(
                                  m.status === "suspended"
                                    ? "suspended"
                                    : "active",
                                );
                                setEditPerms(m.permissions);
                                setError(null);
                                setSheetError(null);
                              }}
                            >
                              <Pencil />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() =>
                                setConfirmTarget({ kind: "member", member: m })
                              }
                            >
                              <Trash2 />
                              Remove
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Invite Member Drawer */}
      <Sheet
        open={inviteOpen}
        onOpenChange={(open) => {
          if (!busy) setInviteOpen(open);
        }}
      >
        <SheetContent
          side="right"
          className="w-full p-0 sm:max-w-2xl"
        >
          <SheetHeader className="border-b px-4 py-3.5 pr-12 sm:px-6 sm:py-4">
            <SheetTitle>Invite Team Member</SheetTitle>
            <SheetDescription>
              Send an email or phone invitation with branch access and app
              permissions.
            </SheetDescription>
          </SheetHeader>

          <form
            onSubmit={handleSendInvite}
            className="flex min-h-0 flex-1 flex-col"
          >
            <ScrollArea className="min-h-0 flex-1">
              <div className="flex min-w-0 flex-col gap-5 p-4 sm:p-6">
                {sheetError && (
                  <Alert variant="destructive">
                    <AlertCircleIcon />
                    <AlertDescription>{sheetError}</AlertDescription>
                  </Alert>
                )}

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="invite-contact">Email or phone</Label>
                  <Input
                    id="invite-contact"
                    className="w-full"
                    placeholder="teammate@company.com"
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    required
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label>Assign branch</Label>
                  <Select
                    value={inviteBranchId}
                    onValueChange={(v) => v && setInviteBranchId(v)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {branches.find((b) => String(b.id) === inviteBranchId)
                          ?.name ?? "Select a branch"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="shadow-none">
                      {branches.map((b) => (
                        <SelectItem key={b.id} value={String(b.id)}>
                          {b.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <AppPermissionCards
                  apps={installedApps}
                  value={invitePerms}
                  onChange={(next) => {
                    setInvitePerms(next);
                    if (next.length > 0 && sheetError) {
                      setSheetError(null);
                    }
                  }}
                />
              </div>
            </ScrollArea>

            <SheetFooter className="flex-row flex-wrap justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setInviteOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busy || invitePerms.length === 0}>
                {busy && (
                  <Loader2 data-icon="inline-start" className="animate-spin" />
                )}
                Send Invitation
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      {/* Edit Member Access Drawer */}
      <Sheet
        open={Boolean(editingMember)}
        onOpenChange={(open) => {
          if (!open && !busy) setEditingMember(null);
        }}
      >
        <SheetContent
          side="right"
          className="w-full p-0 sm:max-w-2xl"
        >
          <SheetHeader className="border-b px-4 py-3.5 pr-12 sm:px-6 sm:py-4">
            <SheetTitle>Edit Member Access</SheetTitle>
            <SheetDescription>
              Update branch assignment, status, and permissions for{" "}
              {editingMember?.name}.
            </SheetDescription>
          </SheetHeader>

          <form
            onSubmit={handleSaveMember}
            className="flex min-h-0 flex-1 flex-col"
          >
            <ScrollArea className="min-h-0 flex-1">
              <div className="flex min-w-0 flex-col gap-5 p-4 sm:p-6">
                {sheetError && (
                  <Alert variant="destructive">
                    <AlertCircleIcon />
                    <AlertDescription>{sheetError}</AlertDescription>
                  </Alert>
                )}

                <div className="flex flex-col gap-1.5">
                  <Label>Branch</Label>
                  <Select
                    value={editBranchId}
                    onValueChange={(v) => v && setEditBranchId(v)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {branches.find((b) => String(b.id) === editBranchId)
                          ?.name ?? "Select a branch"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="shadow-none">
                      {branches.map((b) => (
                        <SelectItem key={b.id} value={String(b.id)}>
                          {b.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label>Status</Label>
                  <Select
                    value={editStatus}
                    onValueChange={(v) =>
                      setEditStatus(v === "suspended" ? "suspended" : "active")
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {editStatus === "suspended" ? "Suspended" : "Active"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="shadow-none">
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="suspended">Suspended</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <AppPermissionCards
                  apps={installedApps}
                  value={editPerms}
                  onChange={setEditPerms}
                />
              </div>
            </ScrollArea>

            <SheetFooter className="flex-row flex-wrap justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setEditingMember(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busy || editPerms.length === 0}>
                {busy && (
                  <Loader2 data-icon="inline-start" className="animate-spin" />
                )}
                Save Access
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      <Dialog
        open={Boolean(confirmTarget)}
        onOpenChange={(open) => {
          if (!open && !busy) setConfirmTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md shadow-none">
          <DialogHeader>
            <DialogTitle>
              {confirmTarget?.kind === "member"
                ? `Remove ${confirmTarget.member.name}?`
                : "Remove invitation?"}
            </DialogTitle>
            <DialogDescription>
              {confirmTarget?.kind === "member"
                ? `This will remove ${confirmTarget.member.name}'s access to ${confirmTarget.member.branchName} in ${org.name}.`
                : `This will revoke the pending invitation for ${confirmTarget?.invite.email ?? confirmTarget?.invite.phone} (${confirmTarget?.invite.branchName}).`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setConfirmTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={busy}
              onClick={handleConfirmRemove}
            >
              {busy && (
                <Loader2 data-icon="inline-start" className="animate-spin" />
              )}
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
