import { useEffect, useState } from "react";
import {
  AlertCircleIcon,
  ArrowLeft,
  CheckCircle2,
  Play,
  Radio,
  X,
} from "lucide-react";
import { navigate, pathname } from "xanix";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUserBranchWorkspace } from "@/hooks";
import { orgBranchHref } from "@/lib/utils";
import { ChannelConfigForm } from "@/partials/user/settings/ChannelConfigForm";
import {
  CHANNEL_CATEGORY_LABELS,
  findChannelById,
  readConnectedChannels,
  writeConnectedChannels,
  type ConnectedChannelConfig,
} from "@/partials/user/settings/channelsCatalog";

export default function ChannelDetailPage() {
  const workspace = useUserBranchWorkspace();
  const currentPath = pathname();
  const channelId =
    currentPath.segments[currentPath.segments.length - 1] ?? "";
  const channel = findChannelById(channelId);

  const [activeTab, setActiveTab] = useState<"overview" | "configuration">(
    "overview",
  );
  const [playingGuide, setPlayingGuide] = useState(false);
  const [connectedMap, setConnectedMap] = useState<
    Record<string, ConnectedChannelConfig>
  >({});
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const orgId = workspace?.org.id ?? 0;

  useEffect(() => {
    setActiveTab("overview");
    setPlayingGuide(false);
    setSavedMsg(null);
  }, [channelId]);

  useEffect(() => {
    if (!orgId) return;
    setConnectedMap(readConnectedChannels(orgId));
  }, [orgId]);

  if (!workspace) return null;
  const { org, branch, branches } = workspace;
  const channelsHref = `${orgBranchHref(org.oid, branch.bid)}/settings/channels`;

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

  if (!channel) {
    return (
      <Empty className="border bg-card py-12">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Radio />
          </EmptyMedia>
          <EmptyTitle>Channel not found</EmptyTitle>
          <EmptyDescription>
            The requested channel could not be found in your catalog.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(channelsHref)}
          >
            <ArrowLeft data-icon="inline-start" />
            Back to channels
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  const Logo = channel.Logo;
  const existing = connectedMap[channel.id] ?? null;

  const handleSave = (entry: ConnectedChannelConfig) => {
    const next = { ...connectedMap, [entry.channelId]: entry };
    setConnectedMap(next);
    writeConnectedChannels(org.id, next);
    setSavedMsg(`${entry.label} is now connected and active.`);
  };

  const handleDisconnect = (targetId: string) => {
    const next = { ...connectedMap };
    delete next[targetId];
    setConnectedMap(next);
    writeConnectedChannels(org.id, next);
    setSavedMsg(`${channel.name} disconnected.`);
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-2 text-muted-foreground hover:text-foreground"
          onClick={() => navigate(channelsHref)}
        >
          <ArrowLeft data-icon="inline-start" />
          Back to channels
        </Button>
      </div>

      {/* Hero header (VS Code extension style, adapted cleanly to shadcn theme) */}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <div
          className="flex size-20 shrink-0 items-center justify-center rounded-2xl border bg-card"
          style={{
            backgroundImage: `radial-gradient(110% 110% at 100% 0%, ${channel.glowColor} 0%, transparent 70%)`,
          }}
        >
          <Logo className="size-12 shrink-0" />
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight">
                {channel.name}
              </h1>
              {existing && <Badge variant="secondary">Connected</Badge>}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>{CHANNEL_CATEGORY_LABELS[channel.category]}</span>
              <span>·</span>
              <span>
                {existing
                  ? `Active on ${existing.identifier}`
                  : "Not connected yet"}
              </span>
            </div>
          </div>

          <p className="max-w-2xl text-sm text-muted-foreground">
            {channel.description}
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {existing ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setActiveTab("configuration")}
                >
                  Configure
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleDisconnect(channel.id)}
                >
                  Disconnect
                </Button>
              </>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={() => setActiveTab("configuration")}
              >
                Get started
              </Button>
            )}
          </div>
        </div>
      </div>

      {savedMsg && (
        <Alert>
          <CheckCircle2 />
          <AlertDescription>{savedMsg}</AlertDescription>
        </Alert>
      )}

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as "overview" | "configuration")}
        className="flex flex-col gap-5"
      >
        <div className="border-b">
          <TabsList variant="line">
            <TabsTrigger value="overview" className="px-3">
              Overview
            </TabsTrigger>
            <TabsTrigger value="configuration" className="px-3">
              Configuration
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="overview" className="flex flex-col gap-6">
          {/* Video walkthrough & Get Started block */}
          <div className="flex flex-col gap-5">
            <div
              className="relative aspect-video w-full max-w-2xl overflow-hidden rounded-xl border bg-card"
              style={{
                backgroundImage: `radial-gradient(95% 85% at 100% 0%, ${channel.glowColor} 0%, transparent 65%)`,
              }}
            >
              {playingGuide ? (
                <div className="flex h-full flex-col justify-between p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Logo className="size-8 shrink-0" />
                      <div>
                        <div className="text-sm font-semibold">
                          {channel.videoTitle}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          Quick setup walkthrough
                        </div>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setPlayingGuide(false)}
                      aria-label="Close walkthrough preview"
                    >
                      <X className="size-4" />
                    </Button>
                  </div>

                  <ol className="flex flex-col gap-2.5 text-sm">
                    {channel.requirements.map((req, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="flex size-5 shrink-0 items-center justify-center rounded-full border bg-muted text-xs font-medium">
                          {idx + 1}
                        </span>
                        <span className="text-foreground/90">{req}</span>
                      </li>
                    ))}
                  </ol>

                  <div className="flex items-center justify-between border-t pt-3">
                    <span className="text-xs text-muted-foreground">
                      Ready to link your account?
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setActiveTab("configuration")}
                    >
                      Continue to Configuration
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setPlayingGuide(true)}
                  className="group flex h-full w-full flex-col items-center justify-center gap-4 p-6 text-center transition-colors hover:bg-muted/20"
                >
                  <div className="flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-transform group-hover:scale-105">
                    <Play className="ml-0.5 size-6 fill-current" />
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <span className="text-sm font-medium text-foreground">
                      {channel.videoTitle}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Guided setup overview · {channel.videoDuration}
                    </span>
                  </div>
                </button>
              )}
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <h2 className="text-lg font-semibold tracking-tight">
                  Connect {channel.name}
                </h2>
                <p className="max-w-2xl text-sm text-muted-foreground">
                  Set up {channel.name} for {org.name} to route incoming
                  interactions to {branch.name} or enable AI Assistant
                  automation.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  onClick={() => setActiveTab("configuration")}
                >
                  Get started
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setPlayingGuide((v) => !v)}
                >
                  {playingGuide ? "Hide walkthrough" : "Watch setup guide"}
                </Button>
              </div>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Card size="sm" className="shadow-none">
              <CardHeader>
                <CardTitle className="text-base">Before you start</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
                  {channel.requirements.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-muted-foreground/60" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card size="sm" className="shadow-none">
              <CardHeader>
                <CardTitle className="text-base">What you can do</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
                  {channel.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="configuration">
          <ChannelConfigForm
            channel={channel}
            existing={existing}
            branches={branches}
            defaultBranchId={String(branch.id)}
            onSave={handleSave}
            onDisconnect={handleDisconnect}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
