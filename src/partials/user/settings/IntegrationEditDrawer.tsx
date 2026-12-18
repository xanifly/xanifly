import { useEffect, useState } from "react";
import { AlertCircleIcon, Loader2, Trash2, Upload } from "lucide-react";
import { xv } from "xanv";
import { IntegrationLogo } from "@/components/brand/IntegrationLogo";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import type { WorkspaceBranch } from "@/hooks";
import type {
  ConnectedChannelConfig,
  ConnectedProviderConfig,
} from "@/lib/integrationRegistry";
import {
  genericChannelSchema,
  getChannelFieldLabels,
  pbxSchema,
} from "@/partials/user/settings/ChannelConfigForm";
import { IntegrationBranchSelect } from "@/partials/user/settings/IntegrationBranchSelect";
import type { IntegrationConfig } from "@/types/integration";

const ALLOWED_LOGO_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
]);
const MAX_LOGO_BYTES = 2 * 1024 * 1024;

const providerEditSchema = xv.object({
  apiKey: xv.string().min(2),
});

export type EditableConnectionTarget =
  | { kind: "channel"; entry: ConnectedChannelConfig }
  | { kind: "provider"; entry: ConnectedProviderConfig };

type IntegrationEditDrawerProps = {
  open: boolean;
  integration: IntegrationConfig;
  target: EditableConnectionTarget | null;
  branches: WorkspaceBranch[];
  defaultBranchId: string;
  onOpenChange: (open: boolean) => void;
  onSaveChannel: (entry: ConnectedChannelConfig) => Promise<void>;
  onSaveProvider: (entry: ConnectedProviderConfig) => Promise<void>;
  onRequestDisconnect: (info: { id: number; label: string }) => void;
};

export function IntegrationEditDrawer({
  open,
  integration,
  target,
  branches,
  defaultBranchId,
  onOpenChange,
  onSaveChannel,
  onSaveProvider,
  onRequestDisconnect,
}: IntegrationEditDrawerProps) {
  const [label, setLabel] = useState("");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | undefined>(undefined);
  const [removeLogo, setRemoveLogo] = useState(false);

  // Channel fields
  const [branchId, setBranchId] = useState(defaultBranchId);
  const [identifier, setIdentifier] = useState("");
  const [secret, setSecret] = useState("");
  const [sipHost, setSipHost] = useState("");
  const [sipPort, setSipPort] = useState("5060");
  const [sipTransport, setSipTransport] = useState("UDP");
  const [sipUsername, setSipUsername] = useState("");
  const [sipPassword, setSipPassword] = useState("");
  const [callerId, setCallerId] = useState("");

  // Provider fields
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [extraValue, setExtraValue] = useState("");
  const [sandbox, setSandbox] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !target) return;
    setError(null);
    setLogoFile(null);
    setRemoveLogo(false);

    if (target.kind === "channel") {
      const { entry } = target;
      setLabel(entry.label || integration.name);
      setLogoPreview(entry.logo || entry.config.pictureUrl || undefined);
      setBranchId(entry.branchId || defaultBranchId);
      setIdentifier(entry.identifier ?? "");
      setSecret(entry.config.secret ?? "");
      setSipHost(entry.config.host ?? "");
      setSipPort(entry.config.port ?? "5060");
      setSipTransport(entry.config.transport ?? "UDP");
      setSipUsername(entry.config.username ?? "");
      setSipPassword(entry.config.password ?? "");
      setCallerId(entry.config.callerId ?? "");
    } else {
      const { entry } = target;
      setLabel(entry.label ?? "");
      setLogoPreview(entry.logo ?? undefined);
      setBranchId(entry.branchId || "all");
      setApiKey(entry.apiKey);
      setApiSecret(entry.apiSecret);
      setExtraValue(entry.extraValue ?? "");
      setSandbox(entry.sandbox);
    }
  }, [open, target, integration.name, defaultBranchId]);

  const handleLogoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    if (!ALLOWED_LOGO_TYPES.has(file.type)) {
      setError("Logo must be a PNG, JPEG, WebP, or SVG image.");
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setError("Logo image must be 2 MB or smaller.");
      return;
    }
    setLogoFile(file);
    setRemoveLogo(false);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setLogoPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    setLogoFile(null);
    setLogoPreview(undefined);
    setRemoveLogo(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!target) return;
    setError(null);
    setSaving(true);

    const nextLogoFile = logoFile
      ? logoFile
      : removeLogo
        ? null
        : undefined;

    try {
      if (target.kind === "channel") {
        if (integration.id === "pbx") {
          const parsed = pbxSchema.parse({
            label: label.trim(),
            host: sipHost.trim(),
            port: sipPort.trim(),
            username: sipUsername.trim(),
            password: sipPassword.trim(),
          })!;

          await onSaveChannel({
            id: target.entry.id,
            channelId: integration.id,
            label: parsed.label,
            logo: target.entry.logo,
            logoFile: nextLogoFile,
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

          const baseConfig = { ...target.entry.config };
          if (removeLogo) {
            delete baseConfig.pictureUrl;
          }
          if (integration.id === "facebook") {
            baseConfig.accessToken = secret.trim();
          }

          await onSaveChannel({
            id: target.entry.id,
            channelId: integration.id,
            label: parsed.label,
            logo: target.entry.logo,
            logoFile: nextLogoFile,
            identifier: parsed.identifier,
            branchId,
            config: {
              ...baseConfig,
              secret: secret.trim(),
            },
          });
        }
      } else {
        const parsed = providerEditSchema.parse({ apiKey: apiKey.trim() })!;
        await onSaveProvider({
          id: target.entry.id,
          integrationId: integration.id,
          label: label.trim() || undefined,
          logo: target.entry.logo,
          logoFile: nextLogoFile,
          branchId,
          apiKey: parsed.apiKey,
          apiSecret: apiSecret.trim(),
          extraValue: extraValue.trim() || undefined,
          sandbox: Boolean(integration.supportsSandbox && sandbox),
        });
      }

      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update connection.",
      );
    } finally {
      setSaving(false);
    }
  };

  const isPbx = integration.id === "pbx";
  const {
    identifierLabel,
    identifierPlaceholder,
    secretLabel,
    secretPlaceholder,
  } = getChannelFieldLabels(integration.id);

  const connectionId = target?.entry.id;
  const displayTitle =
    target?.kind === "channel"
      ? target.entry.label || integration.name
      : target?.entry.label || integration.name;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 p-0 sm:max-w-lg"
      >
        <SheetHeader className="border-b px-6 py-4">
          <SheetTitle>Edit {integration.name}</SheetTitle>
          <SheetDescription>
            Update the label, custom logo, and connection credentials for{" "}
            {displayTitle}.
          </SheetDescription>
        </SheetHeader>

        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 py-5">
            {error && (
              <Alert variant="destructive">
                <AlertCircleIcon />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {/* Custom Logo */}
            <div className="flex flex-wrap items-center gap-4 rounded-lg border p-3.5">
              <Avatar className="size-14 border">
                {logoPreview && (
                  <AvatarImage src={logoPreview} alt={displayTitle} />
                )}
                <AvatarFallback className="bg-transparent">
                  <IntegrationLogo
                    integration={integration}
                    className="size-9 shrink-0"
                  />
                </AvatarFallback>
              </Avatar>

              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Label
                    htmlFor="connection-logo-upload"
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-3 text-xs font-medium hover:bg-muted"
                  >
                    <Upload className="size-3.5" />
                    Upload custom logo
                  </Label>
                  <input
                    id="connection-logo-upload"
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={handleLogoFile}
                    className="hidden"
                  />
                  {logoPreview && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2.5 text-xs"
                      onClick={handleRemoveLogo}
                    >
                      Remove
                    </Button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  Optional custom icon (PNG, JPG, WebP, SVG up to 2MB).
                </p>
              </div>
            </div>

            {target?.kind === "channel" ? (
              <>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="drawer-channel-label">Channel label</Label>
                  <Input
                    id="drawer-channel-label"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder={integration.name}
                    required
                  />
                </div>

                <IntegrationBranchSelect
                  label="Route to branch"
                  value={branchId}
                  onChange={setBranchId}
                  branches={branches}
                />

                {isPbx ? (
                  <>
                    <div className="grid gap-3 sm:grid-cols-[1fr_100px_110px]">
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="drawer-pbx-host">
                          SIP Server / Domain
                        </Label>
                        <Input
                          id="drawer-pbx-host"
                          value={sipHost}
                          onChange={(e) => setSipHost(e.target.value)}
                          placeholder="pbx.yourcompany.com"
                          required
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="drawer-pbx-port">Port</Label>
                        <Input
                          id="drawer-pbx-port"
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

                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="drawer-pbx-username">
                        Extension / SIP User
                      </Label>
                      <Input
                        id="drawer-pbx-username"
                        value={sipUsername}
                        onChange={(e) => setSipUsername(e.target.value)}
                        placeholder="e.g. 1001"
                        required
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="drawer-pbx-password">
                        SIP Password / Secret
                      </Label>
                      <Input
                        id="drawer-pbx-password"
                        type="password"
                        value={sipPassword}
                        onChange={(e) => setSipPassword(e.target.value)}
                        placeholder="••••••••"
                        required
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="drawer-pbx-did">
                        Caller ID / DID (optional)
                      </Label>
                      <Input
                        id="drawer-pbx-did"
                        value={callerId}
                        onChange={(e) => setCallerId(e.target.value)}
                        placeholder="+1 555 010 0199"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="drawer-channel-identifier">
                        {identifierLabel}
                      </Label>
                      <Input
                        id="drawer-channel-identifier"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder={identifierPlaceholder}
                        required
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="drawer-channel-secret">
                        {secretLabel}
                      </Label>
                      <Input
                        id="drawer-channel-secret"
                        type={integration.id === "live_chat" ? "text" : "password"}
                        value={secret}
                        onChange={(e) => setSecret(e.target.value)}
                        placeholder={secretPlaceholder}
                      />
                    </div>
                  </>
                )}
              </>
            ) : (
              <>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="drawer-provider-label">
                    Account label (optional)
                  </Label>
                  <Input
                    id="drawer-provider-label"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder={`e.g. Main ${integration.name}`}
                  />
                </div>

                <IntegrationBranchSelect
                  label="Branch"
                  value={branchId}
                  onChange={setBranchId}
                  branches={branches}
                />

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="drawer-provider-key">
                    {integration.keyLabel ?? "API Key"}
                  </Label>
                  <Input
                    id="drawer-provider-key"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={integration.keyPlaceholder ?? "Enter key or ID"}
                    required
                  />
                </div>

                {integration.secretLabel && (
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="drawer-provider-secret">
                      {integration.secretLabel}
                    </Label>
                    <Input
                      id="drawer-provider-secret"
                      type="password"
                      value={apiSecret}
                      onChange={(e) => setApiSecret(e.target.value)}
                      placeholder="••••••••"
                    />
                  </div>
                )}

                {integration.extraLabel && (
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="drawer-provider-extra">
                      {integration.extraLabel}
                    </Label>
                    <Input
                      id="drawer-provider-extra"
                      value={extraValue}
                      onChange={(e) => setExtraValue(e.target.value)}
                      placeholder={integration.extraPlaceholder ?? "Optional"}
                    />
                  </div>
                )}

                {integration.supportsSandbox && (
                  <div className="flex items-center justify-between gap-4 rounded-lg border p-3.5">
                    <div className="flex flex-col gap-0.5">
                      <Label htmlFor="drawer-provider-sandbox">
                        Sandbox / Test mode
                      </Label>
                      <span className="text-xs text-muted-foreground">
                        Use staging credentials before going live.
                      </span>
                    </div>
                    <Switch
                      id="drawer-provider-sandbox"
                      checked={sandbox}
                      onCheckedChange={setSandbox}
                    />
                  </div>
                )}
              </>
            )}
          </div>

          <SheetFooter className="flex-row items-center justify-between gap-2 border-t px-6 py-4">
            {connectionId ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={saving}
                className="text-destructive hover:text-destructive"
                onClick={() =>
                  onRequestDisconnect({
                    id: connectionId,
                    label: displayTitle,
                  })
                }
              >
                <Trash2 data-icon="inline-start" />
                Disconnect
              </Button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && (
                  <Loader2 data-icon="inline-start" className="animate-spin" />
                )}
                Save Changes
              </Button>
            </div>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
