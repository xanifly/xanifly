import { useState } from "react";
import {
  AlertCircleIcon,
  CheckCircle2,
  KeyRound,
  Laptop,
  Loader2,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useSync } from "xansync";
import { xv } from "xanv";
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
import { Input } from "@/components/ui/input";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Auth } from "@/auth/session";
import { UserModel, UserSessionModel } from "../../../../xansql/main";

const passwordSchema = xv.object({
  password: xv.string().min(6),
  confirmPassword: xv.string().min(6),
});

export default function AccountSecurityPage() {
  const user = Auth.data()!;

  const { data, isLoading, reload } = useSync(async () => {
    const [userRow, sessions] = await Promise.all([
      UserModel.findById(user.id),
      UserSessionModel.find({
        where: { user: user.id, revokedAt: null },
        select: {
          id: true,
          ipAddress: true,
          userAgent: true,
          lastActiveAt: true,
          createdAt: true,
          expiresAt: true,
          activeOrganization: { id: true, name: true },
          activeBranch: { id: true, name: true },
        },
        order: { id: "desc" },
      }),
    ]);
    return { userRow, sessions: sessions as any[] };
  }, [user.id]);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [revokingId, setRevokingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    setError(null);
    setSavedMsg(null);
    try {
      const parsed = passwordSchema.parse({ password, confirmPassword })!;
      if (parsed.password !== parsed.confirmPassword) {
        throw new Error("Passwords do not match");
      }

      await UserModel.update({
        where: { id: user.id },
        data: { password: parsed.password },
      });

      setPassword("");
      setConfirmPassword("");
      setSavedMsg("Account password updated.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update password",
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const handleRevokeSession = async (sessionId: number) => {
    setRevokingId(sessionId);
    setError(null);
    setSavedMsg(null);
    try {
      await UserSessionModel.update({
        where: { id: sessionId },
        data: { revokedAt: new Date() },
      });
      await reload();
      setSavedMsg("Session revoked.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to revoke session",
      );
    } finally {
      setRevokingId(null);
    }
  };

  const sessions = data?.sessions ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Security &amp; Sessions
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your verification status, account password, and active device
          sessions.
        </p>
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

      {/* Verification Status */}
      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-muted-foreground" />
            Verification Status
          </CardTitle>
          <CardDescription>
            Contact methods verified on your Xanifly account.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-center justify-between rounded-lg border px-3.5 py-2.5">
            <div className="min-w-0">
              <div className="text-xs text-muted-foreground">Email</div>
              <div className="truncate text-sm font-medium">
                {data?.userRow?.email ?? user.email ?? "Not set"}
              </div>
            </div>
            <Badge
              variant={
                data?.userRow?.emailVerifiedAt ? "secondary" : "outline"
              }
            >
              {data?.userRow?.emailVerifiedAt ? "Verified" : "Pending"}
            </Badge>
          </div>
          <div className="flex items-center justify-between rounded-lg border px-3.5 py-2.5">
            <div className="min-w-0">
              <div className="text-xs text-muted-foreground">Phone</div>
              <div className="truncate text-sm font-medium">
                {data?.userRow?.phone ?? user.phone ?? "Not set"}
              </div>
            </div>
            <Badge
              variant={
                data?.userRow?.phoneVerifiedAt ? "secondary" : "outline"
              }
            >
              {data?.userRow?.phoneVerifiedAt ? "Verified" : "Unverified"}
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* Password */}
      <form onSubmit={handleUpdatePassword}>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="size-4 text-muted-foreground" />
              Password
            </CardTitle>
            <CardDescription>
              Set or update a password so you can sign in with password in
              addition to OTP.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sec-password">New password</Label>
              <Input
                id="sec-password"
                type="password"
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sec-confirm">Confirm password</Label>
              <Input
                id="sec-confirm"
                type="password"
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
          </CardContent>
          <CardFooter className="justify-end border-t py-3">
            <Button type="submit" disabled={savingPassword}>
              {savingPassword && (
                <Loader2 data-icon="inline-start" className="animate-spin" />
              )}
              Update Password
            </Button>
          </CardFooter>
        </Card>
      </form>

      {/* Active Sessions */}
      <Card className="shadow-none">
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle className="flex items-center gap-2">
              <Laptop className="size-4 text-muted-foreground" />
              Active Sessions ({sessions.length})
            </CardTitle>
            <CardDescription>
              Devices and browser sessions currently signed in to your account.
            </CardDescription>
          </div>
          {sessions.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => Auth.logout()}
            >
              Sign out everywhere
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex flex-col gap-2">
              {[0, 1].map((idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-3 rounded-lg border p-3.5"
                >
                  <div className="flex items-center gap-3">
                    <Skeleton className="size-9 rounded-md" />
                    <div className="flex flex-col gap-1.5">
                      <Skeleton className="h-4 w-36" />
                      <Skeleton className="h-3 w-48" />
                    </div>
                  </div>
                  <Skeleton className="h-7 w-16 rounded-md" />
                </div>
              ))}
            </div>
          ) : sessions.length === 0 ? (
            <Empty className="border py-8">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Laptop />
                </EmptyMedia>
                <EmptyTitle>No tracked sessions</EmptyTitle>
                <EmptyDescription>
                  Session records will appear here when you log in.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ItemGroup>
              {sessions.map((s) => (
                <Item key={s.id} variant="outline">
                  <ItemMedia
                    variant="icon"
                    className="size-9 rounded-md border bg-muted"
                  >
                    <Laptop />
                  </ItemMedia>
                  <ItemContent className="min-w-0">
                    <ItemTitle className="flex flex-wrap items-center gap-2">
                      <span className="truncate">
                        {s.userAgent || "Web Browser Session"}
                      </span>
                      {s.activeOrganization?.name && (
                        <Badge variant="outline">
                          {s.activeOrganization.name}
                          {s.activeBranch?.name
                            ? ` · ${s.activeBranch.name}`
                            : ""}
                        </Badge>
                      )}
                    </ItemTitle>
                    <ItemDescription className="truncate text-xs">
                      {s.ipAddress ?? "IP not recorded"} · Active{" "}
                      {new Date(s.lastActiveAt ?? s.createdAt).toLocaleString()}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={revokingId === s.id}
                      onClick={() => handleRevokeSession(s.id)}
                    >
                      {revokingId === s.id ? (
                        <Loader2
                          data-icon="inline-start"
                          className="animate-spin"
                        />
                      ) : (
                        <Trash2 data-icon="inline-start" />
                      )}
                      Revoke
                    </Button>
                  </ItemActions>
                </Item>
              ))}
            </ItemGroup>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
