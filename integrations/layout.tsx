import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertCircleIcon,
  ArrowLeft,
  Loader2,
  Radio,
  Trash2,
} from "lucide-react";
import { navigate, pathname } from "xanix";
import { xv } from "xanv";
import { Auth } from "@/auth/session";
import { IntegrationLogo } from "@/components/brand/IntegrationLogo";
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

  const [channelMap, setChannelMap] = useState<
    Record<string, ConnectedChannelConfig>
  >({});
  const [providerMap, setProviderMap] = useState<
    Record<string, ConnectedProviderConfig>
  >({});

  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [extraValue, setExtraValue] = useState("");
  const [sandbox, setSandbox] = useState(false);
  const [saving, setSaving] = useState(false);
  const [starting, setStarting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const orgId = workspace?.org.id ?? 0;

  useEffect(() => {
    setFormError(null);
    setStarting(false);
  }, [activeSlug]);

  useEffect(() => {
    if (!orgId || !integration) return;
    let cancelled = false;
    fetchOrgIntegrations(orgId, integration.category)
      .then(({ channels, providers }) => {
        if (cancelled) return;
        if (integration.category === "channel") {
          setChannelMap(channels);
        } else {
          setProviderMap(providers);
          const existing = providers[integration.id];
          setApiKey(existing?.apiKey ?? "");
          setApiSecret(existing?.apiSecret ?? "");
          setExtraValue(existing?.extraValue ?? "");
          setSandbox(existing?.sandbox ?? false);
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

  const existingChannel =
    integration?.category === "channel"
      ? (channelMap[integration.id] ?? null)
      : null;
  const existingProvider =
    integration && integration.category !== "channel"
      ? (providerMap[integration.id] ?? null)
      : null;
  const isConnected = Boolean(existingChannel || existingProvider);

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
    await saveChannelIntegration(org.id, entry, user?.id);
    setChannelMap((prev) => ({ ...prev, [entry.channelId]: entry }));
    toast.add({
      title: `${entry.label} is now connected and active.`,
      type: "success",
    });
  };

  const handleDisconnectChannel = async (targetId: string) => {
    if (!integration) return;
    await disconnectOrgIntegration(org.id, targetId);
    setChannelMap((prev) => {
      const next = { ...prev };
      delete next[targetId];
      return next;
    });
    toast.add({ title: `${integration.name} disconnected.`, type: "success" });
  };

  const handleSaveProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!integration || integration.category === "channel") return;
    setFormError(null);
    setSaving(true);
    try {
      const parsed = providerSchema.parse({ apiKey: apiKey.trim() })!;
      const entry: ConnectedProviderConfig = {
        id: integration.id,
        apiKey: parsed.apiKey,
        apiSecret: apiSecret.trim(),
        extraValue: extraValue.trim() || undefined,
        sandbox: Boolean(integration.supportsSandbox && sandbox),
        connectedAt:
          providerMap[integration.id]?.connectedAt ??
          new Date().toISOString(),
      };
      await saveProviderIntegration(
        org.id,
        integration.category,
        entry,
        user?.id,
      );
      setProviderMap((prev) => ({ ...prev, [integration.id]: entry }));
      toast.add({
        title: `${integration.name} settings saved.`,
        type: "success",
      });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Could not save settings",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDisconnectProvider = async () => {
    if (!integration || integration.category === "channel") return;
    setSaving(true);
    try {
      await disconnectOrgIntegration(org.id, integration.id);
      setProviderMap((prev) => {
        const next = { ...prev };
        delete next[integration.id];
        return next;
      });
      setApiKey("");
      setApiSecret("");
      setExtraValue("");
      setSandbox(false);
      toast.add({ title: `${integration.name} disconnected.`, type: "success" });
    } catch (err) {
      toast.add({
        title:
          err instanceof Error
            ? err.message
            : `Could not disconnect ${integration.name}.`,
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const categoryLabel = integration
    ? integration.category === "channel" && integration.subCategory
      ? CHANNEL_CATEGORY_LABELS[integration.subCategory]
      : (integration.regionLabel ??
        INTEGRATION_CATEGORY_SINGULAR_LABELS[integration.category])
    : "";

  const statusText = existingChannel
    ? `Active on ${existingChannel.identifier}`
    : existingProvider
      ? existingProvider.sandbox
        ? `Sandbox · ${existingProvider.apiKey}`
        : `Connected · ${existingProvider.apiKey}`
      : "Not connected yet";

  const webhookEndpoint = integration
    ? typeof window !== "undefined"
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
                        <Badge variant="secondary">Connected</Badge>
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
                {isConnected ? (
                  <>
                    <Button type="button" size="sm" onClick={scrollToConfig}>
                      Configure
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        integration.category === "channel"
                          ? handleDisconnectChannel(integration.id)
                          : handleDisconnectProvider()
                      }
                    >
                      Disconnect
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    disabled={starting}
                    onClick={handleGetStarted}
                  >
                    {starting && (
                      <Loader2
                        data-icon="inline-start"
                        className="animate-spin"
                      />
                    )}
                    Get started
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Integration Documentation / README */}
          <Card className="shadow-none">
            <CardContent className="pt-6">{children}</CardContent>
          </Card>

          {/* Configuration Section */}
          <div id="integration-configuration" className="scroll-mt-36">
            {integration.category === "channel" ? (
              <ChannelConfigForm
                channel={integration}
                existing={existingChannel}
                branches={branches}
                defaultBranchId={String(branch.id)}
                onSave={handleSaveChannel}
                onDisconnect={handleDisconnectChannel}
              />
            ) : (
              <form onSubmit={handleSaveProvider}>
                <Card className="shadow-none">
                  <CardHeader>
                    <CardTitle className="text-base">
                      {existingProvider
                        ? `Configure ${integration.name}`
                        : `Connect ${integration.name}`}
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

                  <CardFooter className="justify-between border-t">
                    {existingProvider ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        onClick={handleDisconnectProvider}
                      >
                        <Trash2 data-icon="inline-start" />
                        Disconnect
                      </Button>
                    ) : (
                      <span />
                    )}
                    <Button type="submit" disabled={saving}>
                      {saving && (
                        <Loader2
                          data-icon="inline-start"
                          className="animate-spin"
                        />
                      )}
                      {existingProvider ? "Save Changes" : "Connect Integration"}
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
        </>
      )}
    </div>
  );
}
