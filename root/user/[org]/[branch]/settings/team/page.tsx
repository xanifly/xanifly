import { useMemo, useState } from "react";
import {
  AlertCircleIcon,
  CheckCircle2,
  Loader2,
  Mail,
  Search,
  Shield,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { useSync } from "xansync";
import { xv } from "xanv";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Auth } from "@/auth/session";
import { getRegisteredApps } from "@/lib/appRegistry";
import { TeamTableSkeleton } from "@/skeleton/user/settings/TeamSettingsSkeleton";
import { useUserBranchWorkspace } from "@/hooks";
import {
  OrganizationInvitationModel,
  UserOrganizationModel,
} from "../../../../../../xansql/main";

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
  email: string | null;
  phone: string | null;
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
  const [searchQuery, setSearchQuery] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const orgId = workspace?.org.id ?? 0;

  const { data: teamData, isLoading: teamLoading, reload: reloadTeam } = useSync(async () => {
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

    const invites: TeamInviteRow[] = (inviteRows as any[]).map((inv) => ({
      id: Number(inv.id),
      email: inv.email ?? null,
      phone: inv.phone ?? null,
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
    }));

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
  const tableRows: TeamTableEntry[] = [
    ...members
      .filter((m) => {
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
      })),
    ...invites
      .filter((inv) => {
        if (!needle) return true;
        return (
          (inv.email ?? "").toLowerCase().includes(needle) ||
          (inv.phone ?? "").toLowerCase().includes(needle) ||
          inv.branchName.toLowerCase().includes(needle)
        );
      })
      .map((invite) => ({
        kind: "invite" as const,
        key: `invite-${invite.id}`,
        invite,
      })),
  ];

  const openInviteDialog = () => {
    setContact("");
    setInviteBranchId(String(branch.id));
    setInvitePerms(
      registeredApps
        .filter((a) => org.installedApps.includes(a.id))
        .map((a) => `${a.id}:view`),
    );
    setError(null);
    setInviteOpen(true);
  };

  const togglePerm = (list: string[], setList: (v: string[]) => void, key: string) => {
    setList(list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSavedMsg(null);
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

      const targetBranch = branches.find((b) => String(b.id) === parsed.branchId);
      const token = randomHex64();
      await OrganizationInvitationModel.create({
        data: {
          organization: org.id,
          branch: Number(parsed.branchId),
          invitedBy: user.id,
          email: cleanEmail,
          phone: cleanPhone,
          permissions: invitePerms,
          token,
          status: "pending",
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      });

      if (cleanEmail) {
        fetch("/api/mail/invite", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            to: cleanEmail,
            organizationName: org.name,
            branchName: targetBranch?.name ?? branch.name,
            inviterName: user.name ?? user.email ?? "Owner",
            acceptUrl:
              typeof window !== "undefined" ? window.location.origin : "https://xanifly.com",
          }),
        }).catch(() => {});
      }

      setInviteOpen(false);
      await reloadTeam();
      setSavedMsg(`Invitation sent to ${parsed.contact}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send invitation");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    setBusy(true);
    setError(null);
    setSavedMsg(null);
    try {
      await UserOrganizationModel.update({
        where: { id: editingMember.id },
        data: {
          branch: Number(editBranchId),
          status: editStatus,
          permissions: editPerms,
        },
      });
      setEditingMember(null);
      await reloadTeam();
      setSavedMsg(`Permissions updated for ${editingMember.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update member");
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveMember = async (member: TeamMemberRow) => {
    if (member.userId === org.owner) return;
    setError(null);
    setSavedMsg(null);
    await UserOrganizationModel.delete({ where: { id: member.id } });
    await reloadTeam();
    setSavedMsg(`${member.name} was removed from ${org.name}.`);
  };

  const handleRevokeInvite = async (inviteId: number) => {
    setError(null);
    setSavedMsg(null);
    await OrganizationInvitationModel.update({
      where: { id: inviteId },
      data: { status: "revoked" },
    });
    await reloadTeam();
    setSavedMsg("Invitation revoked.");
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-lg font-semibold tracking-tight">
            Team &amp; Access Control
          </h2>
          <p className="text-sm text-muted-foreground">
            Manage members, assign branches, and set granular app permissions.
          </p>
        </div>

        <Button type="button" size="sm" onClick={openInviteDialog}>
          <UserPlus data-icon="inline-start" />
          Invite Member
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {savedMsg && (
        <Alert>
          <CheckCircle2 />
          <AlertDescription>{savedMsg}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search members or invites..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-card pl-8"
          />
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>{members.length} members</span>
          {invites.length > 0 && (
            <>
              <span>·</span>
              <span>{invites.length} pending</span>
            </>
          )}
        </div>
      </div>

      {teamLoading ? (
        <TeamTableSkeleton />
      ) : tableRows.length === 0 ? (
        <Empty className="border bg-card py-8">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              {needle ? <Search /> : <Users />}
            </EmptyMedia>
            <EmptyTitle>
              {needle ? "No matching members" : "No team members yet"}
            </EmptyTitle>
            <EmptyDescription>
              {needle
                ? `No team members or invitations matched "${searchQuery.trim()}".`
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
                          <div className="flex size-8 shrink-0 items-center justify-center rounded-full border bg-muted">
                            <Mail className="size-3.5 text-muted-foreground" />
                          </div>
                          <div className="min-w-0">
                            <div className="truncate font-medium">
                              {inv.email ?? inv.phone}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              Expires{" "}
                              {new Date(inv.expiresAt).toLocaleDateString()}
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
                        <Badge variant="outline">Pending</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRevokeInvite(inv.id)}
                        >
                          Revoke
                        </Button>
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
                        <Badge variant="outline">Inactive</Badge>
                      ) : (
                        <Badge variant="secondary">Active</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {isOrgOwner ? (
                        <span className="text-xs text-muted-foreground">—</span>
                      ) : (
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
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
                            }}
                          >
                            <Shield data-icon="inline-start" />
                            Permissions
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Remove ${m.name}`}
                            onClick={() => handleRemoveMember(m)}
                          >
                            <Trash2 className="text-destructive" />
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Invite Dialog */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="sm:max-w-lg shadow-none">
          <DialogHeader>
            <DialogTitle>Invite Team Member</DialogTitle>
            <DialogDescription>
              Send an email or phone invitation with branch access and app
              permissions.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSendInvite} className="flex flex-col gap-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="invite-contact">Email or phone</Label>
                <Input
                  id="invite-contact"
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
                    <SelectValue />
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
            </div>

            <div className="flex flex-col gap-2">
              <Label>Module permissions</Label>
              <ScrollArea className="max-h-48 rounded-md border p-3">
                <div className="flex flex-col gap-3">
                  {registeredApps.map((app) => (
                    <div key={app.id} className="flex flex-col gap-1.5">
                      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {app.name}
                      </span>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {app.permissions.map((p) => (
                          <label
                            key={p.key}
                            className="flex cursor-pointer items-center gap-2 text-sm"
                          >
                            <Checkbox
                              checked={invitePerms.includes(p.key)}
                              onCheckedChange={() =>
                                togglePerm(invitePerms, setInvitePerms, p.key)
                              }
                            />
                            <span>{p.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setInviteOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy && (
                  <Loader2 data-icon="inline-start" className="animate-spin" />
                )}
                Send Invitation
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Member Permissions Dialog */}
      <Dialog
        open={Boolean(editingMember)}
        onOpenChange={(open) => !open && setEditingMember(null)}
      >
        <DialogContent className="sm:max-w-lg shadow-none">
          <DialogHeader>
            <DialogTitle>Edit Member Access</DialogTitle>
            <DialogDescription>
              Update branch assignment, status, and permissions for{" "}
              {editingMember?.name}.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveMember} className="flex flex-col gap-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>Branch</Label>
                <Select
                  value={editBranchId}
                  onValueChange={(v) => v && setEditBranchId(v)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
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
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="shadow-none">
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="suspended">Suspended</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Label>Module permissions</Label>
              <ScrollArea className="max-h-48 rounded-md border p-3">
                <div className="flex flex-col gap-3">
                  {registeredApps.map((app) => (
                    <div key={app.id} className="flex flex-col gap-1.5">
                      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {app.name}
                      </span>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {app.permissions.map((p) => (
                          <label
                            key={p.key}
                            className="flex cursor-pointer items-center gap-2 text-sm"
                          >
                            <Checkbox
                              checked={editPerms.includes(p.key)}
                              onCheckedChange={() =>
                                togglePerm(editPerms, setEditPerms, p.key)
                              }
                            />
                            <span>{p.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingMember(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy && (
                  <Loader2 data-icon="inline-start" className="animate-spin" />
                )}
                Save Access
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
