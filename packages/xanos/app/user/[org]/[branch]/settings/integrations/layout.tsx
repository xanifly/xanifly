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
import { toast } from "@/components/ui/toast";
import { useUserBranchWorkspace } from "@/hooks";
import {
  disconnectOrgIntegration,
  fetchOrgIntegrations,
  findIntegration,
  getIntegrationCategoryLabel,
  integrationsCatalogHref,
  saveOrgIntegration,
  type ConnectedIntegrationConfig,
} from "@/lib/integrationRegistry";
import { FacebookPagePickerDrawer } from "@/partials/user/settings/FacebookPagePickerDrawer";
import { formatIntegrationBranchName } from "@/partials/user/settings/IntegrationBranchSelect";
import { IntegrationEditDrawer } from "@/partials/user/settings/IntegrationEditDrawer";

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

  const [connections, setConnections] = useState<ConnectedIntegrationConfig[]>(
    [],
  );
  const [editTarget, setEditTarget] =
    useState<ConnectedIntegrationConfig | null>(null);
  const [disconnectTarget, setDisconnectTarget] = useState<{
    id: number;
    label: string;
  } | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);

  const [fbOAuthKey, setFbOAuthKey] = useState<string | null>(null);
  const [fbOAuthError, setFbOAuthError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const orgId = workspace?.org.id ?? 0;

  useEffect(() => {
    setEditTarget(null);
    setDisconnectTarget(null);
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
      .then((rows) => {
        if (!cancelled) setConnections(rows);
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
  const catalogHref = integrationsCatalogHref(org.oid, branch.bid);
  const connectionsCount = connections.length;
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

  const handleSaveConnection = async (entry: ConnectedIntegrationConfig) => {
    const saved = await saveOrgIntegration(org.id, entry, user?.id);
    setConnections((prev) => {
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
        ? `${saved.label || integration?.name} updated.`
        : `${saved.label || integration?.name} connected.`,
      type: "success",
    });
  };

  const handleConfirmDisconnect = async () => {
    if (!disconnectTarget || !integration) return;
    setDisconnecting(true);
    try {
      await disconnectOrgIntegration(disconnectTarget.id);
      setConnections((prev) =>
        prev.filter((item) => item.id !== disconnectTarget.id),
      );
      if (editTarget?.id === disconnectTarget.id) {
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
    savedList: ConnectedIntegrationConfig[],
  ) => {
    setConnections((prev) => {
      const next = [...prev];
      for (const saved of savedList) {
        const idx = next.findIndex((item) => item.id === saved.id);
        if (idx >= 0) next[idx] = saved;
        else next.push(saved);
      }
      return next;
    });
  };

  const statusText = isConnected
    ? `${connectionsCount} active ${connectionsCount === 1 ? "connection" : "connections"}`
    : "Not connected yet";

  const webhookEndpoint = integration
    ? integration.id === "facebook"
      ? typeof window !== "undefined"
        ? `${window.location.origin}/api/webhooks/meta`
        : "/api/webhooks/meta"
      : typeof window !== "undefined"
        ? `${window.location.origin}/api/webhooks/${integration.id}/${org.oid}`
        : `/api/webhooks/${integration.id}/${org.oid}`
    : "";

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 gap-1.5 px-2 text-muted-foreground"
          onClick={() => navigate(catalogHref)}
        >
          <ArrowLeft className="size-3.5" />
          <span>Back to Integrations</span>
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
              onClick={() => navigate(catalogHref)}
            >
              <ArrowLeft data-icon="inline-start" />
              Back to Integrations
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
                    backgroundImage: `radial-gradient(110% 110% at 100% 0%, color-mix(in srgb, ${integration.color} 16%, transparent) 0%, transparent 70%)`,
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
                      <span>{getIntegrationCategoryLabel(integration.category)}</span>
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
                {connections.map((entry) => {
                  const branchName = formatIntegrationBranchName(
                    entry.branchId,
                    branches,
                  );
                  const avatarSrc = entry.logo || entry.config.pictureUrl;
                  return (
                    <div
                      key={entry.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar className="size-10 shrink-0 border">
                          {avatarSrc && (
                            <AvatarImage
                              src={avatarSrc}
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
                            <span className="text-sm font-medium">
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
                          {entry.identifier && (
                            <span className="truncate font-mono text-xs text-muted-foreground">
                              {entry.identifier}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setEditTarget(entry)}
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
            onSave={handleSaveConnection}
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
