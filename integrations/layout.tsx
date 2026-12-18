import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertCircleIcon,
  ArrowLeft,
  Loader2,
  Pencil,
  Plus,
  Radio,
  Trash2,
} from "lucide-react";
import { navigate, pathname } from "xanix";
import { xv } from "xanv";
import { Auth } from "@/auth/session";
import { IntegrationLogo } from "@/components/brand/IntegrationLogo";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { useUserBranchWorkspace } from "@/hooks";
import {
  CHANNEL_CATEGORY_LABELS,
  INTEGRATION_CATEGORY_LABELS,
  INTEGRATION_CATEGORY_SINGULAR_LABELS,
  disconnectOrgIntegration,
  fetchOrgIntegrations,
  findIntegration,
  integrationsCatalogHref,
  saveChannelIntegration,
  saveProviderIntegration,
  type ConnectedChannelConfig,
  type ConnectedProviderConfig,
} from "@/lib/integrationRegistry";
import { ChannelConfigForm } from "@/partials/user/settings/ChannelConfigForm";
import { FacebookPagePickerDrawer } from "@/partials/user/settings/FacebookPagePickerDrawer";
import {
  IntegrationBranchSelect,
  formatIntegrationBranchName,
} from "@/partials/user/settings/IntegrationBranchSelect";
import {
  IntegrationEditDrawer,
  type EditableConnectionTarget,
} from "@/partials/user/settings/IntegrationEditDrawer";
import type { IntegrationCategory } from "@/types/integration";

const providerSchema = xv.object({
  apiKey: xv.string().min(2),
});

function catalogRouteForCategory(
  orgOid: string,
  branchBid: string,
  category?: IntegrationCategory,
): { href: string; label: string } {
  if (!category) {
    return {
      href: integrationsCatalogHref(orgOid, branchBid),
      label: "Integrations",
    };
  }
  return {
    href: integrationsCatalogHref(orgOid, branchBid, category),
    label: INTEGRATION_CATEGORY_LABELS[category],
  };
}

export default function IntegrationsLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = Auth.data();
  const workspace = useUserBranchWorkspace();
  const currentPath = pathname();
  const activeSlug = currentPath.segments[4] ?? "";
  const integration = useMemo(
    () => (activeSlug ? findIntegration(activeSlug) : null),
    [activeSlug],
  );

  const [channelList, setChannelList] = useState<ConnectedChannelConfig[]>([]);
  const [providerList, setProviderList] = useState<ConnectedProviderConfig[]>(
    [],
  );

  // Right edit drawer state
  const [editTarget, setEditTarget] = useState<EditableConnectionTarget | null>(
    null,
  );
  // Disconnect confirmation dialog state
  const [disconnectTarget, setDisconnectTarget] = useState<{
    id: number;
    label: string;
  } | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);

  // Facebook OAuth callback query state
  const [fbOAuthKey, setFbOAuthKey] = useState<string | null>(null);
  const [fbOAuthError, setFbOAuthError] = useState<string | null>(null);

  // New provider form state
  const [providerLabel, setProviderLabel] = useState("");
  const [providerBranchId, setProviderBranchId] = useState("all");
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [extraValue, setExtraValue] = useState("");
  const [sandbox, setSandbox] = useState(false);
  const [saving, setSaving] = useState(false);
  const [starting, setStarting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const orgId = workspace?.org.id ?? 0;

  const resetProviderForm = () => {
    setProviderLabel("");
    setProviderBranchId("all");
    setApiKey("");
    setApiSecret("");
    setExtraValue("");
    setSandbox(false);
    setFormError(null);
  };

  useEffect(() => {
    setEditTarget(null);
    setDisconnectTarget(null);
    resetProviderForm();
    setStarting(false);

    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const oauthParam = params.get("oauth");
    const errParam = params.get("fb_error");

    if (integration?.id === "facebook" && oauthParam) {
      setFbOAuthKey(oauthParam);
    } else {
      setFbOAuthKey(null);
    }

    if (errParam) {
      setFbOAuthError(errParam);
      params.delete("fb_error");
      const nextSearch = params.toString();
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash}`,
      );
    } else {
      setFbOAuthError(null);
    }
  }, [activeSlug, integration?.id]);

  useEffect(() => {
    if (!orgId || !integration) return;
    let cancelled = false;
    fetchOrgIntegrations(orgId, { integration: integration.id })
      .then(({ channels, providers }) => {
        if (cancelled) return;
        if (integration.category === "channel") {
          setChannelList(channels);
        } else {
          setProviderList(providers);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [orgId, integration]);

  if (!activeSlug) {
    return <>{children}</>;
  }

  if (!workspace) {
    return null;
  }

  const { org, branch, branches } = workspace;
  const backTarget = catalogRouteForCategory(
    org.oid,
    branch.bid,
    integration?.category,
  );

  const connectionsCount =
    integration?.category === "channel"
      ? channelList.length
      : providerList.length;
  const isConnected = connectionsCount > 0;

  const scrollToConfig = () => {
    document
      .getElementById("integration-configuration")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleGetStarted = async () => {
    if (!integration) return;

    setStarting(true);
    try {
      await integration.onGetStarted({
        integration,
        org: { id: org.id, oid: org.oid, name: org.name },
        branch: { id: branch.id, bid: branch.bid, name: branch.name },
        scrollToConfig,
        navigate,
      });
    } catch (err) {
      toast.add({
        title:
          err instanceof Error
            ? err.message
            : `Could not start ${integration.name} setup.`,
        type: "error",
      });
    } finally {
      setStarting(false);
    }
  };

  const handleSaveChannel = async (entry: ConnectedChannelConfig) => {
    const saved = await saveChannelIntegration(org.id, entry, user?.id);
    setChannelList((prev) => {
      const idx = prev.findIndex((item) => item.id === saved.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = saved;
        return next;
      }
      return [...prev, saved];
    });
    toast.add({
      title: entry.id
        ? `${saved.label} updated.`
        : `${saved.label} is now connected and active.`,
      type: "success",
    });
  };

  const handleSaveProvider = async (entry: ConnectedProviderConfig) => {
    if (!integration || integration.category === "channel") return;
    const saved = await saveProviderIntegration(
      org.id,
      integration.category,
      entry,
      user?.id,
    );
    setProviderList((prev) => {
      const idx = prev.findIndex((item) => item.id === saved.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = saved;
        return next;
      }
      return [...prev, saved];
    });
    toast.add({
      title: entry.id
        ? `${saved.label || integration.name} updated.`
        : `${integration.name} connected.`,
      type: "success",
    });
  };

  const handleCreateProviderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!integration || integration.category === "channel") return;
    setFormError(null);
    setSaving(true);
    try {
      const parsed = providerSchema.parse({ apiKey: apiKey.trim() })!;
      await handleSaveProvider({
        integrationId: integration.id,
        label: providerLabel.trim() || undefined,
        branchId: providerBranchId,
        apiKey: parsed.apiKey,
        apiSecret: apiSecret.trim(),
        extraValue: extraValue.trim() || undefined,
        sandbox: Boolean(integration.supportsSandbox && sandbox),
      });
      resetProviderForm();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Could not save settings",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDisconnect = async () => {
    if (!disconnectTarget || !integration) return;
    setDisconnecting(true);
    try {
      await disconnectOrgIntegration(disconnectTarget.id);
      if (integration.category === "channel") {
        setChannelList((prev) =>
          prev.filter((item) => item.id !== disconnectTarget.id),
        );
      } else {
        setProviderList((prev) =>
          prev.filter((item) => item.id !== disconnectTarget.id),
        );
      }
      if (editTarget?.entry.id === disconnectTarget.id) {
        setEditTarget(null);
      }
      toast.add({
        title: `${disconnectTarget.label} disconnected.`,
        type: "success",
      });
      setDisconnectTarget(null);
    } catch (err) {
      toast.add({
        title:
          err instanceof Error
            ? err.message
            : `Could not disconnect ${disconnectTarget.label}.`,
        type: "error",
      });
    } finally {
      setDisconnecting(false);
    }
  };

  const clearFbOAuthQuery = () => {
    setFbOAuthKey(null);
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.has("oauth")) {
      params.delete("oauth");
      const nextSearch = params.toString();
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash}`,
      );
    }
  };

  const handleFacebookPagesConnected = (
    connections: ConnectedChannelConfig[],
  ) => {
    setChannelList((prev) => {
      const next = [...prev];
      for (const saved of connections) {
        const idx = next.findIndex((item) => item.id === saved.id);
        if (idx >= 0) next[idx] = saved;
        else next.push(saved);
      }
      return next;
    });
  };

  const categoryLabel = integration
    ? integration.category === "channel" && integration.subCategory
      ? CHANNEL_CATEGORY_LABELS[integration.subCategory]
      : (integration.regionLabel ??
        INTEGRATION_CATEGORY_SINGULAR_LABELS[integration.category])
    : "";

  const statusText = isConnected
    ? `${connectionsCount} active ${connectionsCount === 1 ? "connection" : "connections"}`
    : "Not connected yet";

  const webhookEndpoint = integration
    ? integration.id === "facebook"
      ? typeof window !== "undefined"
        ? `${window.location.origin}/api/webhooks/meta`
        : "/api/webhooks/meta"
      : typeof window !== "undefined"
        ? `${window.location.origin}/api/webhooks/${integration.category}/${integration.slug}/${org.oid}`
        : `/api/webhooks/${integration.category}/${integration.slug}/${org.oid}`
    : "";

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 gap-1.5 px-2 text-muted-foreground"
          onClick={() => navigate(backTarget.href)}
        >
          <ArrowLeft className="size-3.5" />
          <span>Back to {backTarget.label}</span>
        </Button>
      </div>

      {!integration ? (
        <Empty className="border bg-card py-12">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Radio />
            </EmptyMedia>
            <EmptyTitle>Integration not found</EmptyTitle>
            <EmptyDescription>
              The requested integration could not be found.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate(backTarget.href)}
            >
              <ArrowLeft data-icon="inline-start" />
              Back to {backTarget.label}
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <>
          {/* Hero Header */}
          <div className="sticky top-0 z-20 -mx-1 border-b bg-background/95 px-1 py-3 backdrop-blur-md">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 flex-1 flex-col gap-4 sm:flex-row sm:items-start">
                <div
                  className="flex size-16 shrink-0 items-center justify-center rounded-2xl border bg-card sm:size-20"
                  style={{
                    backgroundImage: `radial-gradient(110% 110% at 100% 0%, ${integration.glowColor} 0%, transparent 70%)`,
                  }}
                >
                  <IntegrationLogo
                    integration={integration}
                    className="size-10 shrink-0 sm:size-12"
                  />
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h1 className="text-2xl font-semibold tracking-tight">
                        {integration.name}
                      </h1>
                      {isConnected && (
                        <Badge variant="secondary">
                          {connectionsCount} connected
                        </Badge>
                      )}
                      {integration.badge && (
                        <Badge variant="outline">{integration.badge}</Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span>
                        {
                          INTEGRATION_CATEGORY_SINGULAR_LABELS[
                            integration.category
                          ]
                        }
                      </span>
                      <span>·</span>
                      <span>{categoryLabel}</span>
                      <span>·</span>
                      <span className="truncate font-mono">{statusText}</span>
                    </div>
                  </div>

                  <p className="max-w-2xl text-sm text-muted-foreground">
                    {integration.description}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2 sm:pt-1">
                <Button
                  type="button"
                  size="sm"
                  disabled={starting}
                  onClick={() => void handleGetStarted()}
                >
                  {starting ? (
                    <Loader2
                      data-icon="inline-start"
                      className="animate-spin"
                    />
                  ) : isConnected ? (
                    <Plus data-icon="inline-start" />
                  ) : null}
                  {isConnected ? "Add connection" : "Get started"}
                </Button>
              </div>
            </div>
          </div>

          {/* Connected Instances */}
          {fbOAuthError && (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertDescription>{fbOAuthError}</AlertDescription>
            </Alert>
          )}

          {isConnected && (
            <Card className="shadow-none">
              <CardHeader>
                <CardTitle className="text-base">
                  Connected {integration.name} Accounts ({connectionsCount})
                </CardTitle>
                <CardDescription>
                  Manage multiple {integration.name} connections for {org.name}.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                {integration.category === "channel"
                  ? channelList.map((entry) => {
                      const branchName = formatIntegrationBranchName(
                        entry.branchId,
                        branches,
                      );
                      return (
                        <div
                          key={entry.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <Avatar className="size-10 shrink-0 border">
                              {(entry.logo || entry.config.pictureUrl) && (
                                <AvatarImage
                                  src={entry.logo || entry.config.pictureUrl}
                                  alt={entry.label}
                                />
                              )}
                              <AvatarFallback className="bg-transparent">
                                <IntegrationLogo
                                  integration={integration}
                                  className="size-6 shrink-0"
                                />
                              </AvatarFallback>
                            </Avatar>

                            <div className="flex min-w-0 flex-col gap-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-medium text-sm">
                                  {entry.label}
                                </span>
                                <Badge variant="outline" className="text-xs">
                                  {branchName}
                                </Badge>
                              </div>
                              <span className="truncate font-mono text-xs text-muted-foreground">
                                {entry.identifier}
                              </span>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                setEditTarget({ kind: "channel", entry })
                              }
                            >
                              <Pencil data-icon="inline-start" />
                              Edit
                            </Button>
                            {entry.id && (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="text-destructive hover:text-destructive"
                                onClick={() =>
                                  entry.id &&
                                  setDisconnectTarget({
                                    id: entry.id,
                                    label: entry.label || integration.name,
                                  })
                                }
                              >
                                <Trash2 data-icon="inline-start" />
                                Disconnect
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  : providerList.map((entry) => {
                      const branchName = formatIntegrationBranchName(
                        entry.branchId,
                        branches,
                      );
                      return (
                        <div
                          key={entry.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <Avatar className="size-10 shrink-0 border">
                              {entry.logo && (
                                <AvatarImage
                                  src={entry.logo}
                                  alt={entry.label || integration.name}
                                />
                              )}
                              <AvatarFallback className="bg-transparent">
                                <IntegrationLogo
                                  integration={integration}
                                  className="size-6 shrink-0"
                                />
                              </AvatarFallback>
                            </Avatar>

                            <div className="flex min-w-0 flex-col gap-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-medium text-sm">
                                  {entry.label || integration.name}
                                </span>
                                <Badge variant="outline" className="text-xs">
                                  {branchName}
                                </Badge>
                                {entry.sandbox && (
                                  <Badge variant="outline" className="text-xs">
                                    Sandbox
                                  </Badge>
                                )}
                              </div>
                              <span className="truncate font-mono text-xs text-muted-foreground">
                                {entry.apiKey}
                              </span>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                setEditTarget({ kind: "provider", entry })
                              }
                            >
                              <Pencil data-icon="inline-start" />
                              Edit
                            </Button>
                            {entry.id && (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="text-destructive hover:text-destructive"
                                onClick={() =>
                                  entry.id &&
                                  setDisconnectTarget({
                                    id: entry.id,
                                    label: entry.label || integration.name,
                                  })
                                }
                              >
                                <Trash2 data-icon="inline-start" />
                                Disconnect
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
              </CardContent>
            </Card>
          )}

          {/* Integration Documentation / README */}
          <Card className="shadow-none">
            <CardContent className="pt-6">{children}</CardContent>
          </Card>

          {/* Configuration Section (Add new connection) */}
          <div id="integration-configuration" className="scroll-mt-36">
            {integration.category === "channel" ? (
              <ChannelConfigForm
                channel={integration}
                existing={null}
                branches={branches}
                defaultBranchId={String(branch.id)}
                onSave={handleSaveChannel}
                onDisconnect={async () => {}}
              />
            ) : (
              <form onSubmit={handleCreateProviderSubmit}>
                <Card className="shadow-none">
                  <CardHeader>
                    <CardTitle className="text-base">
                      Add {integration.name} Connection
                    </CardTitle>
                    <CardDescription>
                      Save credentials for {org.name} to enable{" "}
                      {integration.name}.
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="flex flex-col gap-4">
                    {formError && (
                      <Alert variant="destructive">
                        <AlertCircleIcon />
                        <AlertDescription>{formError}</AlertDescription>
                      </Alert>
                    )}

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="integration-account-label">
                          Account label (optional)
                        </Label>
                        <Input
                          id="integration-account-label"
                          className="w-full"
                          value={providerLabel}
                          onChange={(e) => setProviderLabel(e.target.value)}
                          placeholder={`e.g. Main ${integration.name}`}
                        />
                      </div>

                      <IntegrationBranchSelect
                        label="Branch"
                        value={providerBranchId}
                        onChange={setProviderBranchId}
                        branches={branches}
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="integration-api-key">
                        {integration.keyLabel ?? "API Key"}
                      </Label>
                      <Input
                        id="integration-api-key"
                        className="w-full"
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        placeholder={
                          integration.keyPlaceholder ?? "Enter key or ID"
                        }
                        required
                      />
                    </div>

                    {integration.secretLabel && (
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="integration-api-secret">
                          {integration.secretLabel}
                        </Label>
                        <Input
                          id="integration-api-secret"
                          type="password"
                          className="w-full"
                          value={apiSecret}
                          onChange={(e) => setApiSecret(e.target.value)}
                          placeholder="••••••••"
                        />
                      </div>
                    )}

                    {integration.extraLabel && (
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="integration-extra-value">
                          {integration.extraLabel}
                        </Label>
                        <Input
                          id="integration-extra-value"
                          className="w-full"
                          value={extraValue}
                          onChange={(e) => setExtraValue(e.target.value)}
                          placeholder={integration.extraPlaceholder ?? "Optional"}
                        />
                      </div>
                    )}

                    {integration.supportsSandbox && (
                      <div className="flex items-center justify-between gap-4 rounded-lg border p-3.5">
                        <div className="flex flex-col gap-0.5">
                          <Label htmlFor="integration-sandbox">
                            Sandbox / Test mode
                          </Label>
                          <span className="text-xs text-muted-foreground">
                            Use staging credentials before going live.
                          </span>
                        </div>
                        <Switch
                          id="integration-sandbox"
                          checked={sandbox}
                          onCheckedChange={setSandbox}
                        />
                      </div>
                    )}
                  </CardContent>

                  <CardFooter className="justify-end border-t">
                    <Button type="submit" disabled={saving}>
                      {saving && (
                        <Loader2
                          data-icon="inline-start"
                          className="animate-spin"
                        />
                      )}
                      Connect Integration
                    </Button>
                  </CardFooter>
                </Card>
              </form>
            )}
          </div>

          {/* Webhook / Callback Endpoint */}
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle className="text-base">
                Webhook / Callback Endpoint
              </CardTitle>
              <CardDescription>
                Use this endpoint URL when configuring callbacks in your{" "}
                {integration.name} dashboard.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border bg-muted/40 px-3 py-2 font-mono text-xs break-all text-muted-foreground">
                {webhookEndpoint}
              </div>
            </CardContent>
          </Card>

          {/* Right Edit Drawer */}
          <IntegrationEditDrawer
            open={Boolean(editTarget)}
            integration={integration}
            target={editTarget}
            branches={branches}
            defaultBranchId={String(branch.id)}
            onOpenChange={(nextOpen) => {
              if (!nextOpen) setEditTarget(null);
            }}
            onSaveChannel={handleSaveChannel}
            onSaveProvider={handleSaveProvider}
            onRequestDisconnect={(info) => setDisconnectTarget(info)}
          />

          {/* Facebook Page Picker Drawer (OAuth callback) */}
          {integration.id === "facebook" && (
            <FacebookPagePickerDrawer
              oauthKey={fbOAuthKey}
              orgOid={org.oid}
              branches={branches}
              defaultBranchId={String(branch.id)}
              onClose={clearFbOAuthQuery}
              onConnected={handleFacebookPagesConnected}
            />
          )}

          {/* Disconnect Confirmation Alert Dialog */}
          <Dialog
            open={Boolean(disconnectTarget)}
            onOpenChange={(nextOpen) => {
              if (!nextOpen && !disconnecting) setDisconnectTarget(null);
            }}
          >
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Disconnect {disconnectTarget?.label}?</DialogTitle>
                <DialogDescription>
                  This will remove the saved credentials and disconnect{" "}
                  {disconnectTarget?.label} from {org.name}. You can reconnect
                  it anytime later.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={disconnecting}
                  onClick={() => setDisconnectTarget(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={disconnecting}
                  onClick={() => void handleConfirmDisconnect()}
                >
                  {disconnecting && (
                    <Loader2
                      data-icon="inline-start"
                      className="animate-spin"
                    />
                  )}
                  Disconnect
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  );
}
