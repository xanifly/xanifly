import { useState } from "react";
import { AlertCircleIcon, Building2, Loader2, LogOut, MapPin, Shield } from "lucide-react";
import { navigate } from "xanix";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { BUSINESS_TYPES } from "@/config/businessApps";
import type { WorkspaceOrg } from "@/hooks";
import { UserOrganizationModel, UserSessionModel } from "../../../../xansql/main";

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

  const typeInfo =
    BUSINESS_TYPES[org.businessType as keyof typeof BUSINESS_TYPES];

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
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-lg font-semibold tracking-tight">
          Organization Information
        </h2>
        <p className="text-sm text-muted-foreground">
          Viewing workspace details for {org.name}. Contact the owner to make
          changes.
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
            <div className="flex flex-col gap-1">
              <CardTitle className="flex items-center gap-2 text-base">
                <Building2 className="size-4 text-muted-foreground" />
                {org.name}
              </CardTitle>
              <CardDescription>
                {typeInfo?.label ?? org.businessType} · {org.currency} ·{" "}
                {org.timezone}
              </CardDescription>
            </div>
            <Badge variant="outline" className="gap-1">
              <MapPin className="size-3" />
              {org.branchName}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-3 text-sm sm:grid-cols-3">
            <div className="rounded-md border bg-muted/30 p-3">
              <div className="text-xs text-muted-foreground">Email</div>
              <div className="mt-0.5 font-medium">{org.email ?? "—"}</div>
            </div>
            <div className="rounded-md border bg-muted/30 p-3">
              <div className="text-xs text-muted-foreground">Phone</div>
              <div className="mt-0.5 font-medium">{org.phone ?? "—"}</div>
            </div>
            <div className="rounded-md border bg-muted/30 p-3">
              <div className="text-xs text-muted-foreground">Address</div>
              <div className="mt-0.5 font-medium">{org.address ?? "—"}</div>
            </div>
          </div>

          <Separator />

          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5 text-sm font-medium">
              <Shield className="size-4 text-muted-foreground" />
              Your Assigned Permissions
            </div>
            <ScrollArea className="max-h-36">
              <div className="flex flex-wrap gap-1.5">
                {org.permissions.length === 0 ? (
                  <span className="text-sm text-muted-foreground">
                    No module permissions assigned yet.
                  </span>
                ) : (
                  org.permissions.map((p) => (
                    <Badge key={p} variant="secondary" className="font-mono">
                      {p}
                    </Badge>
                  ))
                )}
              </div>
            </ScrollArea>
          </div>
        </CardContent>

        <CardFooter className="justify-between border-t">
          <span className="text-sm text-muted-foreground">
            Need to leave this workspace?
          </span>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => setConfirmOpen(true)}
            className="gap-1.5"
          >
            <LogOut className="size-3.5" />
            Leave Organization
          </Button>
        </CardFooter>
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
              {leaving && <Loader2 className="size-4 animate-spin" />}
              Confirm Leave
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
