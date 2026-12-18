import { useEffect, useMemo, useState } from "react";
import {
  AlertCircleIcon,
  Loader2,
  Plug,
  Search,
} from "lucide-react";
import { navigate } from "xanix";
import { IntegrationLogo } from "@/components/brand/IntegrationLogo";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { useUserBranchWorkspace } from "@/hooks";
import {
  disconnectOrgIntegration,
  fetchOrgIntegrations,
  getIntegrationCategoryLabel,
  getIntegrationCategoryTabs,
  getRegisteredIntegrations,
  integrationHref,
  type ConnectedIntegrationConfig,
} from "@/lib/integrationRegistry";
import type { IntegrationConfig } from "@/types/integration";
import { normalizeCategoryKey } from "@/lib/utils";

export default function OrganizationIntegrationsSettingsPage() {
  const workspace = useUserBranchWorkspace();
  const [subTab, setSubTab] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [connections, setConnections] = useState<ConnectedIntegrationConfig[]>(
    [],
  );
  const [disconnectTarget, setDisconnectTarget] = useState<{
    integration: IntegrationConfig;
    connections: ConnectedIntegrationConfig[];
  } | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);

  const orgId = workspace?.org.id ?? 0;

  useEffect(() => {
    if (!orgId) return;
    let cancelled = false;
    fetchOrgIntegrations(orgId)
      .then((rows) => {
        if (!cancelled) setConnections(rows);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [orgId]);

  const connectionsByIntegration = useMemo(() => {
    const map = new Map<string, ConnectedIntegrationConfig[]>();
    for (const item of connections) {
      const list = map.get(item.integrationId) ?? [];
      list.push(item);
      map.set(item.integrationId, list);
    }
    return map;
  }, [connections]);

  const hasConnected = connections.length > 0;

  useEffect(() => {
    if (!hasConnected && subTab === "connected") {
      setSubTab("all");
    }
  }, [hasConnected, subTab]);

  const allIntegrations = useMemo(() => getRegisteredIntegrations(), []);
  const categoryTabs = useMemo(
    () => getIntegrationCategoryTabs(allIntegrations),
    [allIntegrations],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return allIntegrations.filter((item) => {
      if (subTab === "connected") {
        if ((connectionsByIntegration.get(item.id)?.length ?? 0) === 0) {
          return false;
        }
      } else if (subTab !== "all") {
        if (normalizeCategoryKey(item.category) !== subTab) {
          return false;
        }
      }
      if (!needle) return true;
      return (
        item.name.toLowerCase().includes(needle) ||
        item.description.toLowerCase().includes(needle) ||
        getIntegrationCategoryLabel(item.category)
          .toLowerCase()
          .includes(needle)
      );
    });
  }, [allIntegrations, subTab, query, connectionsByIntegration]);

  const handleConfirmDisconnect = async () => {
    if (!disconnectTarget || !workspace) return;
    setDisconnecting(true);
    try {
      const idsToRemove = disconnectTarget.connections
        .map((c) => c.id)
        .filter((id): id is number => typeof id === "number" && id > 0);
      for (const id of idsToRemove) {
        await disconnectOrgIntegration(id);
      }
      const removedSet = new Set(idsToRemove);
      setConnections((prev) =>
        prev.filter((item) => !item.id || !removedSet.has(item.id)),
      );
      toast.add({
        title: `${disconnectTarget.integration.name} disconnected.`,
        type: "success",
      });
      setDisconnectTarget(null);
    } catch (err) {
      toast.add({
        title:
          err instanceof Error
            ? err.message
            : `Failed to disconnect ${disconnectTarget.integration.name}.`,
        type: "error",
      });
    } finally {
      setDisconnecting(false);
    }
  };

  if (!workspace) return null;
  const { org, branch } = workspace;

  if (!org.isOwner) {
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertDescription>
          Only the organization owner can configure integrations.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-lg font-semibold tracking-tight">Integrations</h2>
          <p className="text-sm text-muted-foreground">
            Connect external apps, channels, and services for {org.name}.
          </p>
        </div>
        <Badge variant="secondary">{connections.length} connected</Badge>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={subTab} onValueChange={setSubTab}>
          <TabsList variant="line" className="flex-wrap">
            {hasConnected && (
              <TabsTrigger value="connected" className="px-3">
                Connected
              </TabsTrigger>
            )}
            <TabsTrigger value="all" className="px-3">
              All
            </TabsTrigger>
            {categoryTabs.map((cat) => (
              <TabsTrigger key={cat.key} value={cat.key} className="px-3">
                {cat.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search integrations..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-8"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <Empty className="border bg-card py-12">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Plug />
            </EmptyMedia>
            <EmptyTitle>No integrations found</EmptyTitle>
            <EmptyDescription>
              {query.trim()
                ? `No results matched "${query.trim()}".`
                : "No integrations match the selected filter."}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSubTab("all");
                setQuery("");
              }}
            >
              Reset filters
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const itemConnections = connectionsByIntegration.get(item.id) ?? [];
            const connected = itemConnections.length > 0;
            const detailHref = integrationHref(org.oid, branch.bid, item);

            return (
              <Card
                key={item.id}
                size="sm"
                onClick={() => navigate(detailHref)}
                className="flex cursor-pointer flex-col justify-between shadow-none transition-colors hover:border-foreground/25"
                style={{
                  backgroundImage: `radial-gradient(100% 85% at 100% 0%, color-mix(in srgb, ${item.color} 16%, transparent) 0%, transparent 65%)`,
                }}
              >
                <CardHeader className="flex flex-row items-start justify-between gap-4">
                  <div className="flex min-w-0 flex-col gap-1">
                    <CardTitle className="text-base">{item.name}</CardTitle>
                    <CardDescription className="line-clamp-3">
                      {item.description}
                    </CardDescription>
                  </div>
                  <IntegrationLogo
                    integration={item}
                    className="size-10 shrink-0"
                  />
                </CardHeader>

                <CardFooter className="justify-between border-t">
                  <div className="flex items-center gap-1.5">
                    <Badge variant="outline" className="text-[11px] font-normal">
                      {getIntegrationCategoryLabel(item.category)}
                    </Badge>
                    {connected && (
                      <Badge variant="success" className="text-[11px]">
                        Connected
                      </Badge>
                    )}
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={connected ? "secondary" : "outline"}
                    className="h-7 px-2.5 text-xs"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (connected) {
                        setDisconnectTarget({
                          integration: item,
                          connections: itemConnections,
                        });
                      } else {
                        navigate(detailHref);
                      }
                    }}
                  >
                    {connected ? "Disconnect" : "Connect"}
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog
        open={Boolean(disconnectTarget)}
        onOpenChange={(open) => {
          if (!open && !disconnecting) setDisconnectTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md shadow-none">
          {disconnectTarget && (
            <>
              <DialogHeader>
                <DialogTitle>
                  Disconnect {disconnectTarget.integration.name}?
                </DialogTitle>
                <DialogDescription>
                  This will remove{" "}
                  {disconnectTarget.connections.length === 1
                    ? "the saved connection"
                    : `all ${disconnectTarget.connections.length} saved connections`}{" "}
                  and disconnect {disconnectTarget.integration.name} from{" "}
                  {org.name}. You can reconnect anytime later.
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
                  disabled={disconnecting}
                  onClick={() => void handleConfirmDisconnect()}
                >
                  {disconnecting && (
                    <Loader2 data-icon="inline-start" className="animate-spin" />
                  )}
                  Disconnect
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
