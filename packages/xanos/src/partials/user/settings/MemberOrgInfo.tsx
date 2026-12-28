import { useState } from "react";
import { Briefcase, Building2, AlertCircleIcon, AlertTriangle, Loader2, LogOut, MapPin } from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getSolutionDefinition } from "@/config/solutions";
import { setWorkspaceState, type WorkspaceOrg } from "@/hooks";
import { extractRelationId } from "@/lib/utils";
import {
  OrganizationTeamDepartmentModel,
  OrganizationTeamDesignationModel,
  OrganizationTeamModel,
  UserOrganizationModel,
  UserSessionModel,
} from "xanos/db";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

export function MemberOrgInfo({
  userId,
  org,
}: {
  userId: number;
  org: WorkspaceOrg;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const typeInfo = getSolutionDefinition(org.businessType);

  const roleInfoState = useSync(async () => {
    const membership = await UserOrganizationModel.findOne({
      where: { user: userId, organization: org.id },
      select: { id: true },
    });
    const memberId = Number((membership as any)?.id ?? 0);
    if (!memberId) return { department: null as string | null, designation: null as string | null };

    const team = (await OrganizationTeamModel.findOne({
      where: { member: memberId },
      select: { department: true, designation: true },
    })) as any;
    if (!team) return { department: null as string | null, designation: null as string | null };

    const depId = extractRelationId(team.department);
    const desId = extractRelationId(team.designation);
    const [dep, des] = await Promise.all([
      depId > 0
        ? OrganizationTeamDepartmentModel.findById(depId)
        : Promise.resolve(null),
      desId > 0
        ? OrganizationTeamDesignationModel.findById(desId)
        : Promise.resolve(null),
    ]);
    return {
      department: typeof (dep as any)?.name === "string" ? String((dep as any).name) : null,
      designation: typeof (des as any)?.title === "string" ? String((des as any).title) : null,
    };
  }, [userId, org.id]);

  const roleInfo = roleInfoState.data;

  const handleLeave = async () => {
    setLeaving(true);
    setError(null);
    try {
      await UserOrganizationModel.delete({
        where: { user: userId, organization: org.id },
      });

      const activeSession = await UserSessionModel.findOne({
        where: { user: userId, revokedAt: null },
        order: { id: "desc" },
      });
      if (activeSession && activeSession.activeOrganization === org.id) {
        await UserSessionModel.update({
          where: { id: activeSession.id },
          data: {
            activeOrganization: null,
            activeBranch: null,
          },
        });
      }

      setConfirmOpen(false);
      setWorkspaceState(null);
      navigate("/");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not leave organization",
      );
    } finally {
      setLeaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-lg font-semibold tracking-tight">
          Organization Information
        </h2>
        <p className="text-sm text-muted-foreground">
          Workspace details and your assigned access in {org.name}.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card className="shadow-none">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Avatar className="size-10 shrink-0 ring-1 ring-border/70">
                {org.logo && <AvatarImage src={org.logo} alt={org.name} />}
                <AvatarFallback className="bg-muted text-xs font-semibold">
                  {getInitials(org.name)}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col gap-0.5">
                <CardTitle className="flex items-center gap-2 text-base">
                  {org.name}
                </CardTitle>
                <CardDescription>
                  {typeInfo?.label ?? org.businessType} · {org.currency} ·{" "}
                  {org.timezone}
                </CardDescription>
              </div>
            </div>
            <Badge variant="outline" className="gap-1">
              <MapPin className="size-3" />
              {org.branchName}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-5">
          <div className="grid gap-3 text-sm sm:grid-cols-3">
            <div className="rounded-lg border bg-muted/25 p-3">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Building2 className="size-3" />
                Email
              </div>
              <div className="mt-1 truncate font-medium">
                {org.email ?? "—"}
              </div>
            </div>
            <div className="rounded-lg border bg-muted/25 p-3">
              <div className="text-xs text-muted-foreground">Phone</div>
              <div className="mt-1 truncate font-medium">
                {org.phone ?? "—"}
              </div>
            </div>
            <div className="rounded-lg border bg-muted/25 p-3">
              <div className="text-xs text-muted-foreground">Address</div>
              <div className="mt-1 truncate font-medium">
                {org.address ?? "—"}
              </div>
            </div>
          </div>

          {(roleInfo?.department || roleInfo?.designation) && (
            <div className="grid gap-3 border-t pt-4 text-sm sm:grid-cols-2">
              <div className="rounded-lg border bg-muted/25 p-3">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Briefcase className="size-3" />
                  Your Designation
                </div>
                <div className="mt-1 truncate font-medium">
                  {roleInfo.designation ?? "—"}
                </div>
              </div>
              <div className="rounded-lg border bg-muted/25 p-3">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Building2 className="size-3" />
                  Your Department
                </div>
                <div className="mt-1 truncate font-medium">
                  {roleInfo.department ?? "—"}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Danger Zone */}
      <Card className="border-destructive/40 shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="size-4" />
            Danger Zone
          </CardTitle>
          <CardDescription>
            Irreversible actions affecting your membership in this organization.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-medium">Leave this organization</span>
            <p className="text-xs text-muted-foreground">
              Remove your access to {org.name} and all assigned branches. You
              can only rejoin if invited again.
            </p>
          </div>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => setConfirmOpen(true)}
          >
            <LogOut data-icon="inline-start" />
            Leave Organization
          </Button>
        </CardContent>
      </Card>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-md shadow-none">
          <DialogHeader>
            <DialogTitle>Leave {org.name}?</DialogTitle>
            <DialogDescription>
              You will lose access to this organization and its branches unless
              invited again by an administrator.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={leaving}
              onClick={handleLeave}
            >
              {leaving && (
                <Loader2 data-icon="inline-start" className="animate-spin" />
              )}
              Confirm Leave
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
