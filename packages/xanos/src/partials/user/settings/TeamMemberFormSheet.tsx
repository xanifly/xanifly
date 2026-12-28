import { useEffect, useRef, useState } from "react";
import { AlertCircleIcon, Camera, Loader2, Trash2 } from "lucide-react";
import { xv } from "xanv";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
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
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import type { RegisteredAppEntry } from "@/lib/appRegistry";
import { assertCanInviteToBranch, sendInviteEmail } from "@/mail/actions/invite";
import { AppPermissionCards } from "@/partials/user/settings/AppPermissionCards";
import {
  OrganizationInvitationModel,
  OrganizationTeamModel,
  UserOrganizationModel,
  type OrganizationTeamStatus,
} from "xanos/db";

export type TeamDepartmentOption = {
  id: number;
  name: string;
};

export type TeamDesignationOption = {
  id: number;
  title: string;
  departmentId: number | null;
};

export type UnifiedTeamMemberRow = {
  key: string;
  /** `organization_teams.id` if a team row exists, else null */
  teamId: number | null;
  /** `user_organizations.id` if this person has login access, else null */
  memberId: number | null;
  /** `users.id` if linked to a login account, else null */
  userId: number | null;
  name: string;
  email: string | null;
  phone: string | null;
  avatar: string | null;
  branchId: number;
  branchName: string;
  departmentId: number | null;
  departmentName: string | null;
  designationId: number | null;
  designationTitle: string | null;
  permissions: string[];
  /** Auth status for login members or team status for non-login staff */
  status: "active" | "on_leave" | "inactive" | "suspended" | "terminated";
  joinedAt: string | null;
  hasLogin: boolean;
  isOwner: boolean;
};

const STAFF_STATUS_LABELS: Record<OrganizationTeamStatus, string> = {
  active: "Active",
  on_leave: "On Leave",
  inactive: "Inactive",
  terminated: "Terminated",
};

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

export function TeamMemberFormSheet({
  open,
  onOpenChange,
  mode,
  member,
  existingMembers,
  org,
  defaultBranchId,
  branches,
  departments,
  designations,
  installedApps,
  inviterName,
  inviterId,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  member?: UnifiedTeamMemberRow | null;
  existingMembers: UnifiedTeamMemberRow[];
  org: { id: number; name: string };
  defaultBranchId: number;
  branches: Array<{ id: number; name: string }>;
  departments: TeamDepartmentOption[];
  designations: TeamDesignationOption[];
  installedApps: RegisteredAppEntry[];
  inviterName: string;
  inviterId: number;
  onSuccess: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isEditingLoginMember = mode === "edit" && Boolean(member?.hasLogin);
  const isEditingOwner = isEditingLoginMember && Boolean(member?.isOwner);

  const [allowLogin, setAllowLogin] = useState(true);
  const [contact, setContact] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState("");

  const [branchId, setBranchId] = useState(String(defaultBranchId));
  const [departmentId, setDepartmentId] = useState("");
  const [designationId, setDesignationId] = useState("");
  const [loginStatus, setLoginStatus] = useState<"active" | "suspended">("active");
  const [staffStatus, setStaffStatus] =
    useState<OrganizationTeamStatus>("active");
  const [permissions, setPermissions] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setAvatarFile(null);
    setRemoveAvatar(false);

    if (mode === "edit" && member) {
      setAllowLogin(member.hasLogin);
      setName(member.name);
      setPhone(member.phone ?? "");
      setEmail(member.email ?? "");
      setContact(member.email ?? member.phone ?? "");
      setAvatarPreview(member.avatar ?? "");
      setBranchId(String(member.branchId || defaultBranchId));
      setDepartmentId(member.departmentId ? String(member.departmentId) : "");
      setDesignationId(member.designationId ? String(member.designationId) : "");
      setLoginStatus(member.status === "suspended" ? "suspended" : "active");
      setStaffStatus(
        member.status === "on_leave" ||
          member.status === "inactive" ||
          member.status === "terminated"
          ? member.status
          : "active",
      );
      setPermissions(member.permissions);
    } else {
      setAllowLogin(true);
      setContact("");
      setName("");
      setPhone("");
      setEmail("");
      setAvatarPreview("");
      setBranchId(String(defaultBranchId));
      setDepartmentId("");
      setDesignationId("");
      setLoginStatus("active");
      setStaffStatus("active");
      setPermissions([]);
    }
  }, [open, mode, member, defaultBranchId]);

  const selectedDeptIdNum = departmentId ? Number(departmentId) : 0;
  const filteredDesignations = selectedDeptIdNum
    ? designations.filter(
        (d) => !d.departmentId || d.departmentId === selectedDeptIdNum,
      )
    : designations;

  const deptLabel = (id: string) =>
    id
      ? (departments.find((d) => String(d.id) === id)?.name ??
        "Select department")
      : "Select department";

  const desigLabel = (id: string) =>
    id
      ? (designations.find((d) => String(d.id) === id)?.title ??
        "Select designation")
      : "Select designation";

  const handleDepartmentChange = (v: string | null) => {
    const next = v ? String(v) : "";
    setDepartmentId(next);
    const nextId = next ? Number(next) : 0;
    if (nextId && designationId) {
      const stillValid = designations.some(
        (d) =>
          String(d.id) === designationId &&
          (!d.departmentId || d.departmentId === nextId),
      );
      if (!stillValid) setDesignationId("");
    }
  };

  const handleDesignationChange = (v: string | null) => {
    const next = v ? String(v) : "";
    setDesignationId(next);
    if (next) {
      const des = designations.find((d) => String(d.id) === next);
      if (des?.departmentId) {
        setDepartmentId(String(des.departmentId));
      }
    }
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.add({ title: "Photo must be under 2 MB.", type: "error" });
      return;
    }
    setAvatarFile(file);
    setRemoveAvatar(false);
    setAvatarPreview((prev) => {
      if (prev.startsWith("blob:")) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
  };

  const handleRemoveAvatar = () => {
    setAvatarFile(null);
    setRemoveAvatar(true);
    setAvatarPreview((prev) => {
      if (prev.startsWith("blob:")) URL.revokeObjectURL(prev);
      return "";
    });
  };

  const sendInviteForTeam = async (existingTeamId: number | null) => {
    const cleanContact = contact.trim();
    if (cleanContact.length < 3) {
      throw new Error("Please enter a valid email or phone number.");
    }
    const isEmail = cleanContact.includes("@");
    const cleanEmail = isEmail ? cleanContact.toLowerCase() : null;
    const cleanPhone = !isEmail ? cleanContact : null;
    if (cleanEmail) {
      xv.string().email().parse(cleanEmail);
    }
    if (permissions.length === 0) {
      throw new Error(
        "Please select at least one permission before sending an invitation.",
      );
    }

    const targetBranchId = Number(branchId);
    const targetBranch = branches.find((b) => b.id === targetBranchId);
    const targetBranchName = targetBranch?.name ?? "Main Branch";

    await assertCanInviteToBranch({
      organizationId: org.id,
      branchId: targetBranchId,
      branchName: targetBranchName,
      email: cleanEmail,
      phone: cleanPhone,
    });

    const token = randomHex64();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await OrganizationInvitationModel.create({
      data: {
        organization: org.id,
        branch: targetBranchId,
        invitedBy: inviterId,
        team: existingTeamId,
        department: departmentId ? Number(departmentId) : null,
        designation: designationId ? Number(designationId) : null,
        email: cleanEmail,
        phone: cleanPhone,
        permissions,
        token,
        status: "pending",
        expiresAt,
      },
    });

    if (existingTeamId) {
      await OrganizationTeamModel.update({
        where: { id: existingTeamId },
        data: {
          branch: targetBranchId,
          department: departmentId ? Number(departmentId) : null,
          designation: designationId ? Number(designationId) : null,
        },
      });
    }

    let mailResult: { ok: boolean; delivered: boolean; error?: string } | null =
      null;
    if (cleanEmail) {
      mailResult = await sendInviteEmail({
        to: cleanEmail,
        organizationName: org.name,
        branchName: targetBranchName,
        inviterName,
      });
    }

    if (mailResult && !mailResult.ok) {
      toast.add({
        title: "Invitation saved, but email failed",
        description: mailResult.error,
        type: "warning",
      });
    } else if (mailResult && mailResult.delivered) {
      toast.add({
        title: `Invitation email sent to ${cleanContact}.`,
        type: "success",
      });
    } else {
      toast.add({
        title: `Invitation created for ${cleanContact}.`,
        type: "success",
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const targetBranchId = Number(branchId);
      const deptVal = departmentId ? Number(departmentId) : null;
      const desigVal = designationId ? Number(designationId) : null;

      if (mode === "create") {
        if (allowLogin) {
          await sendInviteForTeam(null);
        } else {
          if (!name.trim()) {
            throw new Error("Member name is required.");
          }
          await OrganizationTeamModel.create({
            data: {
              organization: org.id,
              branch: targetBranchId,
              member: null,
              department: deptVal,
              designation: desigVal,
              name: name.trim(),
              phone: phone.trim() || null,
              email: email.trim() || null,
              status: staffStatus,
              ...(avatarFile ? { avatar: avatarFile } : {}),
            },
          });
          toast.add({
            title: `${name.trim()} added to team (No Login).`,
            type: "success",
          });
        }
      } else if (member) {
        if (member.hasLogin && member.memberId) {
          const duplicateAssignment = existingMembers.some(
            (m) =>
              m.memberId !== member.memberId &&
              m.hasLogin &&
              m.userId === member.userId &&
              m.branchId === targetBranchId,
          );
          if (duplicateAssignment) {
            throw new Error(
              "This member already has a separate access record for the selected branch.",
            );
          }
          if (!isEditingOwner && permissions.length === 0) {
            throw new Error(
              "Please select at least one permission for this member.",
            );
          }

          await UserOrganizationModel.update({
            where: { id: member.memberId },
            data: isEditingOwner
              ? { branch: targetBranchId }
              : {
                  branch: targetBranchId,
                  status: loginStatus,
                  permissions,
                },
          });

          const teamStatus: OrganizationTeamStatus =
            !isEditingOwner && loginStatus === "suspended"
              ? "inactive"
              : "active";

          if (member.teamId) {
            await OrganizationTeamModel.update({
              where: { id: member.teamId },
              data: {
                branch: targetBranchId,
                department: deptVal,
                designation: desigVal,
                status: teamStatus,
              },
            });
          } else {
            await OrganizationTeamModel.create({
              data: {
                organization: org.id,
                branch: targetBranchId,
                member: member.memberId,
                department: deptVal,
                designation: desigVal,
                name: member.name,
                email: member.email,
                phone: member.phone,
                status: teamStatus,
              },
            });
          }

          toast.add({
            title: `Access updated for ${member.name}.`,
            type: "success",
          });
        } else if (member.teamId) {
          if (allowLogin) {
            await sendInviteForTeam(member.teamId);
          } else {
            if (!name.trim()) {
              throw new Error("Member name is required.");
            }
            await OrganizationTeamModel.update({
              where: { id: member.teamId },
              data: {
                branch: targetBranchId,
                department: deptVal,
                designation: desigVal,
                name: name.trim(),
                phone: phone.trim() || null,
                email: email.trim() || null,
                status: staffStatus,
                ...(avatarFile
                  ? { avatar: avatarFile }
                  : removeAvatar
                    ? { avatar: null }
                    : {}),
              },
            });
            toast.add({
              title: `${name.trim()} updated.`,
              type: "success",
            });
          }
        }
      }

      onOpenChange(false);
      onSuccess();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save team member.",
      );
    } finally {
      setBusy(false);
    }
  };

  const initials = getInitials(name || member?.name || "TM");
  const showNonLoginProfileFields = !isEditingLoginMember && !allowLogin;
  const showLoginFields = !isEditingOwner && (isEditingLoginMember || allowLogin);

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!busy) onOpenChange(next);
      }}
    >
      <SheetContent side="right" className="w-full p-0 sm:max-w-2xl">
        <SheetHeader className="border-b px-4 py-3.5 pr-12 sm:px-6 sm:py-4">
          <SheetTitle>
            {mode === "edit" ? "Edit Team Member" : "Add Team Member"}
          </SheetTitle>
          <SheetDescription>
            {isEditingLoginMember
              ? `Update branch, department, designation, and permissions for ${member?.name}.`
              : allowLogin
                ? "Send a login invitation with department, designation, and app permissions."
                : "Add a staff member without login access. Name and photo are stored on the team."}
          </SheetDescription>
        </SheetHeader>

        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col"
        >
          <ScrollArea className="min-h-0 flex-1">
            <div className="flex min-w-0 flex-col gap-5 p-4 sm:p-6">
              {error && (
                <Alert variant="destructive">
                  <AlertCircleIcon />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {/* Read-only profile summary for existing login members */}
              {isEditingLoginMember && member && (
                <div className="flex items-center gap-3 rounded-xl border bg-muted/20 p-3.5">
                  <Avatar className="size-11 shrink-0 border">
                    {member.avatar && (
                      <AvatarImage src={member.avatar} alt={member.name} />
                    )}
                    <AvatarFallback className="text-xs font-semibold">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">
                      {member.name}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {member.email ?? member.phone ?? "Linked login account"}
                    </div>
                  </div>
                </div>
              )}

              {/* Allow Login Access toggle (shown when creating or editing non-login staff) */}
              {!isEditingLoginMember && (
                <div className="flex items-center justify-between gap-4 rounded-xl border bg-muted/20 p-3.5">
                  <div className="min-w-0">
                    <div className="text-sm font-medium">Allow login access</div>
                    <p className="text-xs text-muted-foreground">
                      {allowLogin
                        ? "Sends an invitation so this member can sign in with permissions."
                        : "Stores this person as team staff without requiring a login account."}
                    </p>
                  </div>
                  <Switch
                    checked={allowLogin}
                    onCheckedChange={(checked) => {
                      setAllowLogin(checked);
                      if (checked && !contact && (email || phone)) {
                        setContact(email || phone);
                      }
                      setError(null);
                    }}
                  />
                </div>
              )}

              {/* Non-login staff fields (Photo + Name + Phone + Email) */}
              {showNonLoginProfileFields && (
                <>
                  <div className="flex items-center gap-4 rounded-xl border bg-muted/20 p-4">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="relative flex size-16 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border bg-muted transition-opacity hover:opacity-90"
                      title="Choose photo"
                    >
                      {avatarPreview ? (
                        <img
                          src={avatarPreview}
                          alt={name || "Member"}
                          className="size-full object-cover"
                        />
                      ) : (
                        <span className="text-base font-semibold text-muted-foreground">
                          {initials}
                        </span>
                      )}
                    </button>
                    <div className="flex flex-1 flex-col gap-1.5">
                      <div className="text-sm font-medium">Member Photo</div>
                      <p className="text-xs text-muted-foreground">
                        JPG, PNG, or WebP up to 2 MB.
                      </p>
                      <div className="mt-1 flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-8 gap-1.5 text-xs"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <Camera className="size-3.5" />
                          {avatarPreview ? "Change Photo" : "Upload Photo"}
                        </Button>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleAvatarChange}
                          className="sr-only"
                        />
                        {avatarPreview && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 text-xs text-destructive hover:text-destructive"
                            onClick={handleRemoveAvatar}
                          >
                            <Trash2 className="mr-1 size-3.5" />
                            Remove
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="team-member-name">Full Name *</Label>
                    <Input
                      id="team-member-name"
                      placeholder="e.g. Rahim Mia"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="team-member-phone">Phone</Label>
                      <Input
                        id="team-member-phone"
                        placeholder="01XXXXXXXXX"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="team-member-email">Email (optional)</Label>
                      <Input
                        id="team-member-email"
                        type="email"
                        placeholder="name@company.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </div>
                  </div>
                </>
              )}

              {/* Invite contact + Branch side-by-side when sending login invite */}
              {!isEditingLoginMember && allowLogin ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="invite-contact">Email or phone *</Label>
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
                    <Label>Branch</Label>
                    <Select
                      value={branchId}
                      onValueChange={(v) => v && setBranchId(String(v))}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>
                          {branches.find((b) => String(b.id) === branchId)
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
                </div>
              ) : (
                /* Branch & Status for non-login staff or editing existing login members */
                <div
                  className={
                    isEditingOwner ? "grid gap-3" : "grid gap-3 sm:grid-cols-2"
                  }
                >
                  <div className="flex flex-col gap-1.5">
                    <Label>Branch</Label>
                    <Select
                      value={branchId}
                      onValueChange={(v) => v && setBranchId(String(v))}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>
                          {branches.find((b) => String(b.id) === branchId)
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

                  {isEditingLoginMember && !isEditingOwner ? (
                    <div className="flex flex-col gap-1.5">
                      <Label>Status</Label>
                      <Select
                        value={loginStatus}
                        onValueChange={(v) =>
                          setLoginStatus(
                            v === "suspended" ? "suspended" : "active",
                          )
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue>
                            {loginStatus === "suspended" ? "Suspended" : "Active"}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent className="shadow-none">
                          <SelectItem value="active">Active</SelectItem>
                          <SelectItem value="suspended">Suspended</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  ) : !allowLogin ? (
                    <div className="flex flex-col gap-1.5">
                      <Label>Status</Label>
                      <Select
                        value={staffStatus}
                        onValueChange={(v) =>
                          v && setStaffStatus(v as OrganizationTeamStatus)
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue>
                            {STAFF_STATUS_LABELS[staffStatus]}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent className="shadow-none">
                          {(
                            Object.keys(
                              STAFF_STATUS_LABELS,
                            ) as OrganizationTeamStatus[]
                          ).map((key) => (
                            <SelectItem key={key} value={key}>
                              {STAFF_STATUS_LABELS[key]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ) : null}
                </div>
              )}

              {/* Department & Designation */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label>Department</Label>
                  <Select
                    value={departmentId || null}
                    onValueChange={handleDepartmentChange}
                  >
                    <SelectTrigger
                      className="w-full"
                      onClear={
                        departmentId ? () => setDepartmentId("") : undefined
                      }
                      clearLabel="Clear department"
                    >
                      <SelectValue placeholder="Select department">
                        {deptLabel(departmentId)}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="shadow-none">
                      {departments.map((d) => (
                        <SelectItem key={d.id} value={String(d.id)}>
                          {d.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label>Designation</Label>
                  <Select
                    value={designationId || null}
                    onValueChange={handleDesignationChange}
                  >
                    <SelectTrigger
                      className="w-full"
                      onClear={
                        designationId ? () => setDesignationId("") : undefined
                      }
                      clearLabel="Clear designation"
                    >
                      <SelectValue placeholder="Select designation">
                        {desigLabel(designationId)}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="shadow-none">
                      {filteredDesignations.map((d) => (
                        <SelectItem key={d.id} value={String(d.id)}>
                          {d.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* App permissions (only when login access is enabled) */}
              {showLoginFields && (
                <AppPermissionCards
                  apps={installedApps}
                  value={permissions}
                  onChange={(next) => {
                    setPermissions(next);
                    if (next.length > 0 && error) setError(null);
                  }}
                />
              )}
            </div>
          </ScrollArea>

          <SheetFooter className="flex-row flex-wrap justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={busy || (showLoginFields && permissions.length === 0)}
            >
              {busy && (
                <Loader2 data-icon="inline-start" className="animate-spin" />
              )}
              {mode === "edit"
                ? allowLogin && !member?.hasLogin
                  ? "Send Invitation"
                  : "Save Changes"
                : allowLogin
                  ? "Send Invitation"
                  : "Add Member"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
