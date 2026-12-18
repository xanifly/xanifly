import { useEffect, useState } from "react";
import { AlertCircleIcon, Loader2, Trash2 } from "lucide-react";
import { xv } from "xanv";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { WorkspaceBranch } from "@/hooks";
import type { ConnectedIntegrationConfig } from "@/lib/integrationRegistry";
import { IntegrationBranchSelect } from "@/partials/user/settings/IntegrationBranchSelect";
import type { IntegrationConfig } from "@/types/integration";

type ChannelConfigFormProps = {
  channel: IntegrationConfig;
  existing: ConnectedIntegrationConfig | null;
  branches: WorkspaceBranch[];
  defaultBranchId: string;
  onSave: (entry: ConnectedIntegrationConfig) => void | Promise<void>;
  onDisconnect: (connectionId: number) => void | Promise<void>;
  onCancelEdit?: () => void;
};

export const pbxSchema = xv.object({
  label: xv.string().min(1),
  host: xv.string().min(3),
  port: xv.string().min(1),
  username: xv.string().min(1),
  password: xv.string().min(1),
});

export const genericChannelSchema = xv.object({
  label: xv.string().min(1),
  identifier: xv.string().min(1),
});

export function getChannelFieldLabels(channelId: string) {
  const identifierLabel =
    channelId === "whatsapp"
      ? "Phone Number / WhatsApp ID"
      : channelId === "facebook"
        ? "Facebook Page ID or URL"
        : channelId === "instagram"
          ? "Instagram Handle (@username)"
          : channelId === "tiktok"
            ? "TikTok Business Account"
            : channelId === "telegram"
              ? "Telegram Bot Username (@bot)"
              : channelId === "email"
                ? "Support Email Address"
                : channelId === "live_chat"
                  ? "Website Domain"
                  : "Webhook Endpoint URL";

  const identifierPlaceholder =
    channelId === "email"
      ? "support@yourcompany.com"
      : channelId === "live_chat"
        ? "https://yourstore.com"
        : "Enter account or ID";

  const secretLabel =
    channelId === "telegram"
      ? "Bot Token"
      : channelId === "email"
        ? "SMTP / App Password"
        : channelId === "live_chat"
          ? "Widget Title (optional)"
          : "Access Token / Secret";

  const secretPlaceholder =
    channelId === "live_chat"
      ? "Chat with our team"
      : "Paste token or credential";

  return {
    identifierLabel,
    identifierPlaceholder,
    secretLabel,
    secretPlaceholder,
  };
}

export function ChannelConfigForm({
  channel,
  existing,
  branches,
  defaultBranchId,
  onSave,
  onDisconnect,
  onCancelEdit,
}: ChannelConfigFormProps) {
  const [label, setLabel] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [secret, setSecret] = useState("");
  const [sipHost, setSipHost] = useState("");
  const [sipPort, setSipPort] = useState("5060");
  const [sipTransport, setSipTransport] = useState("UDP");
  const [sipUsername, setSipUsername] = useState("");
  const [sipPassword, setSipPassword] = useState("");
  const [callerId, setCallerId] = useState("");
  const [branchId, setBranchId] = useState(defaultBranchId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    setLabel(existing?.label ?? channel.name);
    setIdentifier(existing?.identifier ?? "");
    setSecret(existing?.config.secret ?? "");
    setSipHost(existing?.config.host ?? "");
    setSipPort(existing?.config.port ?? "5060");
    setSipTransport(existing?.config.transport ?? "UDP");
    setSipUsername(existing?.config.username ?? "");
    setSipPassword(existing?.config.password ?? "");
    setCallerId(existing?.config.callerId ?? "");
    setBranchId(existing?.branchId || defaultBranchId);
  }, [channel.id, existing, defaultBranchId]);

  const isPbx = channel.id === "pbx";
  const {
    identifierLabel,
    identifierPlaceholder,
    secretLabel,
    secretPlaceholder,
  } = getChannelFieldLabels(channel.id);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (isPbx) {
        const parsed = pbxSchema.parse({
          label: label.trim(),
          host: sipHost.trim(),
          port: sipPort.trim(),
          username: sipUsername.trim(),
          password: sipPassword.trim(),
        })!;

        await onSave({
          id: existing?.id,
          integrationId: channel.id,
          label: parsed.label,
          identifier: callerId.trim()
            ? `${callerId.trim()} · ${parsed.host}`
            : `${parsed.username}@${parsed.host}`,
          branchId,
          config: {
            host: parsed.host,
            port: parsed.port,
            transport: sipTransport,
            username: parsed.username,
            password: parsed.password,
            callerId: callerId.trim(),
          },
        });
      } else {
        const parsed = genericChannelSchema.parse({
          label: label.trim(),
          identifier: identifier.trim(),
        })!;

        await onSave({
          id: existing?.id,
          integrationId: channel.id,
          label: parsed.label,
          identifier: parsed.identifier,
          branchId,
          config: {
            secret: secret.trim(),
          },
        });
      }
      if (!existing) {
        setLabel(channel.name);
        setIdentifier("");
        setSecret("");
        setSipHost("");
        setSipPort("5060");
        setSipTransport("UDP");
        setSipUsername("");
        setSipPassword("");
        setCallerId("");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save channel settings",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <Card className="shadow-none">
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <CardTitle>
              {existing
                ? `Edit ${existing.label}`
                : `Add ${channel.name} Connection`}
            </CardTitle>
            <CardDescription>
              Enter your credentials and choose how conversations or calls route
              to your workspace.
            </CardDescription>
          </div>
          {existing && onCancelEdit && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onCancelEdit}
            >
              Add new
            </Button>
          )}
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {error && (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="channel-display-label">Channel label</Label>
              <Input
                id="channel-display-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder={channel.name}
                required
              />
            </div>

            <IntegrationBranchSelect
              label="Route to branch"
              value={branchId}
              onChange={setBranchId}
              branches={branches}
            />
          </div>

          {isPbx ? (
            <>
              <div className="grid gap-3 sm:grid-cols-[1fr_110px_120px]">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="pbx-host">SIP Server / Domain</Label>
                  <Input
                    id="pbx-host"
                    value={sipHost}
                    onChange={(e) => setSipHost(e.target.value)}
                    placeholder="pbx.yourcompany.com"
                    required
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="pbx-port">Port</Label>
                  <Input
                    id="pbx-port"
                    value={sipPort}
                    onChange={(e) => setSipPort(e.target.value)}
                    placeholder="5060"
                    required
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Transport</Label>
                  <Select
                    value={sipTransport}
                    onValueChange={(v) => v && setSipTransport(v)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>{sipTransport}</SelectValue>
                    </SelectTrigger>
                    <SelectContent className="shadow-none">
                      <SelectItem value="UDP">UDP</SelectItem>
                      <SelectItem value="TCP">TCP</SelectItem>
                      <SelectItem value="TLS">TLS</SelectItem>
                      <SelectItem value="WSS">WSS</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="pbx-username">Extension / SIP User</Label>
                  <Input
                    id="pbx-username"
                    value={sipUsername}
                    onChange={(e) => setSipUsername(e.target.value)}
                    placeholder="e.g. 1001"
                    required
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="pbx-password">SIP Password / Secret</Label>
                  <Input
                    id="pbx-password"
                    type="password"
                    value={sipPassword}
                    onChange={(e) => setSipPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="pbx-did">Caller ID / DID (optional)</Label>
                  <Input
                    id="pbx-did"
                    value={callerId}
                    onChange={(e) => setCallerId(e.target.value)}
                    placeholder="+1 555 010 0199"
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="channel-identifier">{identifierLabel}</Label>
                <Input
                  id="channel-identifier"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={identifierPlaceholder}
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="channel-secret">{secretLabel}</Label>
                <Input
                  id="channel-secret"
                  type={channel.id === "live_chat" ? "text" : "password"}
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  placeholder={secretPlaceholder}
                />
              </div>
            </div>
          )}
        </CardContent>

        <CardFooter className="justify-between border-t">
          {existing?.id ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              className="text-destructive hover:text-destructive"
              onClick={async () => {
                if (!existing.id) return;
                setError(null);
                setBusy(true);
                try {
                  await onDisconnect(existing.id);
                } catch (err) {
                  setError(
                    err instanceof Error
                      ? err.message
                      : "Could not disconnect channel",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Trash2 data-icon="inline-start" />
              Disconnect
            </Button>
          ) : (
            <span />
          )}
          <Button type="submit" disabled={busy}>
            {busy && (
              <Loader2 data-icon="inline-start" className="animate-spin" />
            )}
            {existing ? "Save Changes" : "Connect Channel"}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
