import { useState } from "react";
import {
  Activity,
  AlertCircleIcon,
  Bell,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react";
import { useSync } from "xansync";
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
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useUserBranchWorkspace } from "@/hooks";
import { AuditLogModel } from "../../../../../../xansql/main";

export default function OrganizationActivitySettingsPage() {
  const workspace = useUserBranchWorkspace();
  const [notifyLowBalance, setNotifyLowBalance] = useState(true);
  const [notifyTeamJoin, setNotifyTeamJoin] = useState(true);
  const [weeklyDigest, setWeeklyDigest] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const orgId = workspace?.org.id ?? 0;

  const { data: logs, isLoading: logsLoading } = useSync(async () => {
    if (!orgId) return [];
    const rows = await AuditLogModel.find({
      where: { organization: orgId },
      select: {
        id: true,
        action: true,
        entity: true,
        entityId: true,
        createdAt: true,
        user: { id: true, name: true, email: true },
        branch: { id: true, name: true },
      },
      order: { id: "desc" },
      limit: { take: 25, skip: 0 },
    });
    return rows as any[];
  }, [orgId]);

  if (!workspace) return null;
  const { org } = workspace;

  if (!org.isOwner) {
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertDescription>
          Only the organization owner can view audit activity logs.
        </AlertDescription>
      </Alert>
    );
  }

  const logList = logs ?? [];

  return (
    <div className="flex flex-col gap-6">
      {savedMsg && (
        <Alert>
          <CheckCircle2 />
          <AlertDescription>{savedMsg}</AlertDescription>
        </Alert>
      )}

      {/* Alert Preferences */}
      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="size-4 text-muted-foreground" />
            Alert &amp; Notification Preferences
          </CardTitle>
          <CardDescription>
            Choose which workspace events trigger email and in-app alerts.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-4 rounded-lg border p-3.5">
            <div className="flex flex-col gap-0.5">
              <Label htmlFor="pref-low-balance">Low wallet balance alerts</Label>
              <span className="text-xs text-muted-foreground">
                Send an alert when your prepaid wallet crosses the threshold.
              </span>
            </div>
            <Switch
              id="pref-low-balance"
              checked={notifyLowBalance}
              onCheckedChange={setNotifyLowBalance}
            />
          </div>

          <div className="flex items-center justify-between gap-4 rounded-lg border p-3.5">
            <div className="flex flex-col gap-0.5">
              <Label htmlFor="pref-team-join">Team invitation updates</Label>
              <span className="text-xs text-muted-foreground">
                Notify owners when invited teammates join or leave {org.name}.
              </span>
            </div>
            <Switch
              id="pref-team-join"
              checked={notifyTeamJoin}
              onCheckedChange={setNotifyTeamJoin}
            />
          </div>

          <div className="flex items-center justify-between gap-4 rounded-lg border p-3.5">
            <div className="flex flex-col gap-0.5">
              <Label htmlFor="pref-weekly-digest">Weekly activity digest</Label>
              <span className="text-xs text-muted-foreground">
                Receive a weekly summary of branch operations and usage spend.
              </span>
            </div>
            <Switch
              id="pref-weekly-digest"
              checked={weeklyDigest}
              onCheckedChange={setWeeklyDigest}
            />
          </div>
        </CardContent>
        <CardFooter className="justify-end border-t py-3">
          <Button
            type="button"
            onClick={() => setSavedMsg("Notification preferences saved.")}
          >
            Save Preferences
          </Button>
        </CardFooter>
      </Card>

      {/* Audit Logs */}
      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-muted-foreground" />
            Audit Log
          </CardTitle>
          <CardDescription>
            Security and configuration events recorded inside {org.name}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {logsLoading ? (
            <div className="flex flex-col gap-2">
              {[0, 1, 2].map((idx) => (
                <Skeleton key={idx} className="h-10 w-full rounded-md" />
              ))}
            </div>
          ) : logList.length === 0 ? (
            <Empty className="border py-8">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Activity />
                </EmptyMedia>
                <EmptyTitle>No audit events yet</EmptyTitle>
                <EmptyDescription>
                  Changes to branches, permissions, apps, and organization
                  settings will appear here.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Actor</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Resource</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead className="text-right">Time</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logList.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="font-medium">
                      {entry.user?.name ?? entry.user?.email ?? "System"}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono">
                        {entry.action}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {entry.entity}
                      {entry.entityId ? ` #${entry.entityId}` : ""}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {entry.branch?.name ?? "Organization"}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {new Date(entry.createdAt).toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
