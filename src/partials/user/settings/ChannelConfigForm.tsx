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
import { Switch } from "@/components/ui/switch";
import type { WorkspaceBranch } from "@/hooks";
import type { ConnectedChannelConfig } from "@/lib/integrationRegistry";
import type { IntegrationConfig } from "@/types/integration";

type ChannelConfigFormProps = {
  channel: IntegrationConfig;
  existing: ConnectedChannelConfig | null;
  branches: WorkspaceBranch[];
  defaultBranchId: string;
  onSave: (entry: ConnectedChannelConfig) => void | Promise<void>;
  onDisconnect: (channelId: string) => void | Promise<void>;
};

const pbxSchema = xv.object({
  label: xv.string().min(1),
  host: xv.string().min(3),
  port: xv.string().min(1),
  username: xv.string().min(1),
  password: xv.string().min(1),
});

const genericChannelSchema = xv.object({
  label: xv.string().min(1),
  identifier: xv.string().min(1),
});

export function ChannelConfigForm({
  channel,
  existing,
  branches,
  defaultBranchId,
  onSave,
  onDisconnect,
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
  const [aiEnabled, setAiEnabled] = useState(true);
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
    setAiEnabled(existing?.aiEnabled ?? true);
  }, [channel.id, existing, defaultBranchId]);

  const isPbx = channel.id === "pbx";
  const selectedBranchName =
    branches.find((b) => String(b.id) === branchId)?.name ?? "Main Branch";

  const identifierLabel =
    channel.id === "whatsapp"
      ? "Phone Number / WhatsApp ID"
      : channel.id === "facebook"
        ? "Facebook Page ID or URL"
          : channel.id === "instagram"
            ? "Instagram Handle (@username)"
            : channel.id === "tiktok"
              ? "TikTok Business Account"
              : channel.id === "telegram"
                ? "Telegram Bot Username (@bot)"
                : channel.id === "email"
                  ? "Support Email Address"
                  : channel.id === "live_chat"
                    ? "Website Domain"
                    : "Webhook Endpoint URL";

  const secretLabel =
    channel.id === "telegram"
      ? "Bot Token"
      : channel.id === "email"
        ? "SMTP / App Password"
        : channel.id === "live_chat"
          ? "Widget Title (optional)"
          : "Access Token / Secret";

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
          channelId: channel.id,
          label: parsed.label,
          identifier: callerId.trim()
            ? `${callerId.trim()} · ${parsed.host}`
            : `${parsed.username}@${parsed.host}`,
          branchId,
          aiEnabled,
          config: {
            host: parsed.host,
            port: parsed.port,
            transport: sipTransport,
            username: parsed.username,
            password: parsed.password,
            callerId: callerId.trim(),
          },
          connectedAt: existing?.connectedAt ?? new Date().toISOString(),
        });
      } else {
        const parsed = genericChannelSchema.parse({
          label: label.trim(),
          identifier: identifier.trim(),
        })!;

        await onSave({
          channelId: channel.id,
          label: parsed.label,
          identifier: parsed.identifier,
          branchId,
          aiEnabled,
          config: {
            secret: secret.trim(),
          },
          connectedAt: existing?.connectedAt ?? new Date().toISOString(),
        });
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
        <CardHeader>
          <CardTitle>
            {existing ? `${channel.name} Configuration` : `Connect ${channel.name}`}
          </CardTitle>
          <CardDescription>
            Enter your credentials and choose how conversations or calls route
            to your workspace.
          </CardDescription>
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

            <div className="flex flex-col gap-1.5">
              <Label>Route to branch</Label>
              <Select
                value={branchId}
                onValueChange={(v) => v && setBranchId(v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>{selectedBranchName}</SelectValue>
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
                  placeholder={
                    channel.id === "email"
                      ? "support@yourcompany.com"
                      : channel.id === "live_chat"
                        ? "https://yourstore.com"
                        : "Enter account or ID"
                  }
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
                  placeholder={
                    channel.id === "live_chat"
                      ? "Chat with our team"
                      : "Paste token or credential"
                  }
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-4 rounded-lg border p-3.5">
            <div className="flex flex-col gap-0.5">
              <Label htmlFor="channel-ai-toggle">
                {isPbx
                  ? "Enable AI Voice Assistant"
                  : "Enable AI Assistant replies"}
              </Label>
              <span className="text-xs text-muted-foreground">
                {isPbx
                  ? "Let your AI assistant answer or screen incoming PBX calls."
                  : "Allow your organization AI assistant to respond on this channel."}
              </span>
            </div>
            <Switch
              id="channel-ai-toggle"
              checked={aiEnabled}
              onCheckedChange={setAiEnabled}
            />
          </div>
        </CardContent>

        <CardFooter className="justify-between border-t">
          {existing ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              className="text-destructive hover:text-destructive"
              onClick={async () => {
                setError(null);
                setBusy(true);
                try {
                  await onDisconnect(channel.id);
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
