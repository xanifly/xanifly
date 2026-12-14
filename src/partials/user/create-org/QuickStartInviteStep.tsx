import { useState } from "react";
import { Loader2, Mail, Trash2, UserPlus } from "lucide-react";
import { xv } from "xanv";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { OrganizationInvitationModel } from "../../../../xansql/main";

export type QuickStartInviteItem = {
  id: number;
  email: string | null;
  phone: string | null;
  permissions: string[];
  expiresAt: string;
};

const inviteSchema = xv.object({
  contact: xv.string().min(3),
});

function randomHex64(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

type QuickStartInviteStepProps = {
  orgId: number;
  orgName: string;
  branchId: number;
  branchName: string;
  inviterId: number;
  inviterName: string;
  defaultAppPermissions: string[];
  invites: QuickStartInviteItem[];
  onReload: () => Promise<void>;
  onError: (message: string | null) => void;
};

export function QuickStartInviteStep({
  orgId,
  orgName,
  branchId,
  branchName,
  inviterId,
  inviterName,
  defaultAppPermissions,
  invites,
  onReload,
  onError,
}: QuickStartInviteStepProps) {
  const [contact, setContact] = useState("");
  const [accessLevel, setAccessLevel] = useState<"full" | "apps">("apps");
  const [sending, setSending] = useState(false);
  const [revokingId, setRevokingId] = useState<number | null>(null);

  const handleSendInvite = async () => {
    onError(null);
    setSending(true);
    try {
      const parsed = inviteSchema.parse({ contact: contact.trim() })!;
      const isEmail = parsed.contact.includes("@");
      const cleanEmail = isEmail ? parsed.contact.toLowerCase() : null;
      const cleanPhone = !isEmail ? parsed.contact : null;

      if (cleanEmail) {
        xv.string().email().parse(cleanEmail);
      }

      const duplicate = invites.some((inv) =>
        cleanEmail
          ? inv.email?.toLowerCase() === cleanEmail
          : inv.phone === cleanPhone,
      );
      if (duplicate) {
        throw new Error("An invitation has already been sent to this contact.");
      }

      const permissions =
        accessLevel === "full"
          ? ["*"]
          : defaultAppPermissions.length > 0
            ? defaultAppPermissions
            : ["*"];

      await OrganizationInvitationModel.create({
        data: {
          organization: orgId,
          branch: branchId,
          invitedBy: inviterId,
          email: cleanEmail,
          phone: cleanPhone,
          permissions,
          token: randomHex64(),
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
            organizationName: orgName,
            branchName,
            inviterName,
            acceptUrl:
              typeof window !== "undefined"
                ? window.location.origin
                : "https://xanifly.com",
          }),
        }).catch(() => {});
      }

      setContact("");
      await onReload();
    } catch (err) {
      onError(
        err instanceof Error ? err.message : "Could not send invitation",
      );
    } finally {
      setSending(false);
    }
  };

  const handleRevoke = async (inviteId: number) => {
    onError(null);
    setRevokingId(inviteId);
    try {
      await OrganizationInvitationModel.delete({ where: { id: inviteId } });
      await onReload();
    } catch (err) {
      onError(
        err instanceof Error ? err.message : "Could not revoke invitation",
      );
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="size-4 text-muted-foreground" />
            Invite Team Members
          </CardTitle>
          <CardDescription>
            Invite colleagues to {branchName}. You can manage roles and send
            more invites anytime in Team Settings.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_180px_auto] sm:items-end">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="qs-invite-contact">Email or phone</Label>
              <Input
                id="qs-invite-contact"
                placeholder="teammate@company.com or +8801..."
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (contact.trim() && !sending) {
                      void handleSendInvite();
                    }
                  }
                }}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Access</Label>
              <Select
                value={accessLevel}
                onValueChange={(v) =>
                  v && setAccessLevel(v as "full" | "apps")
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {accessLevel === "full" ? "Full access" : "Installed apps"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="shadow-none">
                  <SelectItem value="apps">Installed apps</SelectItem>
                  <SelectItem value="full">Full access</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button
              type="button"
              onClick={handleSendInvite}
              disabled={sending || !contact.trim()}
            >
              {sending && (
                <Loader2 data-icon="inline-start" className="animate-spin" />
              )}
              Send invite
            </Button>
          </div>
        </CardContent>
      </Card>

      {invites.length > 0 && (
        <ItemGroup>
          {invites.map((inv) => (
            <Item key={inv.id} variant="outline" className="bg-card">
              <ItemMedia variant="icon">
                <Mail className="size-4" />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>{inv.email ?? inv.phone}</ItemTitle>
                <ItemDescription>
                  Branch: {branchName}
                </ItemDescription>
              </ItemContent>
              <ItemActions>
                <Badge variant="secondary">
                  {inv.permissions.includes("*")
                    ? "Full access"
                    : `${inv.permissions.length} app${inv.permissions.length === 1 ? "" : "s"}`}
                </Badge>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={revokingId === inv.id}
                  onClick={() => handleRevoke(inv.id)}
                  aria-label="Revoke invitation"
                >
                  {revokingId === inv.id ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="size-3.5 text-muted-foreground" />
                  )}
                </Button>
              </ItemActions>
            </Item>
          ))}
        </ItemGroup>
      )}
    </div>
  );
}
