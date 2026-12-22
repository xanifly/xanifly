import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  ChevronLeft,
  Info,
  Loader2,
  MessageSquarePlus,
  Phone,
  PhoneMissed,
  Plus,
  Search,
  Send,
  ShoppingBag,
  Sparkles,
  Trash2,
  UserPlus,
  X,
  Zap,
} from "lucide-react";
import { useSync } from "xansync";
import { Auth, Confirm, Drawer, Socket, type SocketStatus } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  Textarea,
  toast,
} from "xanos/ui";
import {
  ChatCannedReplyModel,
  ChatConversationModel,
  ChatMessageModel,
  type ConversationChannel,
  type ConversationStatus,
  type MessageSenderType,
} from "../db";
import {
  CHANNEL_META,
  formatDuration,
  formatMessageTime,
  formatRelativeTime,
  parseJsonSafe,
  type CallMeta,
} from "../lib/chatMeta";
import { chatPermission } from "../permission";

type InboxFilter = "all" | "unread" | "call" | "social" | "web";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "";
  const second = parts[1] ?? "";
  if (!first) return "?";
  if (!second) return first.slice(0, 2).toUpperCase();
  return `${first[0] ?? ""}${second[0] ?? ""}`.toUpperCase();
}

export default function ChatInboxPage() {
  const workspace = useUserBranchWorkspace();
  const user = Auth.data();
  const orgId = workspace?.org.id ?? 0;
  const canReply = chatPermission.has("reply");
  const canDelete = chatPermission.has("delete");

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [filter, setFilter] = useState<InboxFilter>("all");
  const [search, setSearch] = useState("");
  const [showInfo, setShowInfo] = useState(true);
  const [composer, setComposer] = useState("");
  const [sending, setSending] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [notesDraft, setNotesDraft] = useState("");
  const [rtStatus, setRtStatus] = useState<SocketStatus>(() => Socket.status());
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const convState = useSync(async () => {
    if (!orgId) return [] as any[];
    return ChatConversationModel.find({
      where: { organization: orgId },
      order: { lastMessageAt: "desc" },
      limit: { take: 150 },
    });
  }, [orgId]);

  const repliesState = useSync(async () => {
    if (!orgId) return [] as any[];
    return ChatCannedReplyModel.find({
      where: { organization: orgId },
      order: { shortcut: "asc" },
    });
  }, [orgId]);

  const conversations = convState.data ?? [];
  const cannedReplies = repliesState.data ?? [];

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((c: any) => {
      const ch = c.channel as ConversationChannel;
      if (filter === "unread" && Number(c.unreadCount ?? 0) <= 0) return false;
      if (filter === "call" && ch !== "call" && ch !== "sms") return false;
      if (
        filter === "social" &&
        ch !== "whatsapp" &&
        ch !== "messenger" &&
        ch !== "instagram"
      ) {
        return false;
      }
      if (filter === "web" && ch !== "web") return false;
      if (!q) return true;
      const hay = `${c.contactName ?? ""} ${c.contactPhone ?? ""} ${c.contactHandle ?? ""} ${c.lastMessagePreview ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [conversations, filter, search]);

  const activeConv = useMemo(
    () =>
      conversations.find((c: any) => Number(c.id) === selectedId) ?? null,
    [conversations, selectedId],
  );

  // Auto-select first conversation on desktop when none selected
  useEffect(() => {
    if (selectedId === null && conversations.length > 0 && typeof window !== "undefined" && window.innerWidth >= 1024) {
      setSelectedId(Number(conversations[0].id));
    }
  }, [conversations, selectedId]);

  useEffect(() => {
    setNotesDraft(typeof activeConv?.notes === "string" ? activeConv.notes : "");
  }, [activeConv?.id, activeConv?.notes]);

  const msgState = useSync(async () => {
    if (!orgId || !selectedId) return [] as any[];
    return ChatMessageModel.find({
      where: { organization: orgId, conversation: selectedId },
      order: { createdAt: "asc" },
      limit: { take: 200 },
    });
  }, [orgId, selectedId]);

  const messages = msgState.data ?? [];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, selectedId]);

  // Subscribe to org-scoped Socket events (orgId handled internally by xanos)
  useEffect(() => {
    const unsubStatus = Socket.onStatusChange(setRtStatus);
    Socket.join("chat:inbox");

    const unsubConv = Socket.on("chat:conversation_updated", () => {
      void convState.reload();
    });
    const unsubMsg = Socket.on<{ conversationId?: number }>(
      "chat:message_new",
      (payload) => {
        void convState.reload();
        if (payload?.conversationId && payload.conversationId === selectedId) {
          void msgState.reload();
        }
      },
    );

    return () => {
      unsubStatus();
      unsubConv();
      unsubMsg();
      Socket.leave("chat:inbox");
    };
  }, [selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    const room = `chat:conv:${selectedId}`;
    Socket.join(room);
    return () => {
      Socket.leave(room);
    };
  }, [selectedId]);

  const handleSelectConv = async (conv: any) => {
    const id = Number(conv.id);
    setSelectedId(id);
    if (Number(conv.unreadCount ?? 0) > 0) {
      try {
        await ChatConversationModel.update({
          where: { id },
          data: { unreadCount: 0 },
        });
        void convState.reload();
      } catch {
        // non-blocking
      }
    }
  };

  const handleSend = async (overrideSender?: MessageSenderType) => {
    if (!activeConv || !composer.trim() || sending || !canReply) return;
    const body = composer.trim();
    const senderType: MessageSenderType = overrideSender ?? "agent";
    const convId = Number(activeConv.id);

    setSending(true);
    setComposer("");
    try {
      await ChatMessageModel.create({
        data: {
          organization: orgId,
          conversation: convId,
          direction: senderType === "customer" ? "inbound" : "outbound",
          senderType,
          senderName:
            senderType === "ai"
              ? "Xanifly AI"
              : senderType === "customer"
                ? String(activeConv.contactName ?? "Customer")
                : (user?.name ?? "Agent"),
          type: "text",
          body,
        },
      });
      await ChatConversationModel.update({
        where: { id: convId },
        data: {
          lastMessagePreview: body.slice(0, 240),
          lastMessageAt: new Date(),
          // When a human agent replies directly, pause AI automatically (handoff)
          ...(senderType === "agent" && activeConv.aiEnabled
            ? { aiEnabled: false }
            : {}),
        },
      });
      await Promise.all([msgState.reload(), convState.reload()]);
      Socket.emit(`chat:conv:${convId}`, "chat:message_new", {
        conversationId: convId,
      });
      Socket.emit("chat:inbox", "chat:conversation_updated", {
        conversationId: convId,
      });
    } catch {
      setComposer(body);
      toast.add({ title: "Failed to send message.", type: "error" });
    } finally {
      setSending(false);
    }
  };

  const handleToggleAi = async (next: boolean) => {
    if (!activeConv || !canReply) return;
    await ChatConversationModel.update({
      where: { id: Number(activeConv.id) },
      data: { aiEnabled: next },
    });
    toast.add({
      title: next
        ? "AI Auto-Reply enabled for this chat."
        : "AI paused — you have taken over.",
      type: "success",
    });
    await convState.reload();
    Socket.emit("chat:inbox", "chat:conversation_updated", {
      conversationId: Number(activeConv.id),
    });
  };

  const handleStatusChange = async (status: ConversationStatus) => {
    if (!activeConv || !canReply) return;
    await ChatConversationModel.update({
      where: { id: Number(activeConv.id) },
      data: { status },
    });
    toast.add({ title: `Marked as ${status}.`, type: "success" });
    await convState.reload();
    Socket.emit("chat:inbox", "chat:conversation_updated", {
      conversationId: Number(activeConv.id),
    });
  };

  const handleSaveNotes = async () => {
    if (!activeConv || !canReply) return;
    const trimmed = notesDraft.trim();
    if (trimmed === String(activeConv.notes ?? "").trim()) return;
    await ChatConversationModel.update({
      where: { id: Number(activeConv.id) },
      data: { notes: trimmed || null },
    });
    await convState.reload();
  };

  const handleDeleteConv = () => {
    if (!activeConv || !canDelete) return;
    const id = Number(activeConv.id);
    const name = String(activeConv.contactName ?? "conversation");
    void Confirm.danger({
      title: `Delete chat with ${name}?`,
      description: "All messages and call logs in this thread will be removed.",
      onConfirm: async () => {
        await ChatConversationModel.delete({ where: { id } });
        toast.add({ title: "Conversation deleted.", type: "success" });
        setSelectedId(null);
        await convState.reload();
        Socket.emit("chat:inbox", "chat:conversation_updated", {
          conversationId: id,
        });
      },
    });
  };

  const openCreateConversation = () => {
    Drawer.open(
      "chat:new_conversation",
      {},
      {
        onSuccess: async (res: any) => {
          await convState.reload();
          if (res?.conversationId) setSelectedId(Number(res.conversationId));
          Socket.emit("chat:inbox", "chat:conversation_updated", {
            conversationId: res?.conversationId ?? null,
          });
        },
      },
    );
  };

  const openCallAction = () => {
    if (!activeConv) return;
    const convId = Number(activeConv.id);
    Drawer.open(
      "chat:log_call",
      {
        conversationId: convId,
        contactName: String(activeConv.contactName ?? "Contact"),
        channel: activeConv.channel as ConversationChannel,
        phone: activeConv.contactPhone ?? null,
      },
      {
        onSuccess: async () => {
          await Promise.all([msgState.reload(), convState.reload()]);
          Socket.emit(`chat:conv:${convId}`, "chat:message_new", {
            conversationId: convId,
          });
        },
      },
    );
  };

  if (!workspace) return null;

  const activeMeta = activeConv
    ? CHANNEL_META[activeConv.channel as ConversationChannel] ?? CHANNEL_META.web
    : null;
  const ActiveChannelIcon = activeMeta?.icon;

  return (
    <div className="flex h-full min-h-0 w-full overflow-hidden bg-background">
      {/* COLUMN 1: Inbox List */}
      <div
        className={`flex h-full min-h-0 w-full shrink-0 flex-col border-r bg-card/30 lg:w-80 ${
          selectedId ? "hidden lg:flex" : "flex"
        }`}
      >
        <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b px-3">
          <span
            className={`size-2 shrink-0 rounded-full ${
              rtStatus === "connected"
                ? "bg-emerald-500"
                : rtStatus === "connecting"
                  ? "animate-pulse bg-amber-500"
                  : "bg-muted-foreground/40"
            }`}
            title={`Socket: ${rtStatus}`}
          />
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search inbox..."
              className="h-8 pl-8 text-xs"
            />
          </div>
          {canReply && (
            <Button
              type="button"
              size="icon-sm"
              title="New / Simulate Conversation"
              onClick={openCreateConversation}
            >
              <Plus className="size-4" />
            </Button>
          )}
        </div>

        {/* Channel / Status Filters */}
        <div className="flex shrink-0 gap-1 overflow-x-auto border-b px-2.5 py-2">
          {(
            [
              { key: "all", label: "All" },
              { key: "unread", label: "Unread" },
              { key: "call", label: "Calls" },
              { key: "social", label: "Social" },
              { key: "web", label: "Web" },
            ] as Array<{ key: InboxFilter; label: string }>
          ).map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                filter === f.key
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-transparent bg-muted/60 text-muted-foreground hover:text-foreground"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <ScrollArea className="min-h-0 flex-1">
          {filteredConversations.length === 0 ? (
            <Empty className="px-4 py-14">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <MessageSquarePlus />
                </EmptyMedia>
                <EmptyTitle className="text-sm">No conversations</EmptyTitle>
                <EmptyDescription className="text-xs">
                  Simulate an incoming social chat, web message, or SIP call to
                  test your unified inbox.
                </EmptyDescription>
              </EmptyHeader>
              {canReply && (
                <Button size="sm" variant="outline" onClick={openCreateConversation}>
                  <Plus className="mr-1.5 size-3.5" />
                  New / Simulate
                </Button>
              )}
            </Empty>
          ) : (
            <div className="divide-y">
              {filteredConversations.map((conv: any) => {
                const id = Number(conv.id);
                const selected = id === selectedId;
                const ch = (conv.channel as ConversationChannel) ?? "web";
                const meta = CHANNEL_META[ch] ?? CHANNEL_META.web;
                const Icon = meta.icon;
                const unread = Number(conv.unreadCount ?? 0);

                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => void handleSelectConv(conv)}
                    className={`flex w-full items-start gap-2.5 px-3 py-3 text-left transition-colors hover:bg-muted/40 ${
                      selected ? "bg-muted/60" : ""
                    }`}
                  >
                    <div className="relative flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                      {getInitials(String(conv.contactName ?? "?"))}
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full border border-background ${meta.badgeClass}`}
                        title={meta.label}
                      >
                        <Icon className="size-2.5" />
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold">
                          {conv.contactName}
                        </span>
                        <span className="shrink-0 text-[10px] text-muted-foreground">
                          {formatRelativeTime(conv.lastMessageAt ?? conv.createdAt)}
                        </span>
                      </div>

                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span
                          className={`inline-flex items-center rounded border px-1 py-0 text-[9px] font-semibold ${meta.badgeClass}`}
                        >
                          {meta.shortLabel}
                        </span>
                        {conv.aiEnabled && (
                          <span
                            className="inline-flex items-center gap-0.5 rounded bg-violet-500/10 px-1 text-[9px] font-medium text-violet-600 dark:text-violet-400"
                            title="AI Auto-Reply Active"
                          >
                            <Bot className="size-2.5" />
                            AI
                          </span>
                        )}
                        {conv.status === "resolved" && (
                          <span className="text-[9px] font-medium text-emerald-600 dark:text-emerald-400">
                            Resolved
                          </span>
                        )}
                      </div>

                      <div className="mt-1 flex items-center justify-between gap-2">
                        <p className="truncate text-[11px] text-muted-foreground">
                          {conv.lastMessagePreview || "No messages yet"}
                        </p>
                        {unread > 0 && (
                          <span className="flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
                            {unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </ScrollArea>
      </div>

      {/* COLUMN 2: Conversation Timeline */}
      <div
        className={`flex h-full min-h-0 min-w-0 flex-1 flex-col ${
          !selectedId ? "hidden lg:flex" : "flex"
        }`}
      >
        {!activeConv ? (
          <Empty className="m-auto">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <MessageSquarePlus />
              </EmptyMedia>
              <EmptyTitle>Select a conversation</EmptyTitle>
              <EmptyDescription>
                Pick a chat or call from the left inbox, or simulate a new
                incoming message.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            {/* Top Header */}
            <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b bg-card/40 px-3 sm:px-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="lg:hidden"
                  onClick={() => setSelectedId(null)}
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold">
                      {activeConv.contactName}
                    </span>
                    {activeMeta && ActiveChannelIcon && (
                      <Badge
                        variant="outline"
                        className={`hidden h-5 gap-1 text-[10px] sm:inline-flex ${activeMeta.badgeClass}`}
                      >
                        <ActiveChannelIcon className="size-2.5" />
                        {activeMeta.label}
                      </Badge>
                    )}
                  </div>
                  <div className="truncate text-[11px] text-muted-foreground">
                    {activeConv.contactPhone ||
                      activeConv.contactHandle ||
                      activeConv.sourceLabel ||
                      activeMeta?.label}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {canReply && (
                  <div
                    className="hidden items-center gap-1.5 rounded-full border bg-background px-2.5 py-1 sm:flex"
                    title="Toggle AI Auto-Reply vs Human Takeover"
                  >
                    <Bot
                      className={`size-3.5 ${
                        activeConv.aiEnabled
                          ? "text-violet-600 dark:text-violet-400"
                          : "text-muted-foreground"
                      }`}
                    />
                    <span className="text-[11px] font-medium">
                      {activeConv.aiEnabled ? "AI On" : "AI Off"}
                    </span>
                    <Switch
                      checked={Boolean(activeConv.aiEnabled)}
                      onCheckedChange={(v) => void handleToggleAi(v)}
                    />
                  </div>
                )}

                {canReply && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={openCallAction}
                    title={activeMeta?.callLabel}
                  >
                    <Phone className="size-3.5 sm:mr-1.5" />
                    <span className="hidden md:inline">Call</span>
                  </Button>
                )}

                {canReply && (
                  <Button
                    type="button"
                    variant={
                      activeConv.status === "resolved" ? "outline" : "default"
                    }
                    size="sm"
                    onClick={() =>
                      void handleStatusChange(
                        activeConv.status === "resolved" ? "open" : "resolved",
                      )
                    }
                  >
                    <CheckCircle2 className="size-3.5 sm:mr-1.5" />
                    <span className="hidden sm:inline">
                      {activeConv.status === "resolved" ? "Reopen" : "Resolve"}
                    </span>
                  </Button>
                )}

                <Button
                  type="button"
                  variant={showInfo ? "secondary" : "ghost"}
                  size="icon-sm"
                  title="Contact info"
                  onClick={() => setShowInfo((s) => !s)}
                >
                  <Info className="size-4" />
                </Button>
              </div>
            </div>

            {/* Messages Timeline */}
            <ScrollArea className="min-h-0 flex-1 bg-muted/10">
              <div className="mx-auto flex max-w-3xl flex-col gap-3 p-4">
                {messages.length === 0 ? (
                  <div className="py-16 text-center text-xs text-muted-foreground">
                    No messages yet. Send a reply below or simulate a customer
                    message.
                  </div>
                ) : (
                  messages.map((msg: any) => {
                    if (msg.type === "call_log") {
                      const meta = parseJsonSafe<CallMeta>(msg.metaJson, {
                        direction: msg.direction === "outbound" ? "outbound" : "inbound",
                        status: "answered",
                        durationSec: 0,
                        channel: activeConv.channel as ConversationChannel,
                      });
                      const isMissed = meta.status === "missed" || meta.status === "no_answer";
                      const CallIcon = isMissed
                        ? PhoneMissed
                        : meta.direction === "outbound"
                          ? ArrowUpRight
                          : ArrowDownLeft;

                      return (
                        <div key={msg.id} className="flex justify-center">
                          <div className="flex w-full max-w-sm items-center justify-between gap-3 rounded-xl border bg-card p-3 shadow-xs">
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`flex size-9 shrink-0 items-center justify-center rounded-full ${
                                  isMissed
                                    ? "bg-rose-500/12 text-rose-600 dark:text-rose-400"
                                    : "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                                }`}
                              >
                                <CallIcon className="size-4" />
                              </span>
                              <div>
                                <div className="text-xs font-semibold capitalize">
                                  {meta.direction} Call · {meta.status.replace("_", " ")}
                                </div>
                                <div className="text-[11px] text-muted-foreground">
                                  {CHANNEL_META[meta.channel]?.label ?? "Phone"} ·{" "}
                                  {formatDuration(meta.durationSec)} ·{" "}
                                  {formatMessageTime(msg.createdAt)}
                                </div>
                              </div>
                            </div>
                            {canReply && (
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                onClick={openCallAction}
                              >
                                Callback
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    }

                    const isInbound = msg.senderType === "customer";
                    const isAi = msg.senderType === "ai";

                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${
                          isInbound ? "items-start" : "items-end"
                        }`}
                      >
                        <div
                          className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                            isInbound
                              ? "rounded-bl-sm border bg-card text-foreground"
                              : isAi
                                ? "rounded-br-sm border border-violet-500/30 bg-violet-500/10 text-foreground"
                                : "rounded-br-sm bg-primary text-primary-foreground"
                          }`}
                        >
                          {isAi && (
                            <div className="mb-1 flex items-center gap-1 text-[10px] font-semibold text-violet-600 dark:text-violet-400">
                              <Sparkles className="size-3" />
                              AI Auto-Reply
                            </div>
                          )}
                          <div className="whitespace-pre-wrap">{msg.body}</div>
                        </div>
                        <div className="mt-1 px-1 text-[10px] text-muted-foreground">
                          {msg.senderName ? `${msg.senderName} · ` : ""}
                          {formatMessageTime(msg.createdAt)}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>
            </ScrollArea>

            {/* Composer */}
            {canReply && (
              <div className="shrink-0 border-t bg-card/50 p-3">
                <div className="mx-auto max-w-3xl">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Popover open={quickOpen} onOpenChange={setQuickOpen}>
                        <PopoverTrigger
                          render={
                            <Button type="button" size="xs" variant="outline" />
                          }
                        >
                          <Zap className="mr-1 size-3" />
                          Quick Reply
                        </PopoverTrigger>
                        <PopoverContent
                          align="start"
                          side="top"
                          className="w-72 gap-1 rounded-xl p-1.5"
                        >
                          {cannedReplies.length === 0 ? (
                            <div className="p-3 text-center text-[11px] text-muted-foreground">
                              No templates yet. Add them in Quick Replies.
                            </div>
                          ) : (
                            cannedReplies.map((r: any) => (
                              <button
                                key={r.id}
                                type="button"
                                className="flex w-full flex-col rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-muted"
                                onClick={() => {
                                  setComposer((prev) =>
                                    prev ? `${prev}\n${r.body}` : String(r.body),
                                  );
                                  setQuickOpen(false);
                                }}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-medium">
                                    {r.title}
                                  </span>
                                  <code className="text-[10px] text-muted-foreground">
                                    {r.shortcut}
                                  </code>
                                </div>
                                <span className="line-clamp-1 text-[11px] text-muted-foreground">
                                  {r.body}
                                </span>
                              </button>
                            ))
                          )}
                        </PopoverContent>
                      </Popover>

                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        title="Send as simulated AI reply"
                        disabled={!composer.trim() || sending}
                        onClick={() => void handleSend("ai")}
                      >
                        <Sparkles className="mr-1 size-3 text-violet-500" />
                        Test AI
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        title="Send as simulated customer message"
                        disabled={!composer.trim() || sending}
                        onClick={() => void handleSend("customer")}
                      >
                        Test Customer
                      </Button>
                    </div>

                    {activeConv.aiEnabled && (
                      <span className="text-[10px] text-violet-600 dark:text-violet-400">
                        Replying manually pauses AI automatically
                      </span>
                    )}
                  </div>

                  <div className="flex items-end gap-2">
                    <Textarea
                      rows={2}
                      value={composer}
                      onChange={(e) => setComposer(e.target.value)}
                      placeholder="Type a message… (Enter to send, Shift+Enter for newline)"
                      className="min-h-[44px] resize-none text-xs"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          void handleSend("agent");
                        }
                      }}
                    />
                    <Button
                      type="button"
                      size="icon"
                      disabled={!composer.trim() || sending}
                      onClick={() => void handleSend("agent")}
                    >
                      {sending ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Send className="size-4" />
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* COLUMN 3: Contact Info & Cross-App Actions */}
      {activeConv && showInfo && (
        <div className="hidden h-full min-h-0 w-72 shrink-0 flex-col border-l bg-card/30 xl:flex">
          <div className="flex h-14 shrink-0 items-center justify-between border-b px-4">
            <span className="text-xs font-semibold">Contact Info</span>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => setShowInfo(false)}
            >
              <X className="size-3.5" />
            </Button>
          </div>
          <ScrollArea className="min-h-0 flex-1">
            <div className="flex flex-col gap-4 p-4">
              <div className="flex flex-col items-center gap-1.5 text-center">
                <div className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-base font-bold text-primary">
                  {getInitials(String(activeConv.contactName ?? "?"))}
                </div>
                <div className="text-sm font-semibold">
                  {activeConv.contactName}
                </div>
                <div className="text-xs text-muted-foreground">
                  {activeConv.contactPhone || activeConv.contactHandle || "—"}
                </div>
                {activeMeta && ActiveChannelIcon && (
                  <Badge
                    variant="outline"
                    className={`mt-1 gap-1 text-[10px] ${activeMeta.badgeClass}`}
                  >
                    <ActiveChannelIcon className="size-2.5" />
                    {activeMeta.label}
                  </Badge>
                )}
              </div>

              {canReply && (
                <div className="flex items-center justify-between rounded-lg border bg-background p-3">
                  <div>
                    <div className="text-xs font-medium">AI Auto-Reply</div>
                    <div className="text-[10px] text-muted-foreground">
                      {activeConv.aiEnabled ? "Active" : "Paused (Human)"}
                    </div>
                  </div>
                  <Switch
                    checked={Boolean(activeConv.aiEnabled)}
                    onCheckedChange={(v) => void handleToggleAi(v)}
                  />
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-muted-foreground">
                  Status
                </span>
                <Select
                  value={String(activeConv.status ?? "open")}
                  disabled={!canReply}
                  onValueChange={(v) =>
                    void handleStatusChange((v as ConversationStatus) || "open")
                  }
                >
                  <SelectTrigger className="w-full bg-background text-xs">
                    <SelectValue>{activeConv.status}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="open">Open</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="resolved">Resolved</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5 border-t pt-3">
                <span className="text-[11px] font-medium text-muted-foreground">
                  Quick Actions
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="justify-start text-xs"
                  onClick={() => Drawer.open("orders:create", {})}
                >
                  <ShoppingBag className="mr-2 size-3.5" />
                  Create Order
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="justify-start text-xs"
                  onClick={() =>
                    Drawer.open("customers:create", {
                      initialName: activeConv.contactName,
                      initialPhone: activeConv.contactPhone ?? "",
                    })
                  }
                >
                  <UserPlus className="mr-2 size-3.5" />
                  Save to Customers
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="justify-start text-xs"
                  onClick={openCallAction}
                >
                  <Phone className="mr-2 size-3.5" />
                  {activeMeta?.callLabel ?? "Call"}
                </Button>
              </div>

              <div className="flex flex-col gap-1.5 border-t pt-3">
                <span className="text-[11px] font-medium text-muted-foreground">
                  Internal Notes
                </span>
                <Textarea
                  rows={3}
                  value={notesDraft}
                  disabled={!canReply}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  onBlur={() => void handleSaveNotes()}
                  placeholder="Add agent notes..."
                  className="bg-background text-xs"
                />
              </div>

              {canDelete && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="mt-2 justify-start text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={handleDeleteConv}
                >
                  <Trash2 className="mr-2 size-3.5" />
                  Delete Conversation
                </Button>
              )}
            </div>
          </ScrollArea>
        </div>
      )}
    </div>
  );
}
