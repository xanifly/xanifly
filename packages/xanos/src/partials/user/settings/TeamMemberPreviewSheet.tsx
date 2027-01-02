import { Mail, Pencil, Phone, ShieldCheck } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetTitle,
} from "@/components/ui/sheet";
import type { UnifiedTeamMemberRow } from "./TeamMemberFormSheet";

function getInitials(name: string): string {
  const parts = (name || "U").trim().split(/\s+/);
  return (
    parts
      .slice(0, 2)
      .map((p) => p[0] ?? "")
      .join("")
      .toUpperCase() || "U"
  );
}

function formatDate(raw: unknown): string | null {
  if (!raw) return null;
  const d = new Date(String(raw));
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatLabel(raw: unknown): string {
  return String(raw ?? "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

const STATUS_STYLE: Record<
  UnifiedTeamMemberRow["status"],
  { label: string; dot: string; text: string; bg: string }
> = {
  active: {
    label: "Active",
    dot: "bg-emerald-500",
    text: "text-emerald-700 dark:text-emerald-400",
    bg: "bg-emerald-500/10",
  },
  on_leave: {
    label: "On Leave",
    dot: "bg-amber-500",
    text: "text-amber-700 dark:text-amber-400",
    bg: "bg-amber-500/10",
  },
  inactive: {
    label: "Inactive",
    dot: "bg-zinc-400",
    text: "text-muted-foreground",
    bg: "bg-muted",
  },
  suspended: {
    label: "Suspended",
    dot: "bg-rose-500",
    text: "text-rose-700 dark:text-rose-400",
    bg: "bg-rose-500/10",
  },
  terminated: {
    label: "Terminated",
    dot: "bg-rose-500",
    text: "text-rose-700 dark:text-rose-400",
    bg: "bg-rose-500/10",
  },
};

function Field({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string | null | undefined;
  mono?: boolean;
}) {
  return (
    <div className="min-w-0 space-y-1">
      <div className="text-[11px] font-medium text-muted-foreground">
        {label}
      </div>
      <div
        className={`break-words text-sm text-foreground ${
          mono ? "font-mono text-xs" : "font-medium"
        }`}
      >
        {value || <span className="font-normal text-muted-foreground">—</span>}
      </div>
    </div>
  );
}

export function TeamMemberPreviewSheet({
  open,
  onOpenChange,
  member,
  onEdit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  member: UnifiedTeamMemberRow | null;
  onEdit: (member: UnifiedTeamMemberRow) => void;
}) {
  const team = member?.team ?? {};
  const statusMeta = member
    ? (STATUS_STYLE[member.status] ?? {
        label: formatLabel(member.status),
        dot: "bg-zinc-400",
        text: "text-muted-foreground",
        bg: "bg-muted",
      })
    : null;

  const permissionsByApp = new Map<string, number>();
  for (const perm of member?.permissions ?? []) {
    const appId = String(perm).split(":")[0] || "other";
    permissionsByApp.set(appId, (permissionsByApp.get(appId) ?? 0) + 1);
  }
  const permGroups = Array.from(permissionsByApp.entries()).sort((a, b) =>
    a[0].localeCompare(b[0]),
  );

  const address = [team.presentAddress, team.city].filter(Boolean).join(", ");
  const joinedLabel = formatDate(team.joiningDate ?? member?.joinedAt);
  const dobLabel = formatDate(team.dateOfBirth);
  const emergencyContact = [
    team.emergencyContactName,
    team.emergencyContactPhone,
  ]
    .filter(Boolean)
    .join(" · ");

  const hasPersonalInfo = Boolean(
    team.gender || team.bloodGroup || dobLabel || address || emergencyContact,
  );

  // Keep <Sheet> always mounted so Base UI slide-in animation plays on very first open
  return (
    <Sheet open={open && Boolean(member)} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 p-0 sm:max-w-[440px]"
      >
        {member && statusMeta && (
          <>
            {/* Profile Hero */}
            <div className="border-b bg-muted/25 px-6 pt-6 pb-5">
              <div className="flex items-start gap-4 pr-8">
                <Avatar className="size-14 shrink-0 rounded-full border-2 border-background shadow-sm">
                  {member.avatar && (
                    <AvatarImage src={member.avatar} alt={member.name} />
                  )}
                  <AvatarFallback className="bg-primary/10 text-base font-semibold text-primary">
                    {getInitials(member.name)}
                  </AvatarFallback>
                </Avatar>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <SheetTitle className="truncate text-lg font-semibold leading-tight tracking-tight">
                    {member.name}
                  </SheetTitle>
                  <p className="truncate text-xs text-muted-foreground">
                    {[member.designationTitle, member.departmentName]
                      .filter(Boolean)
                      .join(" · ") || member.branchName}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${statusMeta.bg} ${statusMeta.text}`}
                    >
                      <span
                        className={`size-1.5 rounded-full ${statusMeta.dot}`}
                      />
                      {statusMeta.label}
                    </span>
                    <Badge
                      variant="outline"
                      className="rounded-full text-[11px] font-normal"
                    >
                      {member.isOwner
                        ? "Owner"
                        : member.hasLogin
                          ? "Login Access"
                          : "Staff Only"}
                    </Badge>
                  </div>
                </div>
              </div>

              {(member.email || member.phone) && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {member.email && (
                    <a
                      href={`mailto:${member.email}`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                    >
                      <Mail className="size-3.5 text-muted-foreground" />
                      Email
                    </a>
                  )}
                  {member.phone && (
                    <a
                      href={`tel:${member.phone}`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                    >
                      <Phone className="size-3.5 text-muted-foreground" />
                      Call
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* Body */}
            <ScrollArea className="min-h-0 flex-1">
              <div className="divide-y">
                {/* Contact */}
                <section className="space-y-3.5 px-6 py-5">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Contact
                  </h3>
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <Field label="Email Address" value={member.email} />
                    <Field label="Phone Number" value={member.phone} />
                  </div>
                </section>

                {/* Employment */}
                <section className="space-y-3.5 px-6 py-5">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Organization
                  </h3>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-4">
                    <Field label="Branch" value={member.branchName} />
                    <Field
                      label="Department"
                      value={member.departmentName}
                    />
                    <Field
                      label="Designation"
                      value={member.designationTitle}
                    />
                    <Field
                      label="Employee Code"
                      value={
                        team.employeeCode ? String(team.employeeCode) : null
                      }
                      mono
                    />
                    <Field
                      label="Employment Type"
                      value={
                        team.employmentType
                          ? formatLabel(team.employmentType)
                          : null
                      }
                    />
                    <Field label="Joined" value={joinedLabel} />
                  </div>
                </section>

                {/* Personal */}
                {hasPersonalInfo && (
                  <section className="space-y-3.5 px-6 py-5">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Personal
                    </h3>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-4">
                      {team.gender && (
                        <Field
                          label="Gender"
                          value={formatLabel(team.gender)}
                        />
                      )}
                      {team.bloodGroup && (
                        <Field
                          label="Blood Group"
                          value={String(team.bloodGroup)}
                        />
                      )}
                      {dobLabel && (
                        <Field label="Date of Birth" value={dobLabel} />
                      )}
                      {emergencyContact && (
                        <Field
                          label="Emergency Contact"
                          value={emergencyContact}
                        />
                      )}
                    </div>
                    {address && <Field label="Address" value={address} />}
                  </section>
                )}

                {/* Access & Permissions */}
                <section className="space-y-3 px-6 py-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <ShieldCheck className="size-3.5" />
                      Access &amp; Permissions
                    </h3>
                    {member.hasLogin && !member.isOwner && (
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {member.permissions.length} total
                      </span>
                    )}
                  </div>

                  {member.isOwner ? (
                    <p className="text-sm text-muted-foreground">
                      Unrestricted access to all organization apps and settings.
                    </p>
                  ) : !member.hasLogin ? (
                    <p className="text-sm text-muted-foreground">
                      This staff profile does not have dashboard login access.
                    </p>
                  ) : permGroups.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No app permissions assigned yet.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {permGroups.map(([appId, count]) => (
                        <span
                          key={appId}
                          className="inline-flex items-center gap-1.5 rounded-md border bg-muted/40 px-2.5 py-1 text-xs font-medium capitalize text-foreground"
                        >
                          {appId}
                          <span className="font-mono text-[10px] font-normal text-muted-foreground">
                            {count}
                          </span>
                        </span>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </ScrollArea>

            {/* Footer */}
            <SheetFooter className="flex-row items-center justify-end gap-2 border-t bg-background px-6 py-3.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenChange(false)}
              >
                Close
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  onOpenChange(false);
                  onEdit(member);
                }}
              >
                <Pencil className="mr-1.5 size-3.5" />
                Edit Profile
              </Button>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
