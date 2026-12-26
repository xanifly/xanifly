import { useEffect, useState } from "react";
import { useSync } from "xansync";
import {
  ArrowLeft,
  Bell,
  Bot,
  Check,
  Clock,
  Copy,
  Globe,
  Keyboard,
  Loader2,
  MessageSquare,
  MessageSquarePlus,
  Pencil,
  PlugZap,
  Plus,
  Save,
  Search,
  Settings,
  Trash2,
  Users,
  Volume2,
  Zap,
} from "lucide-react";
import { navigate } from "xanix";
import {
  Confirm,
  Drawer,
  fetchOrgIntegrations,
  getIntegrationCategoryLabel,
  getRegisteredIntegrations,
  integrationHref,
  orgBranchHref,
  type ConnectedIntegrationConfig,
} from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
  IntegrationLogo,
  Label,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  toast,
} from "xanos/ui";
import {
  DEFAULT_CHAT_SETTINGS,
  getChatUserSettings,
  saveChatUserSettings,
  type ChatUserSettings,
} from "../../actions";
import { ChatCannedReplyModel } from "../../db";
import { chatPermission } from "../../permission";

type SettingsSection =
  | "general"
  | "notifications"
  | "ai"
  | "routing"
  | "channels"
  | "web-chat"
  | "quick-replies";

const CHAT_CHANNEL_INTEGRATION_IDS = [
  "live-chat",
  "whatsapp",
  "facebook",
  "instagram",
  "telegram",
  "sms-gateway",
];

const SECTIONS: Array<{
  id: SettingsSection;
  label: string;
  description: string;
  icon: typeof Settings;
}> = [
  {
    id: "general",
    label: "General",
    description: "Typing behavior & keyboard shortcuts",
    icon: Keyboard,
  },
  {
    id: "notifications",
    label: "Notifications",
    description: "Sound chimes & browser desktop alerts",
    icon: Bell,
  },
  {
    id: "ai",
    label: "AI & Automation",
    description: "Auto-reply, handoff & pause behavior",
    icon: Bot,
  },
  {
    id: "routing",
    label: "Routing & Identity",
    description: "Assignment, auto-link & auto-resolve",
    icon: Users,
  },
  {
    id: "channels",
    label: "Channels",
    description: "Connect messaging integrations",
    icon: PlugZap,
  },
  {
    id: "web-chat",
    label: "Web Chat",
    description: "Widget color, greeting & embed code",
    icon: Globe,
  },
  {
    id: "quick-replies",
    label: "Quick Replies",
    description: "Manage reusable /slash templates",
    icon: Zap,
  },
];

function SettingRow({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon?: typeof Settings;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-4">
      <div className="flex min-w-0 items-start gap-3">
        {Icon && (
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted/70 text-muted-foreground">
            <Icon className="size-4" />
          </span>
        )}
        <div className="min-w-0">
          <div className="text-sm font-medium text-foreground">{title}</div>
          {description && (
            <div className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {description}
            </div>
          )}
        </div>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export default function ChatSettingsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const profileId = Number((workspace as any)?.profileId ?? 0);

  const [section, setSection] = useState<SettingsSection>(() => {
    if (typeof window !== "undefined") {
      const tab = new URLSearchParams(window.location.search).get("tab");
      if (
        tab === "general" ||
        tab === "notifications" ||
        tab === "ai" ||
        tab === "routing" ||
        tab === "channels" ||
        tab === "web-chat" ||
        tab === "quick-replies"
      ) {
        return tab;
      }
    }
    return "general";
  });
  const [settings, setSettings] = useState<ChatUserSettings>(
    DEFAULT_CHAT_SETTINGS,
  );
  const [saving, setSaving] = useState(false);
  const [replyQuery, setReplyQuery] = useState("");
  const [widgetColor, setWidgetColor] = useState("#0ea5e9");
  const [welcomeMsg, setWelcomeMsg] = useState("Hi! How can we help you today?");
  const [widgetEnabled, setWidgetEnabled] = useState(true);
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const canManageReplies = chatPermission.has("manage");
  const canDeleteReplies = chatPermission.has("delete");

  const repliesState = useSync(async () => {
    if (!orgId) return [] as any[];
    return ChatCannedReplyModel.find({
      where: { organization: orgId },
      order: { shortcut: "asc" },
    });
  }, [orgId]);
  const replyRows = Array.isArray(repliesState.data) ? repliesState.data : [];
  const replyNeedle = replyQuery.trim().replace(/^\//, "").toLowerCase();
  const filteredReplies = replyNeedle
    ? replyRows.filter((r: any) => {
        const sc = String(r.shortcut ?? "").replace(/^\//, "").toLowerCase();
        return (
          sc.includes(replyNeedle) ||
          String(r.title ?? "").toLowerCase().includes(replyNeedle) ||
          String(r.body ?? "").toLowerCase().includes(replyNeedle) ||
          String(r.category ?? "").toLowerCase().includes(replyNeedle)
        );
      })
    : replyRows;

  const connectionsState = useSync(
    () => (orgId ? fetchOrgIntegrations(orgId) : Promise.resolve([])),
    [orgId],
  );
  const connections: ConnectedIntegrationConfig[] = Array.isArray(
    connectionsState.data,
  )
    ? connectionsState.data
    : [];
  const connectedById = new Map<string, ConnectedIntegrationConfig[]>();
  for (const item of connections) {
    const list = connectedById.get(item.integrationId) ?? [];
    list.push(item);
    connectedById.set(item.integrationId, list);
  }
  const channelIntegrations = getRegisteredIntegrations()
    .filter((item) => CHAT_CHANNEL_INTEGRATION_IDS.includes(item.id))
    .sort(
      (a, b) =>
        CHAT_CHANNEL_INTEGRATION_IDS.indexOf(a.id) -
        CHAT_CHANNEL_INTEGRATION_IDS.indexOf(b.id),
    );

  const settingsSync = useSync(
    () =>
      profileId
        ? getChatUserSettings({ profileId })
        : Promise.resolve(DEFAULT_CHAT_SETTINGS),
    [profileId],
  );

  useEffect(() => {
    if (settingsSync.data) {
      setSettings({ ...DEFAULT_CHAT_SETTINGS, ...settingsSync.data });
    }
  }, [settingsSync.data]);

  if (!workspace) return null;

  const baseHref = orgBranchHref(workspace.org.oid, workspace.branch.bid);
  const chatBaseHref = `${baseHref}/chat`;
  const activeMeta =
    SECTIONS.find((s) => s.id === section) ?? SECTIONS[0]!;
  const ActiveIcon = activeMeta.icon;

  const persist = async (
    next: ChatUserSettings,
    showSuccess = false,
  ) => {
    setSettings(next);
    if (!profileId) return;
    setSaving(true);
    try {
      const res = await saveChatUserSettings({ profileId, settings: next });
      if (!res?.ok) {
        toast.add({ title: "Failed to save settings.", type: "error" });
        return;
      }
      if (showSuccess) {
        toast.add({ title: "Settings saved", type: "success" });
      }
    } finally {
      setSaving(false);
    }
  };

  const updateToggle = <K extends keyof ChatUserSettings>(
    key: K,
    value: ChatUserSettings[K],
  ) => {
    void persist({ ...settings, [key]: value }, false);
  };

  return (
    <div className="flex h-full min-h-0 w-full overflow-hidden bg-background">
      {/* Left Settings Sidebar */}
      <aside className="flex w-full max-w-[270px] shrink-0 flex-col border-r border-border/60 bg-card">
        <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border/60 bg-card px-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 rounded-full"
            onClick={() => navigate(chatBaseHref)}
            title="Back to Inbox"
          >
            <ArrowLeft className="size-4" />
          </Button>
          <div className="min-w-0">
            <h1 className="truncate text-[15px] font-semibold tracking-tight">
              Chat Settings
            </h1>
          </div>
        </div>

        <ScrollArea className="min-h-0 flex-1 px-3 py-3">
          <div className="flex flex-col gap-1">
            {SECTIONS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left text-[13.5px] transition-colors ${
                    active
                      ? "bg-muted font-semibold text-foreground"
                      : "font-medium text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  }`}
                >
                  <Icon
                    className={`size-4 shrink-0 ${
                      active ? "text-foreground" : "text-muted-foreground"
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </ScrollArea>
      </aside>

      {/* Right Settings Panel */}
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border/60 bg-card px-6">
          <div className="flex items-center gap-2.5">
            <ActiveIcon className="size-4 text-primary" />
            <div>
              <h2 className="text-[15px] font-semibold leading-none">
                {activeMeta.label}
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {activeMeta.description}
              </p>
            </div>
          </div>
          {saving && (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" />
              Saving...
            </span>
          )}
        </div>

        <ScrollArea className="min-h-0 flex-1">
          <div
            className={`mx-auto flex w-full flex-col gap-5 px-6 py-6 ${
              section === "channels" || section === "quick-replies"
                ? "max-w-6xl"
                : "max-w-2xl"
            }`}
          >
            {section === "general" && (
              <div className="divide-y divide-border/60 rounded-2xl border border-border/60 bg-card px-5">
                <SettingRow
                  icon={Keyboard}
                  title="Enter to send"
                  description="Press Enter to send a message. Use Shift+Enter to insert a new line."
                >
                  <Switch
                    checked={settings.enterToSend}
                    onCheckedChange={(v) => updateToggle("enterToSend", v)}
                  />
                </SettingRow>
                <SettingRow
                  icon={MessageSquarePlus}
                  title="Typing indicator"
                  description="Show customers when you are typing a reply on supported channels."
                >
                  <Switch
                    checked={settings.sendTypingIndicator}
                    onCheckedChange={(v) =>
                      updateToggle("sendTypingIndicator", v)
                    }
                  />
                </SettingRow>
              </div>
            )}

            {section === "notifications" && (
              <div className="divide-y divide-border/60 rounded-2xl border border-border/60 bg-card px-5">
                <SettingRow
                  icon={Volume2}
                  title="Sound notifications"
                  description="Play a soft chime when a new customer message arrives."
                >
                  <Switch
                    checked={settings.soundNotifications}
                    onCheckedChange={(v) =>
                      updateToggle("soundNotifications", v)
                    }
                  />
                </SettingRow>
                <SettingRow
                  icon={Bell}
                  title="Desktop alerts"
                  description="Show browser notifications when the inbox tab is in the background."
                >
                  <Switch
                    checked={settings.desktopNotifications}
                    onCheckedChange={(v) =>
                      updateToggle("desktopNotifications", v)
                    }
                  />
                </SettingRow>
              </div>
            )}

            {section === "ai" && (
              <>
                <div className="divide-y divide-border/60 rounded-2xl border border-border/60 bg-card px-5">
                  <SettingRow
                    icon={Bot}
                    title="Auto-reply on new conversations"
                    description="Enable AI auto-reply by default when a new customer starts chatting."
                  >
                    <Switch
                      checked={settings.autoAiOnNewConvo}
                      onCheckedChange={(v) =>
                        updateToggle("autoAiOnNewConvo", v)
                      }
                    />
                  </SettingRow>
                  <SettingRow
                    icon={Bot}
                    title="Auto-pause AI when agent replies"
                    description="Pause AI automatically whenever a human agent sends a manual reply."
                  >
                    <Switch
                      checked={settings.autoPauseAiOnReply}
                      onCheckedChange={(v) =>
                        updateToggle("autoPauseAiOnReply", v)
                      }
                    />
                  </SettingRow>
                  <SettingRow
                    icon={Clock}
                    title="Auto-resume AI (minutes)"
                    description="Pause duration after an agent replies before AI resumes (default: 5 min). Set 0 for manual resume only."
                  >
                    <Input
                      type="number"
                      min={0}
                      max={1440}
                      value={settings.autoResumeAiMinutes}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          autoResumeAiMinutes: Math.max(
                            0,
                            Number(e.target.value) || 0,
                          ),
                        }))
                      }
                      className="h-9 w-24 text-right tabular-nums"
                    />
                  </SettingRow>
                </div>

                <div className="space-y-3 rounded-2xl border border-border/60 bg-card p-5">
                  <div className="space-y-1">
                    <Label className="text-sm font-medium">
                      Fallback handoff message
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Optional message sent when AI cannot answer and hands the chat to a human agent.
                    </p>
                  </div>
                  <Textarea
                    rows={3}
                    value={settings.aiHandoffMessage}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        aiHandoffMessage: e.target.value,
                      }))
                    }
                    placeholder="Thanks for reaching out! A team member will assist you shortly."
                  />
                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      disabled={saving}
                      className="gap-1.5"
                      onClick={() => void persist(settings, true)}
                    >
                      <Save className="size-3.5" />
                      Save Changes
                    </Button>
                  </div>
                </div>
              </>
            )}

            {section === "routing" && (
              <div className="divide-y divide-border/60 rounded-2xl border border-border/60 bg-card px-5">
                <SettingRow
                  icon={Users}
                  title="Auto-assign new conversations"
                  description="Choose how incoming conversations are assigned to your team."
                >
                  <Select
                    value={settings.autoAssignMode}
                    onValueChange={(v) => {
                      const nextMode =
                        v === "round_robin" ? "round_robin" : "unassigned";
                      void persist(
                        { ...settings, autoAssignMode: nextMode },
                        true,
                      );
                    }}
                  >
                    <SelectTrigger className="h-9 w-44">
                      <SelectValue>
                        {settings.autoAssignMode === "round_robin"
                          ? "Round Robin"
                          : "Leave Unassigned"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unassigned">Leave Unassigned</SelectItem>
                      <SelectItem value="round_robin">Round Robin</SelectItem>
                    </SelectContent>
                  </Select>
                </SettingRow>
                <SettingRow
                  icon={Settings}
                  title="Auto-link customers by phone"
                  description="Match Messenger, WhatsApp, and web chats automatically when a phone number is detected."
                >
                  <Switch
                    checked={settings.autoLinkByPhone}
                    onCheckedChange={(v) => updateToggle("autoLinkByPhone", v)}
                  />
                </SettingRow>
                <SettingRow
                  icon={Clock}
                  title="Auto-resolve after inactivity (hours)"
                  description="Automatically mark quiet conversations resolved. Set 0 to disable."
                >
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min={0}
                      max={720}
                      value={settings.autoResolveHours}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          autoResolveHours: Math.max(
                            0,
                            Number(e.target.value) || 0,
                          ),
                        }))
                      }
                      className="h-9 w-24 text-right tabular-nums"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={saving}
                      onClick={() => void persist(settings, true)}
                    >
                      Save
                    </Button>
                  </div>
                </SettingRow>
              </div>
            )}

            {section === "channels" && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {connectionsState.isLoading && !connectionsState.data
                  ? Array.from({ length: 6 }).map((_, idx) => (
                      <Skeleton key={idx} className="h-[158px] rounded-xl" />
                    ))
                  : channelIntegrations.map((item) => {
                      const itemConnections = connectedById.get(item.id) ?? [];
                      const connected = itemConnections.length > 0;
                      const detailHref = integrationHref(
                        workspace.org.oid,
                        workspace.branch.bid,
                        item,
                      );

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
                              <CardTitle className="text-base">
                                {item.name}
                              </CardTitle>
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
                              <Badge
                                variant="outline"
                                className="text-[11px] font-normal"
                              >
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
                                navigate(detailHref);
                              }}
                            >
                              {connected ? "Manage" : "Connect"}
                            </Button>
                          </CardFooter>
                        </Card>
                      );
                    })}
              </div>
            )}
            {section === "web-chat" && (() => {
              const origin =
                typeof window !== "undefined"
                  ? window.location.origin
                  : "https://your-domain.com";
              const embedCode = `<script src="${origin}/api/live-chat/widget.js" data-org="${workspace.org.oid}" data-color="${widgetColor}" data-welcome="${welcomeMsg.replace(/"/g, "&quot;")}" async></script>`;

              const handleCopyEmbed = async () => {
                try {
                  await navigator.clipboard.writeText(embedCode);
                  setCopiedEmbed(true);
                  toast.add({ title: "Embed code copied", type: "success" });
                  setTimeout(() => setCopiedEmbed(false), 1800);
                } catch {
                  toast.add({ title: "Could not copy code", type: "error" });
                }
              };

              return (
                <div className="flex flex-col gap-5">
                  <div className="space-y-5 rounded-2xl border border-border/60 bg-card p-5">
                    <div className="flex items-center justify-between gap-4 border-b border-border/60 pb-4">
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted/70 text-muted-foreground">
                          <Globe className="size-4" />
                        </span>
                        <div>
                          <div className="text-sm font-medium">
                            Enable Web Chat Widget
                          </div>
                          <div className="mt-0.5 text-xs text-muted-foreground">
                            Show the floating chat bubble on your Xanifly store or external website.
                          </div>
                        </div>
                      </div>
                      <Switch
                        checked={widgetEnabled}
                        onCheckedChange={setWidgetEnabled}
                      />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium text-muted-foreground">
                          Brand Color
                        </Label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={widgetColor}
                            onChange={(e) => setWidgetColor(e.target.value)}
                            className="h-9 w-11 cursor-pointer rounded-md border border-border/60 bg-background p-0.5"
                          />
                          <Input
                            value={widgetColor}
                            onChange={(e) => setWidgetColor(e.target.value)}
                            className="h-9 font-mono text-xs"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium text-muted-foreground">
                          Preview
                        </Label>
                        <div className="flex h-9 items-center gap-2.5 rounded-lg border border-border/60 bg-muted/30 px-3">
                          <span
                            className="flex size-6 shrink-0 items-center justify-center rounded-full text-white shadow-xs"
                            style={{ backgroundColor: widgetColor }}
                          >
                            <MessageSquare className="size-3" />
                          </span>
                          <span className="truncate text-xs text-muted-foreground">
                            {welcomeMsg || "Hi! How can we help?"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-muted-foreground">
                        Welcome Message
                      </Label>
                      <Input
                        value={welcomeMsg}
                        onChange={(e) => setWelcomeMsg(e.target.value)}
                        placeholder="Hi! How can we help you today?"
                        className="h-9 text-xs"
                      />
                    </div>
                  </div>

                  <div className="space-y-3 rounded-2xl border border-border/60 bg-card p-5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-medium">Embed Code</div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Paste this snippet before the closing{" "}
                          <code className="rounded bg-muted px-1 py-0.5 text-[11px]">
                            &lt;/body&gt;
                          </code>{" "}
                          tag on your website.
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8 gap-1.5 text-xs"
                        onClick={() => void handleCopyEmbed()}
                      >
                        {copiedEmbed ? (
                          <>
                            <Check className="size-3.5 text-emerald-600" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="size-3.5" />
                            Copy
                          </>
                        )}
                      </Button>
                    </div>
                    <pre className="overflow-x-auto rounded-xl border border-border/60 bg-muted/50 p-3.5 font-mono text-[11px] leading-relaxed text-foreground">
                      {embedCode}
                    </pre>
                  </div>
                </div>
              );
            })()}

            {section === "quick-replies" && (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="relative w-full sm:max-w-xs">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={replyQuery}
                      onChange={(e) => setReplyQuery(e.target.value)}
                      placeholder="Search /shortcut, title, or text…"
                      className="h-9 border-border bg-card pl-8 text-xs shadow-xs"
                    />
                  </div>
                  {canManageReplies && (
                    <Button
                      size="sm"
                      className="h-9 gap-1.5"
                      onClick={() =>
                        Drawer.open(
                          "chat:canned_reply",
                          { item: null },
                          { onSuccess: () => void repliesState.reload() },
                        )
                      }
                    >
                      <Plus className="size-4" />
                      Add Quick Reply
                    </Button>
                  )}
                </div>

                <div className="overflow-hidden rounded-2xl border border-border/60 bg-card">
                  {repliesState.isLoading && !repliesState.data ? (
                    <div className="space-y-2 p-4">
                      <Skeleton className="h-10 w-full rounded-lg" />
                      <Skeleton className="h-10 w-full rounded-lg" />
                      <Skeleton className="h-10 w-full rounded-lg" />
                    </div>
                  ) : filteredReplies.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-2 py-14 text-center text-xs text-muted-foreground">
                      <Zap className="size-6 opacity-40" />
                      <p>
                        {replyNeedle
                          ? "No matching quick replies found."
                          : "No quick replies yet. Click Add Quick Reply to create one."}
                      </p>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-[140px]">Shortcut</TableHead>
                          <TableHead className="w-[180px]">Title</TableHead>
                          <TableHead>Message</TableHead>
                          <TableHead className="w-[120px]">Category</TableHead>
                          {(canManageReplies || canDeleteReplies) && (
                            <TableHead className="w-[90px] text-right">
                              Actions
                            </TableHead>
                          )}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredReplies.map((r: any) => (
                          <TableRow key={r.id}>
                            <TableCell>
                              <code className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-semibold">
                                {String(r.shortcut ?? "").startsWith("/")
                                  ? r.shortcut
                                  : `/${r.shortcut}`}
                              </code>
                            </TableCell>
                            <TableCell className="text-xs font-medium">
                              {r.title}
                            </TableCell>
                            <TableCell className="max-w-[360px]">
                              <p className="line-clamp-2 whitespace-pre-wrap text-xs text-muted-foreground">
                                {r.body}
                              </p>
                            </TableCell>
                            <TableCell>
                              {r.category ? (
                                <Badge variant="outline" className="text-[10px]">
                                  {r.category}
                                </Badge>
                              ) : (
                                <span className="text-xs text-muted-foreground">
                                  —
                                </span>
                              )}
                            </TableCell>
                            {(canManageReplies || canDeleteReplies) && (
                              <TableCell className="text-right">
                                <div className="flex items-center justify-end gap-1">
                                  {canManageReplies && (
                                    <Button
                                      variant="ghost"
                                      size="icon-xs"
                                      title="Edit"
                                      onClick={() =>
                                        Drawer.open(
                                          "chat:canned_reply",
                                          { item: r },
                                          {
                                            onSuccess: () =>
                                              void repliesState.reload(),
                                          },
                                        )
                                      }
                                    >
                                      <Pencil className="size-3.5" />
                                    </Button>
                                  )}
                                  {canDeleteReplies && (
                                    <Button
                                      variant="ghost"
                                      size="icon-xs"
                                      title="Delete"
                                      className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                      onClick={async () => {
                                        const ok = await Confirm.danger({
                                          title: "Delete Quick Reply",
                                          description: `Delete "${r.title}"?`,
                                        });
                                        if (!ok) return;
                                        await ChatCannedReplyModel.delete({
                                          where: {
                                            id: Number(r.id),
                                            organization: orgId,
                                          },
                                        });
                                        await repliesState.reload();
                                      }}
                                    >
                                      <Trash2 className="size-3.5" />
                                    </Button>
                                  )}
                                </div>
                              </TableCell>
                            )}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </div>
              </div>
            )}
          </div>
        </ScrollArea>
      </main>
    </div>
  );
}
