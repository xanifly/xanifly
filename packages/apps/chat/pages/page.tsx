import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Bot,
  Check,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Info,
  Loader2,
  MessageSquarePlus,
  MoreHorizontal,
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
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  Bubble,
  BubbleContent,
  Button,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Input,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
  Marker,
  MarkerContent,
  MarkerIcon,
  Message,
  MessageAvatar,
  MessageContent,
  MessageFooter,
  MessageHeader,
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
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
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "xanos/ui";
import {
  getChatIntegrationSources,
  sendChatTypingAction,
  sendOutboundChatMessage,
} from "../actions";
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

type OptimisticMessage = {
  id: string;
  conversationId: number;
  direction: "inbound" | "outbound";
  senderType: MessageSenderType;
  senderName: string;
  type: "text";
  body: string;
  createdAt: Date;
  _status: "sending" | "failed";
};

function getDateKey(value: unknown): string {
  const d = value instanceof Date ? value : new Date(String(value ?? ""));
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatDateLabel(dateKey: string): string {
  if (!dateKey) return "";
  const now = new Date();
  const todayKey = getDateKey(now);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (dateKey === todayKey) return "Today";
  if (dateKey === getDateKey(yesterday)) return "Yesterday";
  const d = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateKey;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(d.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
  });
}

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
  const [moreOpen, setMoreOpen] = useState(false);
  const [notesDraft, setNotesDraft] = useState("");
  const [rtStatus, setRtStatus] = useState<SocketStatus>(() => Socket.status());
  const [typingLabel, setTypingLabel] = useState<string | null>(null);
  const [optimisticMessages, setOptimisticMessages] = useState<
    OptimisticMessage[]
  >([]);
  const typingClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopTypingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSendingTypingRef = useRef<boolean>(false);
  const lastTypingSentAtRef = useRef<number>(0);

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

  const sourcesState = useSync(async () => {
    if (!orgId) return [];
    return getChatIntegrationSources({ orgId });
  }, [orgId]);

  const sourceMap = useMemo(() => {
    const map = new Map<string, { label: string; logo: string | null }>();
    for (const s of sourcesState.data ?? []) {
      if (s.identifier) {
        map.set(s.identifier, { label: s.label, logo: s.logo });
      }
    }
    return map;
  }, [sourcesState.data]);

  const resolveConvSource = (conv: any): { label: string | null; logo: string | null } => {
    const rawSourceId = String(conv?.sourceId ?? "").trim();
    const rawSourceLabel = String(conv?.sourceLabel ?? "").trim();
    const rawSourceAvatar = String(conv?.sourceAvatar ?? "").trim() || null;
    const pageMatch = rawSourceLabel.match(/^Page\s+(\d+)$/i);
    const lookupId = rawSourceId || pageMatch?.[1] || "";
    const matched = lookupId ? sourceMap.get(lookupId) : undefined;
    const isRawPageId = /^Page\s+\d+$/i.test(rawSourceLabel);

    const label =
      matched?.label ||
      (!isRawPageId && rawSourceLabel ? rawSourceLabel : null) ||
      (rawSourceLabel || null);
    const logo = matched?.logo || rawSourceAvatar || null;
    return { label, logo };
  };

  const conversations = convState.data ?? [];
  const cannedReplies = repliesState.data ?? [];

  const filterCounts = useMemo(() => {
    let unread = 0;
    let call = 0;
    let social = 0;
    let web = 0;
    for (const c of conversations) {
      const ch = c.channel as ConversationChannel;
      if (Number(c.unreadCount ?? 0) > 0) unread++;
      if (ch === "call" || ch === "sms") call++;
      if (ch === "whatsapp" || ch === "messenger" || ch === "instagram") {
        social++;
      }
      if (ch === "web") web++;
    }
    return { all: conversations.length, unread, call, social, web };
  }, [conversations]);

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

  const serverMessages = msgState.data ?? [];
  const messages = useMemo(() => {
    const pending = optimisticMessages.filter(
      (m) => m.conversationId === selectedId,
    );
    return pending.length > 0 ? [...serverMessages, ...pending] : serverMessages;
  }, [serverMessages, optimisticMessages, selectedId]);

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
          setTypingLabel(null);
          void msgState.reload();
        }
      },
    );
    const unsubTyping = Socket.on<{
      conversationId?: number;
      senderName?: string;
      isTyping?: boolean;
    }>("chat:typing", (payload) => {
      if (!payload || payload.conversationId !== selectedId) return;
      if (typingClearTimerRef.current) {
        clearTimeout(typingClearTimerRef.current);
        typingClearTimerRef.current = null;
      }
      if (payload.isTyping === false) {
        setTypingLabel(null);
        return;
      }
      setTypingLabel(payload.senderName || "Typing");
      typingClearTimerRef.current = setTimeout(() => {
        setTypingLabel(null);
      }, 4000);
    });

    return () => {
      unsubStatus();
      unsubConv();
      unsubMsg();
      unsubTyping();
      if (typingClearTimerRef.current) {
        clearTimeout(typingClearTimerRef.current);
        typingClearTimerRef.current = null;
      }
      Socket.leave("chat:inbox");
    };
  }, [selectedId]);

  const emitTypingOff = (conv: any | null) => {
    if (stopTypingTimerRef.current) {
      clearTimeout(stopTypingTimerRef.current);
      stopTypingTimerRef.current = null;
    }
    if (!isSendingTypingRef.current || !conv) return;
    isSendingTypingRef.current = false;
    lastTypingSentAtRef.current = 0;
    const convId = Number(conv.id);

    Socket.emit(`chat:conv:${convId}`, "chat:typing", {
      conversationId: convId,
      senderName: user?.name ?? "Agent",
      isTyping: false,
    });

    if (String(conv.channel ?? "") === "messenger") {
      void sendChatTypingAction({
        conversationId: convId,
        action: "typing_off",
      });
    }
  };

  useEffect(() => {
    setTypingLabel(null);
    isSendingTypingRef.current = false;
    lastTypingSentAtRef.current = 0;
    if (stopTypingTimerRef.current) {
      clearTimeout(stopTypingTimerRef.current);
      stopTypingTimerRef.current = null;
    }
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

  const handleComposerChange = (value: string) => {
    setComposer(value);
    if (!activeConv || !canReply) return;

    if (!value.trim()) {
      emitTypingOff(activeConv);
      return;
    }

    const convId = Number(activeConv.id);
    const now = Date.now();
    if (!isSendingTypingRef.current || now - lastTypingSentAtRef.current >= 3000) {
      isSendingTypingRef.current = true;
      lastTypingSentAtRef.current = now;

      Socket.emit(`chat:conv:${convId}`, "chat:typing", {
        conversationId: convId,
        senderName: user?.name ?? "Agent",
        isTyping: true,
      });

      if (String(activeConv.channel ?? "") === "messenger") {
        void sendChatTypingAction({
          conversationId: convId,
          action: "typing_on",
        });
      }
    }

    // Auto-send typing_off after 3.5s of inactivity
    if (stopTypingTimerRef.current) {
      clearTimeout(stopTypingTimerRef.current);
    }
    stopTypingTimerRef.current = setTimeout(() => {
      emitTypingOff(activeConv);
    }, 3500);
  };

  const handleSend = async (overrideSender?: MessageSenderType) => {
    if (!activeConv || !composer.trim() || sending || !canReply) return;
    emitTypingOff(activeConv);
    const body = composer.trim();
    const senderType: MessageSenderType = overrideSender ?? "agent";
    const convId = Number(activeConv.id);
    const senderName =
      senderType === "ai"
        ? "Xanifly AI"
        : senderType === "customer"
          ? String(activeConv.contactName ?? "Customer")
          : (user?.name ?? "Agent");
    const tempId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    // 0ms optimistic message so sending feels instant
    const optimistic: OptimisticMessage = {
      id: tempId,
      conversationId: convId,
      direction: senderType === "customer" ? "inbound" : "outbound",
      senderType,
      senderName,
      type: "text",
      body,
      createdAt: new Date(),
      _status: "sending",
    };

    setOptimisticMessages((prev) => [...prev, optimistic]);
    setSending(true);
    setComposer("");

    try {
      await ChatMessageModel.create({
        data: {
          organization: orgId,
          conversation: convId,
          direction: optimistic.direction,
          senderType,
          senderName,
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
      setOptimisticMessages((prev) => prev.filter((m) => m.id !== tempId));

      Socket.emit(`chat:conv:${convId}`, "chat:message_new", {
        conversationId: convId,
      });
      Socket.emit("chat:inbox", "chat:conversation_updated", {
        conversationId: convId,
      });

      // Deliver outbound reply through connected channel integration (e.g. Messenger)
      if (senderType === "agent" || senderType === "ai") {
        const delivery = await sendOutboundChatMessage({
          conversationId: convId,
          text: body,
        });
        if (!delivery.ok) {
          toast.add({
            title: `Saved locally, but delivery failed: ${delivery.error}`,
            type: "error",
          });
        }
      }
    } catch {
      setOptimisticMessages((prev) =>
        prev.map((m) => (m.id === tempId ? { ...m, _status: "failed" } : m)),
      );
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

        {/* Channel / Status Filters with Live Counts */}
        <div className="flex shrink-0 gap-1 overflow-x-auto border-b px-2.5 py-2">
          {(
            [
              { key: "all", label: "All" },
              { key: "unread", label: "Unread" },
              { key: "call", label: "Calls" },
              { key: "social", label: "Social" },
              { key: "web", label: "Web" },
            ] as Array<{ key: InboxFilter; label: string }>
          ).map((f) => {
            const count = filterCounts[f.key];
            const active = filter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-transparent bg-muted/60 text-muted-foreground hover:text-foreground"
                }`}
              >
                <span>{f.label}</span>
                {count > 0 && f.key !== "all" && (
                  <span
                    className={`rounded-full px-1 text-[9px] font-semibold tabular-nums ${
                      active
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-background text-foreground/80"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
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
                const convSource = resolveConvSource(conv);

                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => void handleSelectConv(conv)}
                    className={`flex w-full items-start gap-2.5 px-3 py-3 text-left transition-colors hover:bg-muted/40 ${
                      selected ? "bg-muted/60" : ""
                    }`}
                  >
                    <div className="relative shrink-0">
                      <Avatar className="size-9">
                        {conv.contactAvatar ? (
                          <AvatarImage
                            src={String(conv.contactAvatar)}
                            alt={String(conv.contactName ?? "")}
                            className="object-cover"
                          />
                        ) : null}
                        <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                          {getInitials(String(conv.contactName ?? "?"))}
                        </AvatarFallback>
                      </Avatar>
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 flex size-[18px] items-center justify-center rounded-full ring-2 ring-background ${meta.avatarBadgeClass}`}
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

                      <div className="mt-0.5 flex min-w-0 items-center gap-1.5">
                        {convSource.label ? (
                          <span
                            className="inline-flex max-w-[160px] items-center gap-1 rounded-full border border-border/70 bg-background px-1.5 py-0.5 text-[9px] font-medium text-foreground/80"
                            title={`${meta.label} · ${convSource.label}`}
                          >
                            {convSource.logo ? (
                              <img
                                src={convSource.logo}
                                alt={convSource.label}
                                className="size-3 shrink-0 rounded-full object-cover"
                              />
                            ) : (
                              <span
                                className={`size-2 shrink-0 rounded-full ${meta.dotClass}`}
                              />
                            )}
                            <span className="truncate">
                              {convSource.label}
                            </span>
                          </span>
                        ) : (
                          <span
                            className={`inline-flex items-center rounded border px-1 py-0 text-[9px] font-semibold ${meta.badgeClass}`}
                          >
                            {meta.shortLabel}
                          </span>
                        )}
                        {conv.aiEnabled && (
                          <span
                            className="inline-flex shrink-0 items-center gap-0.5 rounded bg-violet-500/10 px-1 text-[9px] font-medium text-violet-600 dark:text-violet-400"
                            title="AI Auto-Reply Active"
                          >
                            <Bot className="size-2.5" />
                            AI
                          </span>
                        )}
                        {conv.status === "resolved" && (
                          <span className="shrink-0 text-[9px] font-medium text-emerald-600 dark:text-emerald-400">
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
                <Avatar className="size-8 shrink-0">
                  {activeConv.contactAvatar ? (
                    <AvatarImage
                      src={String(activeConv.contactAvatar)}
                      alt={String(activeConv.contactName ?? "")}
                      className="object-cover"
                    />
                  ) : null}
                  <AvatarFallback className="bg-primary/10 text-[11px] font-semibold text-primary">
                    {getInitials(String(activeConv.contactName ?? "?"))}
                  </AvatarFallback>
                </Avatar>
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
                  <div className="flex items-center gap-1.5 truncate text-[11px] text-muted-foreground">
                    {(() => {
                      const activeSource = resolveConvSource(activeConv);
                      if (!activeSource.label) return null;
                      return (
                        <span
                          className="inline-flex shrink-0 items-center gap-1 font-medium text-foreground/80"
                          title={`Received via ${activeSource.label}`}
                        >
                          {activeSource.logo ? (
                            <img
                              src={activeSource.logo}
                              alt={activeSource.label}
                              className="size-3.5 rounded-full border border-border/60 object-cover"
                            />
                          ) : (
                            activeMeta && (
                              <span
                                className={`size-2 rounded-full ${activeMeta.dotClass}`}
                              />
                            )
                          )}
                          <span className="max-w-[160px] truncate">
                            {activeSource.label}
                          </span>
                          <span className="text-muted-foreground/60">·</span>
                        </span>
                      );
                    })()}
                    <span className="truncate">
                      {activeConv.contactPhone ||
                        activeConv.contactHandle ||
                        activeMeta?.label}
                    </span>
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

            {/* Messages Timeline — official shadcn MessageScroller + Message + Bubble */}
            <MessageScrollerProvider
              key={selectedId}
              autoScroll
              defaultScrollPosition="end"
            >
              <MessageScroller className="min-h-0 flex-1 bg-background">
                <MessageScrollerViewport>
                  <MessageScrollerContent className="mx-auto max-w-3xl gap-1 px-4 py-5">
                    {messages.length === 0 ? (
                      <MessageScrollerItem messageId="empty">
                        <Marker variant="separator" className="py-12">
                          <MarkerContent>
                            No messages yet — send a reply below
                          </MarkerContent>
                        </Marker>
                      </MessageScrollerItem>
                    ) : (
                      messages.map((msg: any, idx: number) => {
                        const msgId = String(msg.id);
                        const prev = idx > 0 ? messages[idx - 1] : null;
                        const next =
                          idx < messages.length - 1 ? messages[idx + 1] : null;

                        const dateKey = getDateKey(msg.createdAt);
                        const prevDateKey = prev ? getDateKey(prev.createdAt) : "";
                        const nextDateKey = next ? getDateKey(next.createdAt) : "";
                        const showDateDivider =
                          Boolean(dateKey) && dateKey !== prevDateKey;

                        if (msg.type === "call_log") {
                          const meta = parseJsonSafe<CallMeta>(msg.metaJson, {
                            direction:
                              msg.direction === "outbound"
                                ? "outbound"
                                : "inbound",
                            status: "answered",
                            durationSec: 0,
                            channel: activeConv.channel as ConversationChannel,
                          });
                          const isMissed =
                            meta.status === "missed" ||
                            meta.status === "no_answer";
                          const CallIcon = isMissed
                            ? PhoneMissed
                            : meta.direction === "outbound"
                              ? ArrowUpRight
                              : ArrowDownLeft;

                          return (
                            <MessageScrollerItem key={msgId} messageId={msgId}>
                              <div className="flex flex-col items-center gap-1.5 py-2">
                                {showDateDivider && (
                                  <Marker
                                    variant="separator"
                                    className="mb-2 w-full text-[11px]"
                                  >
                                    <MarkerContent>
                                      {formatDateLabel(dateKey)}
                                    </MarkerContent>
                                  </Marker>
                                )}
                                <Marker
                                  variant="separator"
                                  className="w-full text-xs"
                                >
                                  <MarkerIcon>
                                    <CallIcon />
                                  </MarkerIcon>
                                  <MarkerContent>
                                    {meta.direction} call ·{" "}
                                    {meta.status.replace("_", " ")} ·{" "}
                                    {formatDuration(meta.durationSec)} ·{" "}
                                    {formatMessageTime(msg.createdAt)}
                                  </MarkerContent>
                                </Marker>
                                {canReply && (
                                  <Button
                                    type="button"
                                    size="xs"
                                    variant="outline"
                                    onClick={openCallAction}
                                  >
                                    <Phone data-icon="inline-start" />
                                    Callback
                                  </Button>
                                )}
                              </div>
                            </MessageScrollerItem>
                          );
                        }

                        const isInbound = msg.senderType === "customer";
                        const isAi = msg.senderType === "ai";
                        const senderLabel = isAi
                          ? "Xanifly AI"
                          : String(
                              msg.senderName ??
                                (isInbound
                                  ? activeConv.contactName
                                  : "Agent"),
                            );

                        const sameAsPrev =
                          Boolean(prev) &&
                          prev.type !== "call_log" &&
                          !showDateDivider &&
                          prev.senderType === msg.senderType;
                        const sameAsNext =
                          Boolean(next) &&
                          next.type !== "call_log" &&
                          dateKey === nextDateKey &&
                          next.senderType === msg.senderType;

                        const showAvatar = isInbound && !sameAsPrev;
                        const showFooter =
                          !sameAsNext ||
                          msg._status === "sending" ||
                          msg._status === "failed";
                        const showAiHeader = isAi && !sameAsPrev;

                        return (
                          <MessageScrollerItem
                            key={msgId}
                            messageId={msgId}
                            scrollAnchor={isInbound}
                            className={sameAsPrev ? "mt-0" : "mt-2.5"}
                          >
                            {showDateDivider && (
                              <Marker
                                variant="separator"
                                className="mb-3 w-full text-[11px]"
                              >
                                <MarkerContent>
                                  {formatDateLabel(dateKey)}
                                </MarkerContent>
                              </Marker>
                            )}
                            <Message align={isInbound ? "start" : "end"}>
                              {isInbound && (
                                <MessageAvatar
                                  className={`size-7 min-w-7 translate-y-0! bg-transparent! ${
                                    showAvatar ? "" : "invisible"
                                  }`}
                                >
                                  {showAvatar ? (
                                    <Avatar className="size-7">
                                      {activeConv.contactAvatar ? (
                                        <AvatarImage
                                          src={String(activeConv.contactAvatar)}
                                          alt={senderLabel}
                                          className="object-cover"
                                        />
                                      ) : null}
                                      <AvatarFallback className="text-[10px]">
                                        {getInitials(senderLabel)}
                                      </AvatarFallback>
                                    </Avatar>
                                  ) : null}
                                </MessageAvatar>
                              )}
                              <MessageContent className="gap-1">
                                {showAiHeader && (
                                  <MessageHeader className="px-1">
                                    <TraceLine className="text-[11px]">
                                      <TraceIcon>
                                        <Sparkles />
                                      </TraceIcon>
                                      <TraceTitle>AI Auto-Reply</TraceTitle>
                                    </TraceLine>
                                  </MessageHeader>
                                )}
                                <Bubble
                                  align={isInbound ? "start" : "end"}
                                  variant={
                                    msg._status === "failed"
                                      ? "destructive"
                                      : isInbound
                                        ? "muted"
                                        : isAi
                                          ? "tinted"
                                          : "default"
                                  }
                                >
                                  <BubbleContent
                                    className={`rounded-2xl px-3.5 py-2 text-[13px] leading-relaxed whitespace-pre-wrap ${
                                      msg._status === "sending" ? "opacity-80" : ""
                                    }`}
                                  >
                                    {msg.body}
                                  </BubbleContent>
                                </Bubble>
                                {showFooter && (
                                  <MessageFooter className="gap-1 px-1 text-[10px]">
                                    <span>
                                      {formatMessageTime(msg.createdAt)}
                                    </span>
                                    {!isInbound &&
                                      (msg._status === "sending" ? (
                                        <Clock className="size-2.5 animate-pulse" />
                                      ) : msg._status === "failed" ? (
                                        <AlertCircle className="size-2.5 text-destructive" />
                                      ) : (
                                        <Check className="size-2.5 opacity-70" />
                                      ))}
                                  </MessageFooter>
                                )}
                              </MessageContent>
                            </Message>
                          </MessageScrollerItem>
                        );
                      })
                    )}
                    {typingLabel && (
                      <MessageScrollerItem messageId="__typing__">
                        <Message align="start">
                          <MessageAvatar className="size-7 min-w-7 translate-y-0!">
                            <Avatar className="size-7">
                              {activeConv.contactAvatar ? (
                                <AvatarImage
                                  src={String(activeConv.contactAvatar)}
                                  alt={typingLabel}
                                  className="object-cover"
                                />
                              ) : null}
                              <AvatarFallback className="text-[10px]">
                                {getInitials(typingLabel)}
                              </AvatarFallback>
                            </Avatar>
                          </MessageAvatar>
                          <MessageContent className="gap-1">
                            <Bubble align="start" variant="muted">
                              <BubbleContent className="flex items-center gap-1.5 rounded-2xl px-3.5 py-2.5">
                                <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/70 [animation-delay:-0.2s]" />
                                <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/70 [animation-delay:-0.1s]" />
                                <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/70" />
                              </BubbleContent>
                            </Bubble>
                            <MessageFooter className="px-1 text-[10px]">
                              {typingLabel} is typing…
                            </MessageFooter>
                          </MessageContent>
                        </Message>
                      </MessageScrollerItem>
                    )}
                  </MessageScrollerContent>
                </MessageScrollerViewport>
                <MessageScrollerButton />
              </MessageScroller>
            </MessageScrollerProvider>

            {/* Sleek Unified Composer (shadcn InputGroup) */}
            {canReply && (
              <div className="shrink-0 bg-background px-4 pb-4 pt-2">
                <div className="mx-auto max-w-3xl">
                  <InputGroup className="rounded-2xl border bg-card shadow-xs focus-within:border-ring/60">
                    <InputGroupTextarea
                      rows={1}
                      value={composer}
                      onChange={(e) => handleComposerChange(e.target.value)}
                      placeholder="Write a message…"
                      className="min-h-[46px] max-h-36 resize-none px-4 pt-3 pb-1 text-[13px]"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          void handleSend("agent");
                        }
                      }}
                    />
                    <InputGroupAddon
                      align="block-end"
                      className="justify-between px-2.5 pb-2 pt-1"
                    >
                      <div className="flex items-center gap-1">
                        <Popover open={quickOpen} onOpenChange={setQuickOpen}>
                          <PopoverTrigger
                            render={
                              <InputGroupButton
                                size="sm"
                                variant="ghost"
                                className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                              />
                            }
                          >
                            <Zap className="size-3.5" />
                            <span>Replies</span>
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

                        <Popover open={moreOpen} onOpenChange={setMoreOpen}>
                          <PopoverTrigger
                            render={
                              <InputGroupButton
                                size="icon-sm"
                                variant="ghost"
                                title="More options"
                                className="size-7 text-muted-foreground hover:text-foreground"
                              />
                            }
                          >
                            <MoreHorizontal className="size-4" />
                          </PopoverTrigger>
                          <PopoverContent
                            align="start"
                            side="top"
                            className="w-48 gap-1 rounded-xl p-1.5"
                          >
                            <button
                              type="button"
                              disabled={!composer.trim() || sending}
                              onClick={() => {
                                setMoreOpen(false);
                                void handleSend("ai");
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors hover:bg-muted disabled:opacity-40"
                            >
                              <Sparkles className="size-3.5 text-primary" />
                              Send as AI (test)
                            </button>
                            <button
                              type="button"
                              disabled={!composer.trim() || sending}
                              onClick={() => {
                                setMoreOpen(false);
                                void handleSend("customer");
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors hover:bg-muted disabled:opacity-40"
                            >
                              <MessageSquarePlus className="size-3.5 text-muted-foreground" />
                              Simulate Customer
                            </button>
                          </PopoverContent>
                        </Popover>
                      </div>

                      <div className="flex items-center gap-2">
                        {activeConv.aiEnabled && (
                          <span className="hidden text-[10px] text-muted-foreground md:inline">
                            Reply pauses AI
                          </span>
                        )}
                        <InputGroupButton
                          size="icon-sm"
                          variant="default"
                          disabled={!composer.trim() || sending}
                          onClick={() => void handleSend("agent")}
                          className="size-8 rounded-full"
                          aria-label="Send message"
                        >
                          {sending ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <Send className="size-3.5" />
                          )}
                        </InputGroupButton>
                      </div>
                    </InputGroupAddon>
                  </InputGroup>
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
                <Avatar className="size-16">
                  {activeConv.contactAvatar ? (
                    <AvatarImage
                      src={String(activeConv.contactAvatar)}
                      alt={String(activeConv.contactName ?? "")}
                      className="object-cover"
                    />
                  ) : null}
                  <AvatarFallback className="bg-primary/10 text-base font-bold text-primary">
                    {getInitials(String(activeConv.contactName ?? "?"))}
                  </AvatarFallback>
                </Avatar>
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

              {(() => {
                const activeSource = resolveConvSource(activeConv);
                if (!activeSource.label) return null;
                return (
                  <div className="flex items-center gap-2.5 rounded-lg border bg-background px-3 py-2">
                    <Avatar className="size-7 shrink-0">
                      {activeSource.logo ? (
                        <AvatarImage
                          src={activeSource.logo}
                          alt={activeSource.label}
                          className="object-cover"
                        />
                      ) : null}
                      <AvatarFallback className="text-[10px] font-semibold">
                        {getInitials(activeSource.label)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] text-muted-foreground">
                        Source Page / Channel
                      </div>
                      <div className="truncate text-xs font-medium">
                        {activeSource.label}
                      </div>
                    </div>
                  </div>
                );
              })()}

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
