import { useEffect, useMemo, useState } from "react";
import {
  AlertCircleIcon,
  AtSign,
  CreditCard,
  KeyRound,
  MessageSquare,
  Search,
  Truck,
} from "lucide-react";
import { navigate, searchParams } from "xanix";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUserBranchWorkspace } from "@/hooks";
import {
  CHANNEL_CATEGORY_LABELS,
  INTEGRATION_CATEGORY_SINGULAR_LABELS,
  fetchOrgIntegrations,
  getIntegrationsByCategory,
  integrationHref,
  integrationsCatalogHref,
  normalizeIntegrationType,
  type ConnectedChannelConfig,
  type ConnectedProviderConfig,
} from "@/lib/integrationRegistry";
import type {
  ChannelSubCategory,
  IntegrationCategory,
} from "@/types/integration";

type CatalogViewMeta = {
  title: string;
  description: (orgName: string) => string;
  searchPlaceholder: string;
  emptyTitle: string;
  EmptyIcon: typeof MessageSquare;
};

const DEFAULT_INTEGRATION_TYPE: IntegrationCategory = "channel";

const CATALOG_VIEW_META: Record<IntegrationCategory, CatalogViewMeta> = {
  channel: {
    title: "Channels",
    description: (orgName) =>
      `Connect social media, messaging apps, website chat, and your PBX phone system for ${orgName}.`,
    searchPlaceholder: "Search channels...",
    emptyTitle: "No matching channels",
    EmptyIcon: MessageSquare,
  },
  "payment-gateway": {
    title: "Payment Gateways",
    description: (orgName) =>
      `Connect payment gateways and checkout providers for ${orgName}.`,
    searchPlaceholder: "Search payment gateways...",
    emptyTitle: "No payment gateways found",
    EmptyIcon: CreditCard,
  },
  courier: {
    title: "Couriers & Shipping",
    description: (orgName) =>
      `Connect shipping carriers and delivery partners for ${orgName}.`,
    searchPlaceholder: "Search couriers...",
    emptyTitle: "No couriers found",
    EmptyIcon: Truck,
  },
};

export default function OrganizationIntegrationsSettingsPage() {
  const workspace = useUserBranchWorkspace();
  const rawType = searchParams().get("type");
  const parsedType = normalizeIntegrationType(rawType);
  const activeType: IntegrationCategory =
    parsedType ?? DEFAULT_INTEGRATION_TYPE;

  const [subTab, setSubTab] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [connectedChannels, setConnectedChannels] = useState<
    Record<string, ConnectedChannelConfig>
  >({});
  const [connectedPayments, setConnectedPayments] = useState<
    Record<string, ConnectedProviderConfig>
  >({});
  const [connectedCouriers, setConnectedCouriers] = useState<
    Record<string, ConnectedProviderConfig>
  >({});

  const orgId = workspace?.org.id ?? 0;
  const orgOid = workspace?.org.oid ?? "";
  const branchBid = workspace?.branch.bid ?? "";

  useEffect(() => {
    if (!orgOid || !branchBid) return;
    const expectedHref = integrationsCatalogHref(orgOid, branchBid, activeType);

    if (!parsedType) {
      navigate(expectedHref);
      return;
    }

    // Xanix client navigation calls history.pushState(null, "", ctx.pathname),
    // which strips ?type=... from the address bar; restore it cleanly after navigation.
    const syncAddressBar = () => {
      const dataPath =
        (window as unknown as { __XANIX_DATA__?: { path?: string } })
          .__XANIX_DATA__?.path ?? "";
      const resolvedUrl = dataPath
        ? new URL(dataPath, window.location.origin)
        : null;
      const resolvedType =
        normalizeIntegrationType(resolvedUrl?.searchParams.get("type")) ??
        activeType;
      const target = `${integrationsCatalogHref(orgOid, branchBid, resolvedType)}${window.location.hash}`;
      const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (current !== target) {
        window.history.replaceState(null, "", target);
      }
    };

    syncAddressBar();
    const timer = window.setTimeout(syncAddressBar, 0);
    const onRefresh = () => window.setTimeout(syncAddressBar, 0);
    window.addEventListener("xanix:react:page-refresh", onRefresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("xanix:react:page-refresh", onRefresh);
    };
  }, [orgOid, branchBid, parsedType, activeType]);

  useEffect(() => {
    setSubTab("all");
    setQuery("");
  }, [activeType]);

  useEffect(() => {
    if (!orgId) return;
    let cancelled = false;
    fetchOrgIntegrations(orgId, activeType)
      .then(({ channels, providers }) => {
        if (cancelled) return;
        if (activeType === "channel") {
          setConnectedChannels(channels);
        } else if (activeType === "payment-gateway") {
          setConnectedPayments(providers);
        } else {
          setConnectedCouriers(providers);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [orgId, activeType]);

  const itemsForType = useMemo(
    () => getIntegrationsByCategory(activeType),
    [activeType],
  );

  const isConnected = (id: string) => {
    if (activeType === "channel") return Boolean(connectedChannels[id]);
    if (activeType === "payment-gateway") return Boolean(connectedPayments[id]);
    return Boolean(connectedCouriers[id]);
  };

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return itemsForType.filter((item) => {
      if (activeType === "channel" && subTab !== "all") {
        if (item.subCategory !== (subTab as ChannelSubCategory)) return false;
      } else if (activeType !== "channel" && subTab === "connected") {
        if (!isConnected(item.id)) return false;
      }

      if (!needle) return true;
      return (
        item.name.toLowerCase().includes(needle) ||
        item.description.toLowerCase().includes(needle) ||
        (item.regionLabel ?? "").toLowerCase().includes(needle)
      );
    });
  }, [
    itemsForType,
    activeType,
    subTab,
    query,
    connectedChannels,
    connectedPayments,
    connectedCouriers,
  ]);

  if (!workspace) return null;
  const { org, branch } = workspace;

  const viewMeta = CATALOG_VIEW_META[activeType];
  const EmptyIcon = viewMeta.EmptyIcon;

  if (!org.isOwner) {
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertDescription>
          Only the organization owner can configure{" "}
          {viewMeta.title.toLowerCase()}.
        </AlertDescription>
      </Alert>
    );
  }

  const connectedCount = itemsForType.filter((item) =>
    isConnected(item.id),
  ).length;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-lg font-semibold tracking-tight">
            {viewMeta.title}
          </h2>
          <p className="text-sm text-muted-foreground">
            {viewMeta.description(org.name)}
          </p>
        </div>
        <Badge variant="secondary">{connectedCount} connected</Badge>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {activeType === "channel" ? (
          <Tabs value={subTab} onValueChange={setSubTab}>
            <TabsList variant="line">
              <TabsTrigger value="all" className="px-3">
                All
              </TabsTrigger>
              {(
                Object.entries(CHANNEL_CATEGORY_LABELS) as Array<
                  [ChannelSubCategory, string]
                >
              ).map(([key, label]) => (
                <TabsTrigger key={key} value={key} className="px-3">
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        ) : (
          <Tabs value={subTab} onValueChange={setSubTab}>
            <TabsList variant="line">
              <TabsTrigger value="all" className="px-3">
                All
              </TabsTrigger>
              <TabsTrigger value="connected" className="px-3">
                Connected
              </TabsTrigger>
            </TabsList>
          </Tabs>
        )}

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder={viewMeta.searchPlaceholder}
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
              <EmptyIcon />
            </EmptyMedia>
            <EmptyTitle>{viewMeta.emptyTitle}</EmptyTitle>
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
            const channelEntry =
              item.category === "channel"
                ? (connectedChannels[item.id] ?? null)
                : null;
            const providerEntry =
              item.category === "payment-gateway"
                ? (connectedPayments[item.id] ?? null)
                : item.category === "courier"
                  ? (connectedCouriers[item.id] ?? null)
                  : null;
            const connected = Boolean(channelEntry || providerEntry);
            const detailHref = integrationHref(org.oid, branch.bid, item);

            const footerLabel =
              item.category === "channel" && item.subCategory
                ? CHANNEL_CATEGORY_LABELS[item.subCategory]
                : (item.regionLabel ??
                  INTEGRATION_CATEGORY_SINGULAR_LABELS[item.category]);

            return (
              <Card
                key={item.id}
                size="sm"
                className="flex flex-col justify-between shadow-none"
                style={{
                  backgroundImage: `radial-gradient(100% 85% at 100% 0%, ${item.glowColor} 0%, transparent 65%)`,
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

                {channelEntry && (
                  <CardContent className="pt-0">
                    <div className="flex items-center gap-1.5 truncate rounded-md border bg-muted/30 px-2.5 py-1.5 text-xs text-muted-foreground">
                      <AtSign className="size-3 shrink-0" />
                      <span className="truncate font-mono">
                        {channelEntry.identifier}
                      </span>
                    </div>
                  </CardContent>
                )}

                {providerEntry && (
                  <CardContent className="pt-0">
                    <div className="flex items-center gap-1.5 truncate rounded-md border bg-muted/30 px-2.5 py-1.5 text-xs text-muted-foreground">
                      <KeyRound className="size-3 shrink-0" />
                      <span className="truncate font-mono">
                        {providerEntry.sandbox ? "Sandbox · " : ""}
                        {providerEntry.apiKey}
                      </span>
                    </div>
                  </CardContent>
                )}

                <CardFooter className="justify-between border-t">
                  <span className="text-xs text-muted-foreground">
                    {footerLabel}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant={connected ? "secondary" : "outline"}
                    className="h-7 px-2.5 text-xs"
                    onClick={() => navigate(detailHref)}
                  >
                    {connected ? "Configure" : "Connect"}
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
