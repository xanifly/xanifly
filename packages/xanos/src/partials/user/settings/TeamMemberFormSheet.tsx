import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircleIcon,
  Calendar as CalendarIcon,
  Camera,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Trash2,
  X,
} from "lucide-react";
import { xv } from "xanv";
import { Auth } from "@/auth/session";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { useUserBranchWorkspace } from "@/hooks";
import { getRegisteredApps, sortOrgApps, type RegisteredAppEntry } from "@/lib/appRegistry";
import { extractRelationId } from "@/lib/utils";
import { assertCanInviteToBranch, sendInviteEmail } from "@/mail/actions/invite";
import { AppPermissionCards } from "@/partials/user/settings/AppPermissionCards";
import type { AppDrawerComponentProps } from "@/types/app";
import {
  OrganizationInvitationModel,
  OrganizationTeamDepartmentModel,
  OrganizationTeamDesignationModel,
  OrganizationTeamModel,
  UserOrganizationModel,
  type OrganizationTeamBloodGroup,
  type OrganizationTeamEmploymentType,
  type OrganizationTeamGender,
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
  /** Raw `organization_teams` record when available */
  team?: any | null;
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

const EMPLOYMENT_TYPE_LABELS: Record<OrganizationTeamEmploymentType, string> = {
  full_time: "Full Time",
  part_time: "Part Time",
  contract: "Contract",
  intern: "Intern",
  probation: "Probation",
};

const BLOOD_GROUPS: OrganizationTeamBloodGroup[] = [
  "A+",
  "A-",
  "B+",
  "B-",
  "O+",
  "O-",
  "AB+",
  "AB-",
];

function toDateInputValue(val: unknown): string {
  if (!val) return "";
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  const s = String(val);
  return s.length >= 10 ? s.slice(0, 10) : s;
}

function TeamDatePicker({
  value,
  onChange,
  placeholder = "Select date",
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected =
    value && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(`${value}T00:00:00`)
      : undefined;
  const isValid = Boolean(selected && !Number.isNaN(selected.getTime()));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            className="h-9 w-full justify-between px-3 text-left text-sm font-normal shadow-xs"
          >
            <span className={isValid ? "text-foreground" : "text-muted-foreground"}>
              {isValid && selected
                ? selected.toLocaleDateString("en-US", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })
                : placeholder}
            </span>
            <span className="ml-auto flex shrink-0 items-center gap-1">
              {isValid && (
                <span
                  role="button"
                  tabIndex={0}
                  aria-label="Clear date"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    onChange("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.stopPropagation();
                      e.preventDefault();
                      onChange("");
                    }
                  }}
                  className="flex size-4 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-3.5" />
                </span>
              )}
              <CalendarIcon className="size-4 text-muted-foreground" />
            </span>
          </Button>
        }
      />
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          selected={isValid ? selected : undefined}
          defaultMonth={isValid ? selected : undefined}
          onSelect={(d) => {
            onChange(
              d
                ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
                : "",
            );
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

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

export type TeamMemberSaveResult = {
  teamId: number | null;
  kind: "team" | "invite";
};

export type TeamMemberFormProps = {
  open: boolean;
  onClose: () => void;
  mode?: "create" | "edit";
  member?: UnifiedTeamMemberRow | null;
  /** Edit an existing `organization_teams` record directly by ID without passing `member`. */
  teamId?: number | null;
  /** Default value of "Allow login access" toggle when creating a new member. */
  defaultAllowLogin?: boolean;
  existingMembers?: UnifiedTeamMemberRow[];
  org?: { id: number; name: string };
  defaultBranchId?: number;
  branches?: Array<{ id: number; name: string }>;
  departments?: TeamDepartmentOption[];
  designations?: TeamDesignationOption[];
  installedApps?: RegisteredAppEntry[];
  inviterName?: string;
  inviterId?: number;
  onSuccess?: (result?: TeamMemberSaveResult) => void;
};

export type TeamMemberFormSheetProps = Omit<TeamMemberFormProps, "onClose"> & {
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
};

export type TeamMemberDrawerProps = {
  mode?: "create" | "edit";
  member?: UnifiedTeamMemberRow | null;
  teamId?: number | null;
  defaultAllowLogin?: boolean;
  existingMembers?: UnifiedTeamMemberRow[];
  departments?: TeamDepartmentOption[];
  designations?: TeamDesignationOption[];
  branches?: Array<{ id: number; name: string }>;
  installedApps?: RegisteredAppEntry[];
};

export function TeamMemberFormContent({
  open,
  onClose,
  mode: modeProp,
  member: memberProp,
  teamId,
  defaultAllowLogin = true,
  existingMembers: existingMembersProp,
  org: orgProp,
  defaultBranchId: defaultBranchIdProp,
  branches: branchesProp,
  departments: departmentsProp,
  designations: designationsProp,
  installedApps: installedAppsProp,
  inviterName: inviterNameProp,
  inviterId: inviterIdProp,
  onSuccess,
}: TeamMemberFormProps) {
  const workspace = useUserBranchWorkspace();
  const authUser = Auth.data();

  const resolvedOrg = orgProp ?? (workspace ? { id: workspace.org.id, name: workspace.org.name } : null);
  const orgId = resolvedOrg?.id ?? 0;
  const ownerId = workspace?.org.owner ?? 0;
  const resolvedDefaultBranchId = defaultBranchIdProp ?? workspace?.branch.id ?? 0;
  const resolvedBranches = useMemo(
    () =>
      branchesProp ??
      (workspace?.branches ?? []).map((b) => ({ id: b.id, name: b.name })),
    [branchesProp, workspace?.branches],
  );
  const resolvedInviterName =
    inviterNameProp ?? authUser?.name ?? authUser?.email ?? "Owner";
  const resolvedInviterId = inviterIdProp ?? authUser?.id ?? 0;
  const canGrantLogin = workspace ? workspace.org.isOwner : true;

  const effectiveMode: "create" | "edit" =
    modeProp ?? (memberProp || teamId ? "edit" : "create");

  const resolvedInstalledApps = useMemo(() => {
    if (installedAppsProp) return installedAppsProp;
    const allApps = getRegisteredApps("organization");
    const installedSet = new Set(workspace?.org.installedApps ?? []);
    return sortOrgApps(
      allApps.filter((app) => installedSet.has(app.id)),
      workspace?.org.businessType,
    );
  }, [installedAppsProp, workspace?.org.installedApps, workspace?.org.businessType]);

  const [loadedDepartments, setLoadedDepartments] = useState<TeamDepartmentOption[]>([]);
  const [loadedDesignations, setLoadedDesignations] = useState<TeamDesignationOption[]>([]);
  const [loadedExistingMembers, setLoadedExistingMembers] = useState<UnifiedTeamMemberRow[]>([]);
  const [loadedMember, setLoadedMember] = useState<UnifiedTeamMemberRow | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  const departments = departmentsProp ?? loadedDepartments;
  const designations = designationsProp ?? loadedDesignations;
  const existingMembers = existingMembersProp ?? loadedExistingMembers;
  const member = memberProp ?? loadedMember;

  const needDepts = departmentsProp === undefined;
  const needDesigs = designationsProp === undefined;
  const needTargetTeam =
    effectiveMode === "edit" && !memberProp && Boolean(teamId);
  const needExisting =
    existingMembersProp === undefined && effectiveMode === "edit";

  useEffect(() => {
    if (!open || !orgId) return;
    if (!needDepts && !needDesigs && !needTargetTeam && !needExisting) return;

    let cancelled = false;
    setLoadingData(true);

    (async () => {
      try {
        const [deptRows, desigRows, targetTeamRow, memberRows] =
          await Promise.all([
            needDepts
              ? OrganizationTeamDepartmentModel.find({
                  where: { organization: orgId },
                  order: { name: "asc" },
                })
              : Promise.resolve(null),
            needDesigs
              ? OrganizationTeamDesignationModel.find({
                  where: { organization: orgId },
                  order: { title: "asc" },
                })
              : Promise.resolve(null),
            needTargetTeam && teamId
              ? OrganizationTeamModel.findOne({ where: { id: teamId } })
              : Promise.resolve(null),
            needExisting
              ? UserOrganizationModel.find({
                  where: { organization: orgId },
                  select: {
                    id: true,
                    permissions: true,
                    status: true,
                    joinedAt: true,
                    user: {
                      id: true,
                      name: true,
                      email: true,
                      phone: true,
                      avatar: true,
                    },
                    branch: { id: true, name: true },
                  },
                  order: { id: "asc" },
                })
              : Promise.resolve(null),
          ]);

        if (cancelled) return;

        const nextDeptMap = new Map<number, string>();
        for (const d of (deptRows ?? []) as any[]) {
          nextDeptMap.set(Number(d.id), String(d.name ?? ""));
        }
        const nextDesigMap = new Map<number, string>();
        for (const d of (desigRows ?? []) as any[]) {
          nextDesigMap.set(Number(d.id), String(d.title ?? ""));
        }

        if (deptRows) {
          setLoadedDepartments(
            (deptRows as any[])
              .filter((d) => d.status !== "inactive")
              .map((d) => ({
                id: Number(d.id),
                name: String(d.name ?? ""),
              })),
          );
        }
        if (desigRows) {
          setLoadedDesignations(
            (desigRows as any[])
              .filter((d) => d.status !== "inactive")
              .map((d) => {
                const depId = extractRelationId(d.department);
                return {
                  id: Number(d.id),
                  title: String(d.title ?? ""),
                  departmentId: depId > 0 ? depId : null,
                };
              }),
          );
        }

        const branchMap = new Map<number, string>();
        for (const b of resolvedBranches) {
          branchMap.set(b.id, b.name);
        }

        if (memberRows) {
          const built: UnifiedTeamMemberRow[] = (memberRows as any[]).map((m) => {
            const mId = Number(m.id);
            const uId = Number(m.user?.id ?? m.user ?? 0);
            const bId = Number(m.branch?.id ?? m.branch ?? 0);
            return {
              key: `member-${mId}`,
              teamId: null,
              team: null,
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
              departmentId: null,
              departmentName: null,
              designationId: null,
              designationTitle: null,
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
          });
          setLoadedExistingMembers(built);
        }

        if (needTargetTeam) {
          if (!targetTeamRow) {
            setLoadedMember(null);
            setError("Team member record not found.");
          } else {
            const t = targetTeamRow as any;
            const linkedMemberId = extractRelationId(t.member);
            const depId = extractRelationId(t.department);
            const desId = extractRelationId(t.designation);
            const bId = extractRelationId(t.branch);

            const matchedMembership =
              linkedMemberId > 0
                ? ((memberRows ?? []) as any[]).find(
                    (m) => Number(m.id) === linkedMemberId,
                  ) ??
                  (await UserOrganizationModel.findOne({
                    where: { id: linkedMemberId },
                    select: {
                      id: true,
                      permissions: true,
                      status: true,
                      joinedAt: true,
                      user: {
                        id: true,
                        name: true,
                        email: true,
                        phone: true,
                        avatar: true,
                      },
                      branch: { id: true, name: true },
                    },
                  }))
                : null;

            if (cancelled) return;

            if (matchedMembership) {
              const m = matchedMembership as any;
              const uId = Number(m.user?.id ?? m.user ?? 0);
              const mbId = Number(m.branch?.id ?? m.branch ?? bId ?? 0);
              setLoadedMember({
                key: `member-${Number(m.id)}`,
                teamId: Number(t.id),
                team: t,
                memberId: Number(m.id),
                userId: uId,
                name: String(m.user?.name || m.user?.email || t.name || `User #${uId}`),
                email: m.user?.email ?? t.email ?? null,
                phone: m.user?.phone ?? t.phone ?? null,
                avatar:
                  typeof m.user?.avatar === "string"
                    ? m.user.avatar
                    : typeof t.avatar === "string"
                      ? t.avatar
                      : null,
                branchId: mbId,
                branchName: String(
                  m.branch?.name ?? branchMap.get(mbId) ?? "Main Branch",
                ),
                departmentId: depId > 0 ? depId : null,
                departmentName:
                  depId > 0
                    ? (nextDeptMap.get(depId) ??
                      departments.find((d) => d.id === depId)?.name ??
                      null)
                    : null,
                designationId: desId > 0 ? desId : null,
                designationTitle:
                  desId > 0
                    ? (nextDesigMap.get(desId) ??
                      designations.find((d) => d.id === desId)?.title ??
                      null)
                    : null,
                permissions: Array.isArray(m.permissions) ? m.permissions : [],
                status:
                  m.status === "suspended"
                    ? "suspended"
                    : m.status === "inactive"
                      ? "inactive"
                      : "active",
                joinedAt: toDateInputValue(t.joinedAt) || null,
                hasLogin: true,
                isOwner: uId === ownerId,
              });
            } else {
              const st =
                t.status === "on_leave" ||
                t.status === "inactive" ||
                t.status === "terminated"
                  ? t.status
                  : "active";
              setLoadedMember({
                key: `team-${Number(t.id)}`,
                teamId: Number(t.id),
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
                departmentName:
                  depId > 0
                    ? (nextDeptMap.get(depId) ??
                      departments.find((d) => d.id === depId)?.name ??
                      null)
                    : null,
                designationId: desId > 0 ? desId : null,
                designationTitle:
                  desId > 0
                    ? (nextDesigMap.get(desId) ??
                      designations.find((d) => d.id === desId)?.title ??
                      null)
                    : null,
                permissions: [],
                status: st,
                joinedAt: toDateInputValue(t.joinedAt) || null,
                hasLogin: false,
                isOwner: false,
              });
            }
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load team configuration.",
          );
        }
      } finally {
        if (!cancelled) setLoadingData(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    open,
    orgId,
    ownerId,
    teamId,
    needDepts,
    needDesigs,
    needTargetTeam,
    needExisting,
    resolvedBranches,
  ]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const isEditingLoginMember =
    effectiveMode === "edit" && Boolean(member?.hasLogin);
  const isEditingOwner = isEditingLoginMember && Boolean(member?.isOwner);

  const [activeTab, setActiveTab] = useState<"basic" | "personal" | "emergency">("basic");
  const [step, setStep] = useState<"details" | "permissions">("details");
  const [allowLogin, setAllowLogin] = useState(
    canGrantLogin ? defaultAllowLogin : false,
  );
  const [contact, setContact] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState("");

  const [branchId, setBranchId] = useState(String(resolvedDefaultBranchId));
  const [departmentId, setDepartmentId] = useState("");
  const [designationId, setDesignationId] = useState("");
  const [loginStatus, setLoginStatus] = useState<"active" | "suspended">("active");
  const [staffStatus, setStaffStatus] =
    useState<OrganizationTeamStatus>("active");
  const [permissions, setPermissions] = useState<string[]>([]);

  // Optional Personal / ID / Job fields
  const [employeeCode, setEmployeeCode] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState("");
  const [nidNumber, setNidNumber] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [employmentType, setEmploymentType] =
    useState<OrganizationTeamEmploymentType>("full_time");
  const [joinedAt, setJoinedAt] = useState("");
  const [probationEndsAt, setProbationEndsAt] = useState("");

  // Optional Address, Emergency & Note
  const [address, setAddress] = useState("");
  const [emergencyContactName, setEmergencyContactName] = useState("");
  const [emergencyContactRelation, setEmergencyContactRelation] = useState("");
  const [emergencyContactPhone, setEmergencyContactPhone] = useState("");
  const [note, setNote] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setActiveTab("basic");
    setStep("details");
    setError(null);
    setAvatarFile(null);
    setRemoveAvatar(false);

    if (effectiveMode === "edit" && member) {
      const t = member.team ?? {};
      setAllowLogin(member.hasLogin);
      setName(member.name);
      setPhone(member.phone ?? "");
      setEmail(member.email ?? "");
      setContact(member.email ?? member.phone ?? "");
      setAvatarPreview(member.avatar ?? "");
      setBranchId(String(member.branchId || resolvedDefaultBranchId));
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
      setEmployeeCode(String(t.employeeCode ?? ""));
      setDateOfBirth(toDateInputValue(t.dateOfBirth));
      setGender(String(t.gender ?? ""));
      setNidNumber(String(t.nidNumber ?? ""));
      setBloodGroup(String(t.bloodGroup ?? ""));
      setEmploymentType(
        (t.employmentType as OrganizationTeamEmploymentType) || "full_time",
      );
      setJoinedAt(toDateInputValue(t.joinedAt));
      setProbationEndsAt(toDateInputValue(t.probationEndsAt));
      setAddress(String(t.address ?? ""));
      setEmergencyContactName(String(t.emergencyContactName ?? ""));
      setEmergencyContactRelation(String(t.emergencyContactRelation ?? ""));
      setEmergencyContactPhone(String(t.emergencyContactPhone ?? ""));
      setNote(String(t.note ?? ""));
    } else if (effectiveMode === "create") {
      setAllowLogin(canGrantLogin ? defaultAllowLogin : false);
      setContact("");
      setName("");
      setPhone("");
      setEmail("");
      setAvatarPreview("");
      setBranchId(String(resolvedDefaultBranchId));
      setDepartmentId("");
      setDesignationId("");
      setLoginStatus("active");
      setStaffStatus("active");
      setPermissions([]);
      setEmployeeCode("");
      setDateOfBirth("");
      setGender("");
      setNidNumber("");
      setBloodGroup("");
      setEmploymentType("full_time");
      setJoinedAt("");
      setProbationEndsAt("");
      setAddress("");
      setEmergencyContactName("");
      setEmergencyContactRelation("");
      setEmergencyContactPhone("");
      setNote("");
    }
  }, [
    open,
    effectiveMode,
    member,
    resolvedDefaultBranchId,
    defaultAllowLogin,
    canGrantLogin,
  ]);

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

  const sendInviteForTeam = async (
    existingTeamId: number | null,
    optionalProfileData: {
      employeeCode: string | null;
      dateOfBirth: string | null;
      gender: OrganizationTeamGender | null;
      nidNumber: string | null;
      bloodGroup: OrganizationTeamBloodGroup | null;
      employmentType: OrganizationTeamEmploymentType;
      joinedAt: Date | null;
      probationEndsAt: string | null;
      address: string | null;
      emergencyContactName: string | null;
      emergencyContactRelation: string | null;
      emergencyContactPhone: string | null;
      note: string | null;
    },
  ): Promise<number | null> => {
    const cleanContact = contact.trim();
    if (cleanContact.length < 3) {
      setActiveTab("basic");
      throw new Error("Please enter a valid email or phone number.");
    }
    const isEmail = cleanContact.includes("@");
    const cleanEmail = isEmail ? cleanContact.toLowerCase() : null;
    const cleanPhone = !isEmail ? cleanContact : null;
    if (cleanEmail) {
      try {
        xv.string().email().parse(cleanEmail);
      } catch (err) {
        setActiveTab("basic");
        throw err;
      }
    }
    if (permissions.length === 0) {
      setActiveTab("basic");
      throw new Error(
        "Please select at least one permission before sending an invitation.",
      );
    }

    if (!resolvedOrg) {
      throw new Error("Organization context is unavailable.");
    }
    const targetBranchId = Number(branchId);
    const targetBranch = resolvedBranches.find((b) => b.id === targetBranchId);
    const targetBranchName = targetBranch?.name ?? "Main Branch";

    await assertCanInviteToBranch({
      organizationId: resolvedOrg.id,
      branchId: targetBranchId,
      branchName: targetBranchName,
      email: cleanEmail,
      phone: cleanPhone,
    });

    const deptVal = departmentId ? Number(departmentId) : null;
    const desigVal = designationId ? Number(designationId) : null;

    const hasOptionalDetails = Boolean(
      optionalProfileData.employeeCode ||
        optionalProfileData.dateOfBirth ||
        optionalProfileData.gender ||
        optionalProfileData.nidNumber ||
        optionalProfileData.bloodGroup ||
        optionalProfileData.joinedAt ||
        optionalProfileData.probationEndsAt ||
        optionalProfileData.address ||
        optionalProfileData.emergencyContactName ||
        optionalProfileData.emergencyContactRelation ||
        optionalProfileData.emergencyContactPhone ||
        optionalProfileData.note ||
        optionalProfileData.employmentType !== "full_time",
    );

    let linkedTeamId = existingTeamId;
    if (linkedTeamId) {
      await OrganizationTeamModel.update({
        where: { id: linkedTeamId },
        data: {
          branch: targetBranchId,
          department: deptVal,
          designation: desigVal,
          ...optionalProfileData,
        },
      });
    } else if (hasOptionalDetails) {
      const createdTeam = await OrganizationTeamModel.create({
        data: {
          organization: resolvedOrg.id,
          branch: targetBranchId,
          member: null,
          department: deptVal,
          designation: desigVal,
          name: cleanEmail ?? cleanPhone ?? "Invited Member",
          email: cleanEmail,
          phone: cleanPhone,
          status: "active",
          ...optionalProfileData,
        },
      });
      const createdId = Number((createdTeam as any)?.id ?? 0);
      linkedTeamId = createdId > 0 ? createdId : null;
    }

    const token = randomHex64();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await OrganizationInvitationModel.create({
      data: {
        organization: resolvedOrg.id,
        branch: targetBranchId,
        invitedBy: resolvedInviterId,
        team: linkedTeamId,
        department: deptVal,
        designation: desigVal,
        email: cleanEmail,
        phone: cleanPhone,
        permissions,
        token,
        status: "pending",
        expiresAt,
      },
    });

    let mailResult: { ok: boolean; delivered: boolean; error?: string } | null =
      null;
    if (cleanEmail) {
      mailResult = await sendInviteEmail({
        to: cleanEmail,
        organizationName: resolvedOrg.name,
        branchName: targetBranchName,
        inviterName: resolvedInviterName,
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

    return linkedTeamId;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvedOrg) {
      setError("Organization context is unavailable.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const targetBranchId = Number(branchId);
      const deptVal = departmentId ? Number(departmentId) : null;
      const desigVal = designationId ? Number(designationId) : null;

      const optionalProfileData = {
        employeeCode: employeeCode.trim() || null,
        dateOfBirth: dateOfBirth.trim() || null,
        gender: gender ? (gender as OrganizationTeamGender) : null,
        nidNumber: nidNumber.trim() || null,
        bloodGroup: bloodGroup ? (bloodGroup as OrganizationTeamBloodGroup) : null,
        employmentType,
        joinedAt: joinedAt ? new Date(`${joinedAt}T00:00:00`) : null,
        probationEndsAt: probationEndsAt.trim() || null,
        address: address.trim() || null,
        emergencyContactName: emergencyContactName.trim() || null,
        emergencyContactRelation: emergencyContactRelation.trim() || null,
        emergencyContactPhone: emergencyContactPhone.trim() || null,
        note: note.trim() || null,
      };

      let saveResult: TeamMemberSaveResult = {
        teamId: member?.teamId ?? null,
        kind: "team",
      };

      if (effectiveMode === "create") {
        if (allowLogin && canGrantLogin) {
          const linkedTeamId = await sendInviteForTeam(null, optionalProfileData);
          saveResult = { teamId: linkedTeamId, kind: "invite" };
        } else {
          if (!name.trim()) {
            setActiveTab("basic");
            throw new Error("Member name is required.");
          }
          const created = await OrganizationTeamModel.create({
            data: {
              organization: resolvedOrg.id,
              branch: targetBranchId,
              member: null,
              department: deptVal,
              designation: desigVal,
              name: name.trim(),
              phone: phone.trim() || null,
              email: email.trim() || null,
              status: staffStatus,
              ...optionalProfileData,
              ...(avatarFile ? { avatar: avatarFile } : {}),
            },
          });
          const createdId = Number((created as any)?.id ?? 0);
          saveResult = {
            teamId: createdId > 0 ? createdId : null,
            kind: "team",
          };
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
          if (canGrantLogin && !isEditingOwner && permissions.length === 0) {
            setActiveTab("basic");
            throw new Error(
              "Please select at least one permission for this member.",
            );
          }

          if (canGrantLogin) {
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
          }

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
                ...optionalProfileData,
              },
            });
            saveResult = { teamId: member.teamId, kind: "team" };
          } else {
            const created = await OrganizationTeamModel.create({
              data: {
                organization: resolvedOrg.id,
                branch: targetBranchId,
                member: member.memberId,
                department: deptVal,
                designation: desigVal,
                name: member.name,
                email: member.email,
                phone: member.phone,
                status: teamStatus,
                ...optionalProfileData,
              },
            });
            const createdId = Number((created as any)?.id ?? 0);
            saveResult = {
              teamId: createdId > 0 ? createdId : null,
              kind: "team",
            };
          }

          toast.add({
            title: `Access updated for ${member.name}.`,
            type: "success",
          });
        } else if (member.teamId) {
          if (allowLogin && canGrantLogin) {
            const linkedTeamId = await sendInviteForTeam(
              member.teamId,
              optionalProfileData,
            );
            saveResult = { teamId: linkedTeamId, kind: "invite" };
          } else {
            if (!name.trim()) {
              setActiveTab("basic");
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
                ...optionalProfileData,
                ...(avatarFile
                  ? { avatar: avatarFile }
                  : removeAvatar
                    ? { avatar: null }
                    : {}),
              },
            });
            saveResult = { teamId: member.teamId, kind: "team" };
            toast.add({
              title: `${name.trim()} updated.`,
              type: "success",
            });
          }
        }
      }

      onSuccess?.(saveResult);
      onClose();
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
  const showLoginFields =
    canGrantLogin && !isEditingOwner && (isEditingLoginMember || allowLogin);
  const isPermissionsStep = showLoginFields && step === "permissions";

  const handleNextStep = () => {
    setError(null);
    if (!isEditingLoginMember && allowLogin && canGrantLogin) {
      const cleanContact = contact.trim();
      if (cleanContact.length < 3) {
        setActiveTab("basic");
        setError("Please enter a valid email or phone number.");
        return;
      }
      if (cleanContact.includes("@")) {
        try {
          xv.string().email().parse(cleanContact.toLowerCase());
        } catch {
          setActiveTab("basic");
          setError("Please enter a valid email address.");
          return;
        }
      }
    }
    setStep("permissions");
  };

  if (loadingData) {
    return (
      <div className="flex h-60 items-center justify-center">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        if (showLoginFields && step === "details") {
          e.preventDefault();
          handleNextStep();
          return;
        }
        void handleSubmit(e);
      }}
      className="flex h-full min-h-0 flex-1 flex-col"
    >
      {!isPermissionsStep && (
        <div className="border-b px-4 pt-2.5 sm:px-6">
          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as typeof activeTab)}
          >
            <TabsList variant="line">
              <TabsTrigger value="basic">General</TabsTrigger>
              <TabsTrigger value="personal">Personal &amp; ID</TabsTrigger>
              <TabsTrigger value="emergency">
                Address &amp; Emergency
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      )}

          <ScrollArea className="min-h-0 flex-1">
            <div className="flex min-w-0 flex-col gap-5 p-4 sm:p-6">
              {error && (
                <Alert variant="destructive">
                  <AlertCircleIcon />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {isPermissionsStep ? (
                <AppPermissionCards
                  apps={resolvedInstalledApps}
                  value={permissions}
                  onChange={(next) => {
                    setPermissions(next);
                    if (next.length > 0 && error) setError(null);
                  }}
                />
              ) : activeTab === "personal" ? (
                <div className="flex flex-col gap-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="tm-code">Member / Staff ID</Label>
                      <Input
                        id="tm-code"
                        value={employeeCode}
                        onChange={(e) => setEmployeeCode(e.target.value)}
                        placeholder="e.g. EMP-001"
                        className="font-mono"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="tm-nid">NID / Passport Number</Label>
                      <Input
                        id="tm-nid"
                        value={nidNumber}
                        onChange={(e) => setNidNumber(e.target.value)}
                        placeholder="Optional ID number"
                        className="font-mono"
                      />
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="flex flex-col gap-1.5">
                      <Label>Date of Birth</Label>
                      <TeamDatePicker
                        value={dateOfBirth}
                        onChange={setDateOfBirth}
                        placeholder="Select DOB"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label>Gender</Label>
                      <Select
                        value={gender || null}
                        onValueChange={(v) => setGender(v ? String(v) : "")}
                      >
                        <SelectTrigger
                          className="w-full"
                          onClear={gender ? () => setGender("") : undefined}
                          clearLabel="Clear gender"
                        >
                          <SelectValue placeholder="Select gender">
                            {gender
                              ? gender.charAt(0).toUpperCase() + gender.slice(1)
                              : "Select gender"}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent className="shadow-none">
                          <SelectItem value="male">Male</SelectItem>
                          <SelectItem value="female">Female</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label>Blood Group</Label>
                      <Select
                        value={bloodGroup || null}
                        onValueChange={(v) => setBloodGroup(v ? String(v) : "")}
                      >
                        <SelectTrigger
                          className="w-full"
                          onClear={
                            bloodGroup ? () => setBloodGroup("") : undefined
                          }
                          clearLabel="Clear blood group"
                        >
                          <SelectValue placeholder="Select group">
                            {bloodGroup || "Select group"}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent className="shadow-none">
                          {BLOOD_GROUPS.map((bg) => (
                            <SelectItem key={bg} value={bg}>
                              {bg}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid gap-3 border-t pt-4 sm:grid-cols-3">
                    <div className="flex flex-col gap-1.5">
                      <Label>Employment Type</Label>
                      <Select
                        value={employmentType}
                        onValueChange={(v) =>
                          v &&
                          setEmploymentType(
                            v as OrganizationTeamEmploymentType,
                          )
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue>
                            {EMPLOYMENT_TYPE_LABELS[employmentType]}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent className="shadow-none">
                          {(
                            Object.keys(
                              EMPLOYMENT_TYPE_LABELS,
                            ) as OrganizationTeamEmploymentType[]
                          ).map((key) => (
                            <SelectItem key={key} value={key}>
                              {EMPLOYMENT_TYPE_LABELS[key]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label>Joined Date</Label>
                      <TeamDatePicker
                        value={joinedAt}
                        onChange={setJoinedAt}
                        placeholder="Select date"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label>Probation End</Label>
                      <TeamDatePicker
                        value={probationEndsAt}
                        onChange={setProbationEndsAt}
                        placeholder="Select date"
                      />
                    </div>
                  </div>
                </div>
              ) : activeTab === "emergency" ? (
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="tm-address">Present Address</Label>
                    <Textarea
                      id="tm-address"
                      rows={2}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="House, road, area, city..."
                    />
                  </div>
                  <div className="flex flex-col gap-3 border-t pt-4">
                    <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Emergency Contact
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="tm-ec-name">Name</Label>
                        <Input
                          id="tm-ec-name"
                          value={emergencyContactName}
                          onChange={(e) =>
                            setEmergencyContactName(e.target.value)
                          }
                          placeholder="Full name"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="tm-ec-rel">Relation</Label>
                        <Input
                          id="tm-ec-rel"
                          value={emergencyContactRelation}
                          onChange={(e) =>
                            setEmergencyContactRelation(e.target.value)
                          }
                          placeholder="Father, Spouse"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="tm-ec-phone">Phone</Label>
                        <Input
                          id="tm-ec-phone"
                          value={emergencyContactPhone}
                          onChange={(e) =>
                            setEmergencyContactPhone(e.target.value)
                          }
                          placeholder="01XXXXXXXXX"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="tm-note">Internal Note</Label>
                    <Textarea
                      id="tm-note"
                      rows={3}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Optional internal remarks..."
                    />
                  </div>
                </div>
              ) : (
                <>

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

              {/* Allow Login Access toggle (shown only for owners when creating or editing non-login staff) */}
              {!isEditingLoginMember && canGrantLogin && (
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
                      if (!checked) setStep("details");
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
                          {resolvedBranches.find((b) => String(b.id) === branchId)
                            ?.name ?? "Select a branch"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent className="shadow-none">
                        {resolvedBranches.map((b) => (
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
                          {resolvedBranches.find((b) => String(b.id) === branchId)
                            ?.name ?? "Select a branch"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent className="shadow-none">
                        {resolvedBranches.map((b) => (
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
                </>
              )}
            </div>
          </ScrollArea>

          <SheetFooter className="flex-row flex-wrap justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
            {isPermissionsStep ? (
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  setError(null);
                  setStep("details");
                }}
              >
                <ChevronLeft data-icon="inline-start" />
                Back
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={onClose}
              >
                Cancel
              </Button>
            )}
            {showLoginFields && !isPermissionsStep ? (
              <Button
                type="button"
                disabled={busy}
                onClick={handleNextStep}
              >
                Next
                <ChevronRight data-icon="inline-end" />
              </Button>
            ) : (
              <Button
                type="submit"
                disabled={busy || (showLoginFields && permissions.length === 0)}
              >
                {busy && (
                  <Loader2 data-icon="inline-start" className="animate-spin" />
                )}
                {effectiveMode === "edit"
                  ? allowLogin && canGrantLogin && !member?.hasLogin
                    ? "Send Invitation"
                    : "Save Changes"
                  : allowLogin && canGrantLogin
                    ? "Send Invitation"
                    : "Add Member"}
              </Button>
            )}
          </SheetFooter>
        </form>
  );
}

export function TeamMemberFormSheet({
  open,
  onOpenChange,
  title,
  description,
  onSuccess,
  ...props
}: TeamMemberFormSheetProps) {
  const effectiveMode: "create" | "edit" =
    props.mode ?? (props.member || props.teamId ? "edit" : "create");
  const isEditingLoginMember =
    effectiveMode === "edit" && Boolean(props.member?.hasLogin);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full p-0 sm:max-w-2xl">
        <SheetHeader className="border-b px-4 py-3.5 pr-12 sm:px-6 sm:py-4">
          <SheetTitle>
            {title ??
              (effectiveMode === "edit" ? "Edit Team Member" : "Add Team Member")}
          </SheetTitle>
          <SheetDescription>
            {description ??
              (isEditingLoginMember
                ? `Update branch, department, designation, and permissions for ${props.member?.name}.`
                : props.defaultAllowLogin === false
                  ? "Add a staff member with department, designation, and profile details."
                  : "Add a staff member or send a login invitation with department, designation, and permissions.")}
          </SheetDescription>
        </SheetHeader>

        <TeamMemberFormContent
          {...props}
          open={open}
          mode={effectiveMode}
          onClose={() => onOpenChange(false)}
          onSuccess={(result) => {
            onOpenChange(false);
            onSuccess?.(result);
          }}
        />
      </SheetContent>
    </Sheet>
  );
}

/**
 * Pure-content drawer adapter registered in `DrawerHost` as `"core:team-member"`.
 * Open from any app via `Drawer.open("core:team-member", props, { onSuccess })`.
 */
export function TeamMemberDrawer({
  open,
  props,
  close,
  success,
}: AppDrawerComponentProps<TeamMemberDrawerProps, TeamMemberSaveResult>) {
  return (
    <TeamMemberFormContent
      open={open}
      mode={props?.mode}
      member={props?.member}
      teamId={props?.teamId}
      defaultAllowLogin={props?.defaultAllowLogin}
      existingMembers={props?.existingMembers}
      departments={props?.departments}
      designations={props?.designations}
      branches={props?.branches}
      installedApps={props?.installedApps}
      onClose={close}
      onSuccess={(result) => success(result)}
    />
  );
}
