import { useEffect, useMemo, useState } from "react";
import { AlertCircleIcon, AtSign, MessageSquare, Search } from "lucide-react";
import { navigate } from "xanix";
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
import { orgBranchHref } from "@/lib/utils";
import {
  CHANNEL_CATEGORY_LABELS,
  CHANNELS_CATALOG,
  readConnectedChannels,
  type ChannelCategory,
  type ConnectedChannelConfig,
} from "@/partials/user/settings/channelsCatalog";

export default function OrganizationChannelsSettingsPage() {
  const workspace = useUserBranchWorkspace();
  const [tab, setTab] = useState<"all" | ChannelCategory>("all");
  const [query, setQuery] = useState("");
  const [connected, setConnected] = useState<
    Record<string, ConnectedChannelConfig>
  >({});

  const orgId = workspace?.org.id ?? 0;

  useEffect(() => {
    if (!orgId) return;
    setConnected(readConnectedChannels(orgId));
  }, [orgId]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return CHANNELS_CATALOG.filter((ch) => {
      if (tab !== "all" && ch.category !== tab) return false;
      if (!needle) return true;
      return (
        ch.name.toLowerCase().includes(needle) ||
        ch.description.toLowerCase().includes(needle)
      );
    });
  }, [tab, query]);

  if (!workspace) return null;
  const { org, branch } = workspace;

  if (!org.isOwner) {
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertDescription>
          Only the organization owner can connect or manage channels.
        </AlertDescription>
      </Alert>
    );
  }

  const connectedCount = Object.keys(connected).length;
  const channelsBaseHref = `${orgBranchHref(org.oid, branch.bid)}/settings/channels`;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-lg font-semibold tracking-tight">
            Channel Catalog
          </h2>
          <p className="text-sm text-muted-foreground">
            Connect social media, messaging apps, website chat, and your PBX
            phone system for {org.name}.
          </p>
        </div>
        <Badge variant="secondary">{connectedCount} connected</Badge>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as "all" | ChannelCategory)}
        >
          <TabsList variant="line">
            {(
              Object.entries(CHANNEL_CATEGORY_LABELS) as Array<
                ["all" | ChannelCategory, string]
              >
            ).map(([key, label]) => (
              <TabsTrigger key={key} value={key} className="px-3">
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search channels..."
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
              <MessageSquare />
            </EmptyMedia>
            <EmptyTitle>No matching channels</EmptyTitle>
            <EmptyDescription>
              No channels matched &ldquo;{query.trim()}&rdquo;.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setTab("all");
                setQuery("");
              }}
            >
              Reset filters
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((ch) => {
            const Logo = ch.Logo;
            const entry = connected[ch.id] ?? null;
            const detailHref = `${channelsBaseHref}/${encodeURIComponent(ch.id)}`;

            return (
              <Card
                key={ch.id}
                size="sm"
                className="flex flex-col justify-between shadow-none"
                style={{
                  backgroundImage: `radial-gradient(100% 85% at 100% 0%, ${ch.glowColor} 0%, transparent 65%)`,
                }}
              >
                <CardHeader className="flex flex-row items-start justify-between gap-4">
                  <div className="flex min-w-0 flex-col gap-1">
                    <CardTitle className="text-base">{ch.name}</CardTitle>
                    <CardDescription className="line-clamp-3">
                      {ch.description}
                    </CardDescription>
                  </div>
                  <Logo className="size-10 shrink-0" />
                </CardHeader>

                {entry && (
                  <CardContent className="pt-0">
                    <div className="flex items-center gap-1.5 truncate rounded-md border bg-muted/30 px-2.5 py-1.5 text-xs text-muted-foreground">
                      <AtSign className="size-3 shrink-0" />
                      <span className="truncate font-mono">
                        {entry.identifier}
                      </span>
                    </div>
                  </CardContent>
                )}

                <CardFooter className="justify-between border-t">
                  <span className="text-xs text-muted-foreground">
                    {CHANNEL_CATEGORY_LABELS[ch.category]}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2.5 text-xs"
                    onClick={() => navigate(detailHref)}
                  >
                    {entry ? "Connected" : "Connect"}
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
