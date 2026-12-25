import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowDownLeft,
  ArrowUpRight,
  Ban,
  Bell,
  Bot,
  Check,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Download,
  FileText,
  Info,
  Keyboard,
  Loader2,
  Mail,
  MapPin,
  MessageSquarePlus,
  MoreHorizontal,
  Package,
  Phone,
  PhoneMissed,
  PlugZap,
  Plus,
  Search,
  Send,
  Settings,
  ShoppingBag,
  Sparkles,
  SquarePen,
  Trash2,
  UserPlus,
  Volume2,
  X,
  Zap,
} from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
import {
  Auth,
  Confirm,
  Drawer,
  Socket,
  orgBranchHref,
  type SocketStatus,
} from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  Bubble,
  BubbleContent,
  Button,
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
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
  Popover,
  PopoverContent,
  PopoverTrigger,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Switch,
  Textarea,
  toast,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "xanos/ui";
import {
  DEFAULT_CHAT_SETTINGS,
  getChatContactDetails,
  getChatIntegrationSources,
  saveChatUserSettings,
  sendChatTypingAction,
  sendOutboundChatMessage,
  type ChatOrderSummary,
  type ChatPurchasedProduct,
  type ChatUserSettings,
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
import {
  ChatVideoPlayer,
  VoiceMessagePlayer,
} from "../components/ChatMediaPlayers";
import { chatPermission } from "../permission";

type InboxFilter = "all" | "unread" | "pending" | "resolved";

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
  _realId?: number;
};

function countOnlyEmojis(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  // Remove whitespace and check if every remaining grapheme is an emoji sequence
  const compact = trimmed.replace(/\s+/g, "");
  if (!compact || /[A-Za-z0-9]/.test(compact)) return 0;
  const emojiSeqRegex =
    /^(?:\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*)+$/u;
  if (!emojiSeqRegex.test(compact)) return 0;
  const matches = compact.match(
    /\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*/gu,
  );
  return matches?.length ?? 0;
}

type ParsedMessageMedia =
  | { kind: "gif" | "sticker" | "image" | "audio" | "video"; url: string }
  | { kind: "file"; url: string; fileName: string }
  | { kind: "location"; url: string; label: string }
  | null;

function getStandaloneMedia(msg: any): ParsedMessageMedia {
  const attUrl = String(msg?.attachmentUrl ?? "").trim();
  const body = String(msg?.body ?? "").trim();
  const meta = parseJsonSafe<Record<string, any>>(msg?.metaJson, {});
  const attType = String(meta?.attachmentType ?? "").toLowerCase();

  if (attType === "location" && attUrl) {
    return {
      kind: "location",
      url: attUrl,
      label: body || "Shared location",
    };
  }

  if (attUrl) {
    if (attType === "sticker") return { kind: "sticker", url: attUrl };
    if (attType === "gif" || /\.gif(\?|$)/i.test(attUrl)) {
      return { kind: "gif", url: attUrl };
    }
    if (
      attType === "audio" ||
      /audioclip/i.test(attUrl) ||
      /\.(mp3|wav|ogg|m4a|aac|opus)(\?|$)/i.test(attUrl)
    ) {
      return { kind: "audio", url: attUrl };
    }
    if (
      attType === "video" ||
      /\.(mp4|mov|webm|mkv)(\?|$)/i.test(attUrl)
    ) {
      return { kind: "video", url: attUrl };
    }
    if (
      msg?.type === "image" ||
      attType === "image" ||
      /\.(png|jpe?g|webp|bmp|avif)(\?|$)/i.test(attUrl)
    ) {
      return { kind: "image", url: attUrl };
    }
    let fallbackName = String(meta?.fileName ?? body ?? "").trim();
    if (!fallbackName) {
      try {
        fallbackName =
          decodeURIComponent(new URL(attUrl).pathname.split("/").pop() ?? "") ||
          "Attachment";
      } catch {
        fallbackName = "Attachment";
      }
    }
    return { kind: "file", url: attUrl, fileName: fallbackName };
  }

  if (msg?.type === "gif" && /^https?:\/\/\S+$/i.test(body)) {
    return { kind: "gif", url: body };
  }

  if (
    /^https?:\/\/\S+\.gif(\?\S*)?$/i.test(body) ||
    /^https?:\/\/(?:media\d*\.giphy\.com|i\.giphy\.com|media\.tenor\.com|c\.tenor\.com)\/\S+$/i.test(
      body,
    )
  ) {
    return { kind: "gif", url: body };
  }
  return null;
}

function formatRemainingTime(until: unknown, nowMs: number): string | null {
  if (!until) return null;
  const targetMs = new Date(String(until)).getTime();
  if (Number.isNaN(targetMs)) return null;
  const effectiveNow = Math.max(nowMs, Date.now());
  const diffMs = targetMs - effectiveNow;
  if (diffMs <= 0) return null;
  const totalSec = Math.ceil(diffMs / 1000);
  if (totalSec < 3600) {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function isGroupableImage(msg: any): string | null {
  if (!msg || msg.type === "call_log") return null;
  const m = getStandaloneMedia(msg);
  return m?.kind === "image" ? m.url : null;
}

function canPairInAlbum(a: any, b: any): boolean {
  if (!a || !b) return false;
  if (a.senderType !== b.senderType) return false;
  if (getDateKey(a.createdAt) !== getDateKey(b.createdAt)) return false;
  const ta = new Date(String(a.createdAt ?? "")).getTime();
  const tb = new Date(String(b.createdAt ?? "")).getTime();
  if (Number.isNaN(ta) || Number.isNaN(tb)) return false;
  return Math.abs(tb - ta) <= 30_000;
}

function formatHoverTimestamp(value: unknown): string {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(d.getTime())) return "";
  const timeStr = d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  const now = new Date();
  if (getDateKey(d) === getDateKey(now)) return timeStr;
  const dateStr = d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(d.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
  });
  return `${dateStr}, ${timeStr}`;
}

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
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [blockedOpen, setBlockedOpen] = useState(false);
  const [aiMenuOpen, setAiMenuOpen] = useState(false);
  const [previewMedia, setPreviewMedia] = useState<{
    url: string;
    alt: string;
  } | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [notesDraft, setNotesDraft] = useState("");
  const [rtStatus, setRtStatus] = useState<SocketStatus>(() => Socket.status());
  const [typingLabel, setTypingLabel] = useState<string | null>(null);
  const [optimisticMessages, setOptimisticMessages] = useState<
    OptimisticMessage[]
  >([]);
  const realToClientKeyRef = useRef<Map<number, string>>(new Map());
  const [chatSettings, setChatSettings] = useState<ChatUserSettings>(() => {
    const saved = (workspace?.preferences as any)?.chat;
    return saved && typeof saved === "object"
      ? { ...DEFAULT_CHAT_SETTINGS, ...saved }
      : DEFAULT_CHAT_SETTINGS;
  });

  useEffect(() => {
    const saved = (workspace?.preferences as any)?.chat;
    if (saved && typeof saved === "object") {
      setChatSettings({ ...DEFAULT_CHAT_SETTINGS, ...saved });
    }
  }, [workspace?.preferences]);

  const updateChatSetting = async <K extends keyof ChatUserSettings>(
    key: K,
    value: ChatUserSettings[K],
  ) => {
    const next: ChatUserSettings = { ...chatSettings, [key]: value };
    setChatSettings(next);

    if (
      key === "desktopNotifications" &&
      value === true &&
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "default"
    ) {
      void Notification.requestPermission().catch(() => {});
    }

    const profileId = Number((workspace as any)?.profileId ?? 0);
    if (profileId > 0) {
      await saveChatUserSettings({ profileId, settings: next });
    }
  };
  const typingClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const stopTypingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSendingTypingRef = useRef<boolean>(false);
  const lastTypingSentAtRef = useRef<number>(0);
  const CONV_PAGE_SIZE = 25;
  const MSG_PAGE_SIZE = 30;

  const timelineWrapRef = useRef<HTMLDivElement | null>(null);
  const inboxWrapRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef<boolean>(true);
  const needsInitialScrollRef = useRef<boolean>(true);
  const prevScrollHeightRef = useRef<number | null>(null);
  const [showScrollDown, setShowScrollDown] = useState(false);
  const [convLimit, setConvLimit] = useState(CONV_PAGE_SIZE);
  const [msgLimit, setMsgLimit] = useState(MSG_PAGE_SIZE);

  const getTimelineViewport = () =>
    timelineWrapRef.current?.querySelector<HTMLElement>(
      '[data-slot="scroll-area-viewport"]',
    ) ?? null;

  const scrollTimelineToBottom = (behavior: ScrollBehavior = "auto") => {
    const vp = getTimelineViewport();
    if (!vp) return;
    if (behavior === "auto") {
      vp.scrollTop = vp.scrollHeight;
    } else {
      vp.scrollTo({ top: vp.scrollHeight, behavior });
    }
    isNearBottomRef.current = true;
    setShowScrollDown(false);
  };

  const convState = useSync(async () => {
    if (!orgId) return [] as any[];
    return ChatConversationModel.find({
      where: { organization: orgId },
      order: { lastMessageAt: "desc" },
      limit: { take: convLimit },
    });
  }, [orgId, convLimit]);
  const hasMoreConvs = (convState.data?.length ?? 0) >= convLimit;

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

  const contactDetailsState = useSync(async () => {
    if (!orgId || !selectedId) return null;
    return getChatContactDetails({ orgId, conversationId: selectedId });
  }, [orgId, selectedId]);
  const contactDetails = contactDetailsState.data;

  const sourceMap = useMemo(() => {
    const map = new Map<string, { label: string; logo: string | null }>();
    for (const s of sourcesState.data ?? []) {
      if (s.identifier) {
        map.set(s.identifier, { label: s.label, logo: s.logo });
      }
    }
    return map;
  }, [sourcesState.data]);

  const resolveConvSource = (
    conv: any,
  ): { label: string | null; logo: string | null } => {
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
      rawSourceLabel ||
      null;
    const logo = matched?.logo || rawSourceAvatar || null;
    return { label, logo };
  };

  const conversations = convState.data ?? [];
  const cannedReplies = repliesState.data ?? [];

  const blockedConversations = useMemo(
    () => conversations.filter((c: any) => Boolean(c.isBlocked)),
    [conversations],
  );

  const filterCounts = useMemo(() => {
    let all = 0;
    let unread = 0;
    let pending = 0;
    let resolved = 0;
    for (const c of conversations) {
      if (c.isBlocked) continue;
      const status = String(c.status ?? "open");
      if (status !== "resolved") all++;
      if (Number(c.unreadCount ?? 0) > 0 && status !== "resolved") unread++;
      if (status === "pending") pending++;
      if (status === "resolved") resolved++;
    }
    return { all, unread, pending, resolved };
  }, [conversations]);

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((c: any) => {
      if (c.isBlocked) return false;
      const status = String(c.status ?? "open");
      if (!q && filter === "all" && status === "resolved") return false;
      if (
        filter === "unread" &&
        (Number(c.unreadCount ?? 0) <= 0 || status === "resolved")
      ) {
        return false;
      }
      if (filter === "pending" && status !== "pending") return false;
      if (filter === "resolved" && status !== "resolved") return false;
      if (!q) return true;
      const src = resolveConvSource(c);
      const hay =
        `${c.contactName ?? ""} ${c.contactPhone ?? ""} ${c.contactHandle ?? ""} ${src.label ?? ""} ${c.lastMessagePreview ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [conversations, filter, search, sourceMap]);

  const activeConv = useMemo(
    () => conversations.find((c: any) => Number(c.id) === selectedId) ?? null,
    [conversations, selectedId],
  );

  // Auto-select first conversation on desktop when none selected
  useEffect(() => {
    if (
      selectedId === null &&
      conversations.length > 0 &&
      typeof window !== "undefined" &&
      window.innerWidth >= 1024
    ) {
      setSelectedId(Number(conversations[0].id));
    }
  }, [conversations, selectedId]);

  useEffect(() => {
    setNotesDraft(
      typeof activeConv?.notes === "string" ? activeConv.notes : "",
    );
  }, [activeConv?.id, activeConv?.notes]);

  // Live 1s AI pause countdown clock whenever aiPausedUntil is active
  useEffect(() => {
    if (!activeConv?.aiPausedUntil) return;
    const targetMs = new Date(String(activeConv.aiPausedUntil)).getTime();
    if (Number.isNaN(targetMs) || targetMs <= Date.now()) return;
    setNowTick(Date.now());
    const id = setInterval(() => {
      const now = Date.now();
      setNowTick(now);
      if (now >= targetMs) {
        clearInterval(id);
      }
    }, 1_000);
    return () => clearInterval(id);
  }, [activeConv?.id, activeConv?.aiPausedUntil]);

  // Reset message limit & require fresh bottom scroll when switching conversation
  useEffect(() => {
    setMsgLimit(MSG_PAGE_SIZE);
    prevScrollHeightRef.current = null;
    needsInitialScrollRef.current = true;
    isNearBottomRef.current = true;
  }, [selectedId]);

  const msgState = useSync(async () => {
    if (!orgId || !selectedId) return [] as any[];
    const latest = await ChatMessageModel.find({
      where: { organization: orgId, conversation: selectedId },
      order: { createdAt: "desc" },
      limit: { take: msgLimit },
    });
    return [...(latest ?? [])].reverse();
  }, [orgId, selectedId, msgLimit]);
  const hasMoreMsgs = (msgState.data?.length ?? 0) >= msgLimit;

  const serverMessages = msgState.data ?? [];
  const messages = useMemo(() => {
    const serverIds = new Set<number>(
      serverMessages.map((m: any) => Number(m?.id)).filter((n: number) => n > 0),
    );
    const pending = optimisticMessages.filter(
      (m) =>
        m.conversationId === selectedId &&
        !(m._realId && serverIds.has(m._realId)),
    );
    return pending.length > 0
      ? [...serverMessages, ...pending]
      : serverMessages;
  }, [serverMessages, optimisticMessages, selectedId]);

  // Preserve scroll position after older messages prepend at top
  useEffect(() => {
    const prevHeight = prevScrollHeightRef.current;
    if (prevHeight === null) return;
    const vp = getTimelineViewport();
    if (!vp) return;
    requestAnimationFrame(() => {
      const nextHeight = vp.scrollHeight;
      if (nextHeight > prevHeight) {
        vp.scrollTop += nextHeight - prevHeight;
      }
      prevScrollHeightRef.current = null;
    });
  }, [serverMessages.length]);

  // Scroll-down to load more conversations in the inbox list
  useEffect(() => {
    const wrap = inboxWrapRef.current;
    const vp = wrap?.querySelector<HTMLElement>(
      '[data-slot="scroll-area-viewport"]',
    );
    if (!vp) return;
    const onScroll = () => {
      if (!hasMoreConvs || convState.isLoading) return;
      const distance = vp.scrollHeight - vp.scrollTop - vp.clientHeight;
      if (distance < 120) {
        setConvLimit((prev) => prev + CONV_PAGE_SIZE);
      }
    };
    vp.addEventListener("scroll", onScroll, { passive: true });
    return () => vp.removeEventListener("scroll", onScroll);
  }, [hasMoreConvs, convState.isLoading]);

  // Mark active conversation as read ONLY when user is at bottom & tab is visible
  const markActiveAsReadIfVisible = () => {
    if (!activeConv) return;
    const unread = Number(activeConv.unreadCount ?? 0);
    if (unread <= 0) return;
    if (!isNearBottomRef.current) return;
    if (typeof document !== "undefined" && document.visibilityState !== "visible") {
      return;
    }
    const convId = Number(activeConv.id);
    void ChatConversationModel.update({
      where: { id: convId },
      data: { unreadCount: 0 },
    })
      .then(() => convState.reload())
      .catch(() => {});
  };

  useEffect(() => {
    markActiveAsReadIfVisible();
  }, [activeConv?.id, activeConv?.unreadCount, showScrollDown]);

  // Also re-check when returning to the browser tab
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        markActiveAsReadIfVisible();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [activeConv?.id, activeConv?.unreadCount]);

  // Track near-bottom AND scroll-up to load older messages
  useEffect(() => {
    const vp = getTimelineViewport();
    if (!vp) return;
    const onScroll = () => {
      const distance = vp.scrollHeight - vp.scrollTop - vp.clientHeight;
      const near = distance < 360;
      isNearBottomRef.current = near;
      setShowScrollDown(!near);

      if (
        !needsInitialScrollRef.current &&
        vp.scrollTop < 80 &&
        hasMoreMsgs &&
        !msgState.isLoading &&
        prevScrollHeightRef.current === null
      ) {
        prevScrollHeightRef.current = vp.scrollHeight;
        setMsgLimit((prev) => prev + MSG_PAGE_SIZE);
      }
    };
    vp.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => vp.removeEventListener("scroll", onScroll);
  }, [selectedId, hasMoreMsgs, msgState.isLoading]);

  // Guaranteed bottom scroll on reload / conversation switch once messages paint
  useEffect(() => {
    if (!selectedId || messages.length === 0) return;
    if (!needsInitialScrollRef.current) return;

    const raf1 = requestAnimationFrame(() => {
      scrollTimelineToBottom("auto");
      requestAnimationFrame(() => {
        scrollTimelineToBottom("auto");
      });
    });
    const timer = setTimeout(() => {
      scrollTimelineToBottom("auto");
      needsInitialScrollRef.current = false;
    }, 120);

    return () => {
      cancelAnimationFrame(raf1);
      clearTimeout(timer);
    };
  }, [selectedId, messages.length]);

  const lastMessageId =
    messages.length > 0 ? String(messages[messages.length - 1]?.id ?? "") : "";

  // Scroll to bottom when new messages or typing indicator arrive (if near bottom and not prepending older)
  useEffect(() => {
    if (
      !selectedId ||
      needsInitialScrollRef.current ||
      !isNearBottomRef.current ||
      prevScrollHeightRef.current !== null
    ) {
      return;
    }
    scrollTimelineToBottom("auto");
    const raf1 = requestAnimationFrame(() => {
      scrollTimelineToBottom("auto");
      requestAnimationFrame(() => scrollTimelineToBottom("auto"));
    });
    const timer = setTimeout(() => {
      if (isNearBottomRef.current) scrollTimelineToBottom("auto");
    }, 60);
    const timer2 = setTimeout(() => {
      if (isNearBottomRef.current) scrollTimelineToBottom("auto");
    }, 220);
    return () => {
      cancelAnimationFrame(raf1);
      clearTimeout(timer);
      clearTimeout(timer2);
    };
  }, [lastMessageId, messages.length, typingLabel, selectedId]);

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

    if (
      (String(conv.channel ?? "") === "messenger" ||
        String(conv.channel ?? "") === "instagram" ||
        String(conv.channel ?? "") === "telegram") &&
      chatSettings.sendTypingIndicator
    ) {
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
    if (
      !isSendingTypingRef.current ||
      now - lastTypingSentAtRef.current >= 3000
    ) {
      isSendingTypingRef.current = true;
      lastTypingSentAtRef.current = now;

      Socket.emit(`chat:conv:${convId}`, "chat:typing", {
        conversationId: convId,
        senderName: user?.name ?? "Agent",
        isTyping: true,
      });

      if (
        (String(activeConv.channel ?? "") === "messenger" ||
          String(activeConv.channel ?? "") === "instagram" ||
          String(activeConv.channel ?? "") === "telegram") &&
        chatSettings.sendTypingIndicator
      ) {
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
    requestAnimationFrame(() => scrollTimelineToBottom("smooth"));

    try {
      const created: any = await ChatMessageModel.create({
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
      const createdRow = Array.isArray(created) ? created[0] : created;
      const createdId = Number(createdRow?.id ?? 0);
      if (createdId > 0) {
        realToClientKeyRef.current.set(createdId, tempId);
        setOptimisticMessages((prev) =>
          prev.map((m) => (m.id === tempId ? { ...m, _realId: createdId } : m)),
        );
      }
      await ChatConversationModel.update({
        where: { id: convId },
        data: {
          lastMessagePreview: body.slice(0, 240),
          lastMessageAt: new Date(),
          // Rolling 5-minute pause whenever a human agent replies (resets to 5 min on each reply)
          ...(senderType === "agent" &&
          (activeConv.aiEnabled || activeConv.aiPausedUntil) &&
          chatSettings.autoPauseAiOnReply
            ? {
                aiEnabled: true,
                aiPausedUntil: new Date(Date.now() + 5 * 60_000),
              }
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

  const handleToggleBlock = (conv: any) => {
    if (!conv || !canReply) return;
    const convId = Number(conv.id);
    const name = String(conv.contactName ?? "this contact");
    const isCurrentlyBlocked = Boolean(conv.isBlocked);

    if (isCurrentlyBlocked) {
      void (async () => {
        await ChatConversationModel.update({
          where: { id: convId },
          data: { isBlocked: false, blockedAt: null },
        });
        toast.add({ title: `${name} unblocked.`, type: "success" });
        await convState.reload();
        Socket.emit("chat:inbox", "chat:conversation_updated", {
          conversationId: convId,
        });
      })();
      return;
    }

    Confirm.danger({
      title: `Block ${name}?`,
      description:
        "Future messages from this contact will be ignored and this conversation will move to your Blocked List.",
      confirmText: "Block Contact",
      onConfirm: async () => {
        await ChatConversationModel.update({
          where: { id: convId },
          data: {
            isBlocked: true,
            blockedAt: new Date(),
            aiEnabled: false,
            aiPausedUntil: null,
            unreadCount: 0,
          },
        });
        toast.add({ title: `${name} blocked.`, type: "success" });
        if (selectedId === convId) setSelectedId(null);
        await convState.reload();
        Socket.emit("chat:inbox", "chat:conversation_updated", {
          conversationId: convId,
        });
      },
    });
  };

  const handleToggleAi = async (next: boolean) => {
    if (!activeConv || !canReply) return;
    await ChatConversationModel.update({
      where: { id: Number(activeConv.id) },
      data: { aiEnabled: next, aiPausedUntil: null },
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

  const handlePauseAiFor = async (minutes: number | null) => {
    if (!activeConv || !canReply) return;
    const pausedUntil =
      minutes && minutes > 0 ? new Date(Date.now() + minutes * 60_000) : null;
    await ChatConversationModel.update({
      where: { id: Number(activeConv.id) },
      data: { aiEnabled: false, aiPausedUntil: pausedUntil },
    });
    setAiMenuOpen(false);
    toast.add({
      title: minutes
        ? `AI paused for ${minutes === 5 ? "5 min" : minutes === 30 ? "30 min" : minutes === 120 ? "2 hours" : "24 hours"}`
        : "AI paused until resumed",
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

  const chatBaseHref = `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/chat`;
  const activeMeta = activeConv
    ? (CHANNEL_META[activeConv.channel as ConversationChannel] ??
      CHANNEL_META.web)
    : null;
  const ActiveChannelIcon = activeMeta?.icon;

  return (
    <div className="flex h-full min-h-0 w-full overflow-hidden bg-muted/30 dark:bg-background">
      {/* COLUMN 1: Messenger-style Inbox List */}
      <div
        className={`flex h-full min-h-0 w-full shrink-0 flex-col border-r border-border/70 bg-card lg:w-[340px] xl:w-[360px] ${
          selectedId ? "hidden lg:flex" : "flex"
        }`}
      >
        {/* Top Title + Action Icons (Messenger style) */}
        <div className="flex h-16 shrink-0 items-center justify-between px-4 pt-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-bold tracking-tight">Chats</h1>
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
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-9 rounded-full bg-muted/70 text-foreground hover:bg-muted"
              title="Quick Replies"
              onClick={() => navigate(`${chatBaseHref}/canned-replies`)}
            >
              <Zap className="size-[18px]" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-9 rounded-full bg-muted/70 text-foreground hover:bg-muted"
              title="Chat Settings"
              onClick={() => setSettingsOpen(true)}
            >
              <Settings className="size-[18px]" />
            </Button>
            {canReply && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-9 rounded-full bg-muted/70 text-foreground hover:bg-muted"
                title="New / Simulate Conversation"
                onClick={openCreateConversation}
              >
                <SquarePen className="size-[18px]" />
              </Button>
            )}
          </div>
        </div>

        {/* Pill Search Bar (Messenger style) */}
        <div className="shrink-0 px-4 pb-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Messenger & chats"
              className="h-9 rounded-full border-0 bg-muted/70 pl-9 pr-4 text-[13px] shadow-none placeholder:text-muted-foreground/80 focus-visible:bg-muted focus-visible:ring-1 focus-visible:ring-border"
            />
          </div>
        </div>

        {/* Messenger-style Filter Pills (4 clean tabs, no scroll) */}
        <div className="flex shrink-0 items-center justify-between gap-1 px-4 pb-3">
          {(
            [
              { key: "all", label: "All" },
              { key: "unread", label: "Unread" },
              { key: "pending", label: "Pending" },
              { key: "resolved", label: "Resolved" },
            ] as Array<{ key: InboxFilter; label: string }>
          ).map((f) => {
            const count = filterCounts[f.key];
            const active = filter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={`inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-full px-2 py-1.5 text-[12px] font-semibold transition-colors ${
                  active
                    ? "bg-[#0084FF]/15 text-[#0084FF] dark:bg-[#0084FF]/25 dark:text-[#4599FF]"
                    : "text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                }`}
              >
                <span>{f.label}</span>
                {count > 0 && f.key !== "all" && (
                  <span
                    className={`rounded-full px-1.5 py-0 text-[10px] font-semibold tabular-nums ${
                      active
                        ? "bg-[#0084FF]/20 text-[#0084FF] dark:text-[#75B2FF]"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div ref={inboxWrapRef} className="min-h-0 flex-1">
          <ScrollArea className="h-full w-full">
            {convState.isLoading && conversations.length === 0 ? (
              <div className="flex flex-col gap-1 px-2 pb-3">
                {Array.from({ length: 7 }).map((_, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-3 rounded-xl px-2.5 py-2.5"
                  >
                    <Skeleton className="size-10 shrink-0 rounded-full" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <Skeleton className="h-3.5 w-28 rounded-full" />
                        <Skeleton className="h-2.5 w-8 rounded-full" />
                      </div>
                      <Skeleton
                        className={`h-3 rounded-full ${i % 2 === 0 ? "w-4/5" : "w-3/5"}`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="mx-3 my-4 rounded-2xl bg-muted/50 px-5 py-10 text-center">
                <div className="mx-auto mb-2.5 flex size-10 items-center justify-center rounded-full bg-background/80 text-muted-foreground">
                  <MessageSquarePlus className="size-5" />
                </div>
                <div className="text-[13.5px] font-semibold text-foreground">
                  {filter === "unread"
                    ? "No unread messages"
                    : filter === "pending"
                      ? "No pending chats"
                      : filter === "resolved"
                        ? "No resolved chats"
                        : "No conversations yet"}
                </div>
                <p className="mt-1 text-[12px] text-muted-foreground">
                  {filter === "unread"
                    ? "You're all caught up."
                    : "New conversations will appear here."}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-0.5 px-2 pb-3">
                {filteredConversations.map((conv: any) => {
                  const id = Number(conv.id);
                  const selected = id === selectedId;
                  const ch = (conv.channel as ConversationChannel) ?? "web";
                  const meta = CHANNEL_META[ch] ?? CHANNEL_META.web;
                  const Icon = meta.icon;
                  const unread = Number(conv.unreadCount ?? 0);
                  const isUnread =
                    unread > 0 && (id !== selectedId || showScrollDown);
                  const convSource = resolveConvSource(conv);

                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => void handleSelectConv(conv)}
                      className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors ${
                        selected
                          ? "bg-[#0084FF]/10 hover:bg-[#0084FF]/15 dark:bg-muted/80 dark:hover:bg-muted"
                          : "hover:bg-muted/60"
                      }`}
                    >
                      <div className="relative shrink-0">
                        <Avatar className="size-10">
                          {conv.contactAvatar ? (
                            <AvatarImage
                              src={String(conv.contactAvatar)}
                              alt={String(conv.contactName ?? "")}
                              className="object-cover"
                            />
                          ) : null}
                          <AvatarFallback className="bg-primary/10 text-[13px] font-semibold text-primary">
                            {getInitials(String(conv.contactName ?? "?"))}
                          </AvatarFallback>
                        </Avatar>
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 flex size-[17px] items-center justify-center rounded-full ring-2 ring-background ${meta.avatarBadgeClass}`}
                          title={meta.label}
                        >
                          <Icon className="size-2.5" />
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`truncate text-[14px] leading-snug ${
                              isUnread
                                ? "font-bold text-foreground"
                                : "font-semibold text-foreground/95"
                            }`}
                          >
                            {conv.contactName}
                          </span>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {convSource.logo ? (
                              <img
                                src={convSource.logo}
                                alt={convSource.label ?? ""}
                                title={convSource.label ?? undefined}
                                className="size-3.5 rounded-full object-cover ring-1 ring-border/60"
                              />
                            ) : null}
                            <span
                              className={`text-[11px] ${
                                isUnread
                                  ? "font-semibold text-[#0084FF]"
                                  : "text-muted-foreground"
                              }`}
                            >
                              {formatRelativeTime(
                                conv.lastMessageAt ?? conv.createdAt,
                              )}
                            </span>
                          </div>
                        </div>

                        <div className="mt-0.5 flex items-center gap-1.5">
                          <p
                            className={`min-w-0 flex-1 truncate text-[12.5px] leading-snug ${
                              isUnread
                                ? "font-semibold text-foreground"
                                : "font-normal text-foreground/70"
                            }`}
                          >
                            {conv.lastMessagePreview || "No messages yet"}
                          </p>
                          {isUnread && (
                            <span className="size-2.5 shrink-0 rounded-full bg-[#0084FF]" />
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
                {hasMoreConvs && (
                  <div className="flex items-center justify-center py-3">
                    {convState.isLoading ? (
                      <Loader2 className="size-4 animate-spin text-muted-foreground" />
                    ) : (
                      <span className="text-[11px] text-muted-foreground">
                        Scroll for more…
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}
          </ScrollArea>
        </div>
      </div>

      {/* COLUMN 2: Messenger-style Conversation Timeline */}
      <div
        className={`flex h-full min-h-0 min-w-0 flex-1 flex-col ${
          !selectedId ? "hidden lg:flex" : "flex"
        }`}
      >
        {!activeConv ? (
          convState.isLoading && conversations.length === 0 ? (
            <div className="flex h-full min-h-0 flex-1 flex-col">
              <div className="flex h-16 shrink-0 items-center justify-between border-b px-4 sm:px-5">
                <div className="flex items-center gap-3">
                  <Skeleton className="size-9 rounded-full" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-3.5 w-32 rounded-full" />
                    <Skeleton className="h-2.5 w-24 rounded-full" />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Skeleton className="h-8 w-20 rounded-full" />
                  <Skeleton className="size-8 rounded-full" />
                </div>
              </div>
              <div className="flex flex-1 flex-col justify-end gap-3 p-4 sm:p-6">
                <div className="flex items-end gap-2">
                  <Skeleton className="size-7 rounded-full" />
                  <Skeleton className="h-10 w-52 rounded-[18px]" />
                </div>
                <div className="flex justify-end">
                  <Skeleton className="h-10 w-64 rounded-[18px]" />
                </div>
                <div className="flex items-end gap-2">
                  <Skeleton className="size-7 rounded-full" />
                  <Skeleton className="h-14 w-44 rounded-[18px]" />
                </div>
                <div className="flex justify-end">
                  <Skeleton className="h-9 w-36 rounded-[18px]" />
                </div>
              </div>
            </div>
          ) : (
            <Empty className="m-auto">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <MessageSquarePlus />
                </EmptyMedia>
                <EmptyTitle className="text-base">
                  Select a conversation
                </EmptyTitle>
                <EmptyDescription className="text-sm">
                  Pick a chat from the left list to start replying.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )
        ) : (
          <>
            {/* Top Header */}
            <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-border/70 bg-card px-3 sm:px-5">
              <div className="flex min-w-0 items-center gap-3">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="rounded-full lg:hidden"
                  onClick={() => setSelectedId(null)}
                >
                  <ChevronLeft className="size-5" />
                </Button>
                <div className="relative shrink-0">
                  <Avatar className="size-9">
                    {activeConv.contactAvatar ? (
                      <AvatarImage
                        src={String(activeConv.contactAvatar)}
                        alt={String(activeConv.contactName ?? "")}
                        className="object-cover"
                      />
                    ) : null}
                    <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                      {getInitials(String(activeConv.contactName ?? "?"))}
                    </AvatarFallback>
                  </Avatar>
                  {activeMeta && ActiveChannelIcon && (
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full ring-2 ring-background ${activeMeta.avatarBadgeClass}`}
                      title={activeMeta.label}
                    >
                      <ActiveChannelIcon className="size-2.5" />
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <span className="block truncate text-[14px] font-semibold">
                    {activeConv.contactName}
                  </span>
                  <div className="flex items-center gap-1.5 truncate text-[11.5px] text-muted-foreground">
                    {(() => {
                      const activeSource = resolveConvSource(activeConv);
                      const phone = String(
                        activeConv.contactPhone ?? "",
                      ).trim();
                      const handle = String(
                        activeConv.contactHandle ?? "",
                      ).trim();
                      const humanHandle =
                        handle && !/^\d{8,}$/.test(handle) ? handle : "";
                      const extra = phone || humanHandle;
                      return (
                        <>
                          {activeSource.label && (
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
                              <span className="max-w-[180px] truncate">
                                {activeSource.label}
                              </span>
                            </span>
                          )}
                          {extra ? (
                            <>
                              {activeSource.label && (
                                <span className="text-muted-foreground/60">
                                  ·
                                </span>
                              )}
                              <span className="truncate">{extra}</span>
                            </>
                          ) : !activeSource.label && activeMeta ? (
                            <span className="truncate">{activeMeta.label}</span>
                          ) : null}
                        </>
                      );
                    })()}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {canReply && (
                  <Popover open={aiMenuOpen} onOpenChange={setAiMenuOpen}>
                    <PopoverTrigger
                      render={
                        (() => {
                          const remaining = formatRemainingTime(
                            activeConv.aiPausedUntil,
                            nowTick,
                          );
                          const isPaused =
                            !activeConv.aiEnabled || Boolean(remaining);
                          return (
                            <Button
                              type="button"
                              variant="ghost"
                              size={isPaused ? "sm" : "icon"}
                              title={
                                !isPaused
                                  ? "AI Auto-Reply: On"
                                  : remaining
                                    ? `AI paused · resumes in ${remaining}`
                                    : "AI paused manually"
                              }
                              className={`h-9 gap-1.5 rounded-full text-[12px] font-semibold tabular-nums transition-colors ${
                                !isPaused
                                  ? "w-9 bg-violet-500/15 text-violet-600 hover:bg-violet-500/25 dark:text-violet-400"
                                  : remaining
                                    ? "bg-amber-500/15 px-3 text-amber-600 hover:bg-amber-500/25 dark:text-amber-400"
                                    : "bg-muted/80 px-3 text-muted-foreground hover:bg-muted hover:text-foreground"
                              }`}
                            />
                          );
                        })()
                      }
                    >
                      <Bot className="size-[17px] shrink-0" />
                      {(() => {
                        const remaining = formatRemainingTime(
                          activeConv.aiPausedUntil,
                          nowTick,
                        );
                        if (activeConv.aiEnabled && !remaining) return null;
                        return <span>{remaining ?? "Paused"}</span>;
                      })()}
                    </PopoverTrigger>
                    <PopoverContent
                      align="end"
                      className="w-56 gap-1 rounded-xl p-1.5"
                    >
                      {(() => {
                        const remaining = formatRemainingTime(
                          activeConv.aiPausedUntil,
                          nowTick,
                        );
                        const isPaused =
                          !activeConv.aiEnabled || Boolean(remaining);
                        return (
                          <>
                            <div className="px-2.5 py-1.5">
                              <div className="flex items-center gap-1.5 text-xs font-semibold">
                                <Bot
                                  className={`size-3.5 ${
                                    !isPaused
                                      ? "text-violet-600 dark:text-violet-400"
                                      : "text-amber-600 dark:text-amber-400"
                                  }`}
                                />
                                <span>
                                  {!isPaused
                                    ? "AI Auto-Reply Active"
                                    : "AI Auto-Reply Paused"}
                                </span>
                              </div>
                              {isPaused && activeConv.aiPausedUntil && (
                                <div className="mt-0.5 text-[11px] text-muted-foreground">
                                  Resumes{" "}
                                  {new Date(
                                    activeConv.aiPausedUntil,
                                  ).toLocaleString("en-US", {
                                    month: "short",
                                    day: "numeric",
                                    hour: "numeric",
                                    minute: "2-digit",
                                  })}
                                </div>
                              )}
                            </div>

                            {isPaused && (
                              <button
                                type="button"
                                onClick={() => {
                                  setAiMenuOpen(false);
                                  void handleToggleAi(true);
                                }}
                                className="flex w-full items-center gap-2 rounded-lg bg-violet-500/12 px-2.5 py-1.5 text-left text-xs font-semibold text-violet-600 transition-colors hover:bg-violet-500/20 dark:text-violet-400"
                              >
                                <Sparkles className="size-3.5" />
                                Resume AI now
                              </button>
                            )}

                            <div className="my-1 h-px bg-border/60" />
                            <div className="px-2.5 py-1 text-[10.5px] font-medium text-muted-foreground">
                              {!isPaused ? "Pause AI for" : "Pause again for"}
                            </div>
                          </>
                        );
                      })()}
                      {(
                        [
                          { label: "5 minutes", minutes: 5 },
                          { label: "30 minutes", minutes: 30 },
                          { label: "2 hours", minutes: 120 },
                          { label: "24 hours", minutes: 1440 },
                          { label: "Until I resume", minutes: null },
                        ] as Array<{ label: string; minutes: number | null }>
                      ).map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => void handlePauseAiFor(opt.minutes)}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-muted"
                        >
                          <span>{opt.label}</span>
                        </button>
                      ))}
                    </PopoverContent>
                  </Popover>
                )}

                {canReply && contactDetails?.hasCallsApp && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-9 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                    onClick={openCallAction}
                    title={activeMeta?.callLabel}
                  >
                    <Phone className="size-[18px]" />
                  </Button>
                )}

                {canReply && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      void handleStatusChange(
                        activeConv.status === "resolved" ? "open" : "resolved",
                      )
                    }
                    title={
                      activeConv.status === "resolved"
                        ? "Reopen conversation"
                        : "Mark as resolved"
                    }
                    className={`h-9 gap-1.5 rounded-full px-3 text-[12.5px] font-medium transition-colors ${
                      activeConv.status === "resolved"
                        ? "bg-emerald-500/15 text-emerald-600 hover:bg-emerald-500/25 dark:text-emerald-400"
                        : "bg-muted/70 text-foreground hover:bg-muted"
                    }`}
                  >
                    <CheckCircle2 className="size-4" />
                    <span className="hidden sm:inline">
                      {activeConv.status === "resolved"
                        ? "Resolved"
                        : "Resolve"}
                    </span>
                  </Button>
                )}

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  title="Contact info"
                  onClick={() => setShowInfo((s) => !s)}
                  className={`size-9 rounded-full transition-colors ${
                    showInfo
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <Info className="size-[18px]" />
                </Button>
              </div>
            </div>

            {/* Messages Timeline — clean bottom-pinned scroll with shadcn ScrollArea */}
            <div
              ref={timelineWrapRef}
              className="relative min-h-0 flex-1 bg-white dark:bg-background"
            >
              <ScrollArea className="h-full w-full">
                <div className="flex w-full flex-col gap-1 px-4 py-4 sm:px-6">
                  {hasMoreMsgs && (
                    <div className="flex items-center justify-center py-2">
                      {msgState.isLoading ? (
                        <Loader2 className="size-4 animate-spin text-muted-foreground" />
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            const vp = getTimelineViewport();
                            if (vp)
                              prevScrollHeightRef.current = vp.scrollHeight;
                            setMsgLimit((prev) => prev + MSG_PAGE_SIZE);
                          }}
                          className="rounded-full bg-muted/60 px-3 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        >
                          Load older messages
                        </button>
                      )}
                    </div>
                  )}
                  {msgState.isLoading && serverMessages.length === 0 ? (
                    <div className="flex flex-col gap-3 py-4">
                      <div className="flex items-end gap-2">
                        <Skeleton className="size-7 shrink-0 rounded-full" />
                        <Skeleton className="h-10 w-52 rounded-[18px]" />
                      </div>
                      <div className="flex justify-end">
                        <Skeleton className="h-10 w-60 rounded-[18px]" />
                      </div>
                      <div className="flex items-end gap-2">
                        <Skeleton className="size-7 shrink-0 rounded-full" />
                        <Skeleton className="h-14 w-44 rounded-[18px]" />
                      </div>
                      <div className="flex justify-end">
                        <Skeleton className="h-9 w-40 rounded-[18px]" />
                      </div>
                      <div className="flex items-end gap-2">
                        <Skeleton className="size-7 shrink-0 rounded-full" />
                        <Skeleton className="h-10 w-56 rounded-[18px]" />
                      </div>
                    </div>
                  ) : messages.length === 0 ? (
                    <Marker variant="separator" className="py-12">
                      <MarkerContent>
                        No messages yet — send a reply below
                      </MarkerContent>
                    </Marker>
                  ) : (
                    messages.map((msg: any, idx: number) => {
                      const msgId = String(msg.id);
                      const prev = idx > 0 ? messages[idx - 1] : null;
                      const next =
                        idx < messages.length - 1 ? messages[idx + 1] : null;

                      const dateKey = getDateKey(msg.createdAt);
                      const prevDateKey = prev
                        ? getDateKey(prev.createdAt)
                        : "";
                      const nextDateKey = next
                        ? getDateKey(next.createdAt)
                        : "";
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
                          <div
                            key={msgId}
                            className="flex flex-col items-center gap-1.5 py-2"
                          >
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
                            {canReply && contactDetails?.hasCallsApp && (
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
                        );
                      }

                      const isInbound = msg.senderType === "customer";
                      const isAi = msg.senderType === "ai";
                      const senderLabel = isAi
                        ? "Xanifly AI"
                        : String(
                            msg.senderName ??
                              (isInbound ? activeConv.contactName : "Agent"),
                          );

                      const sameAsPrev =
                        Boolean(prev) &&
                        prev.type !== "call_log" &&
                        !showDateDivider &&
                        prev.senderType === msg.senderType &&
                        (isInbound ||
                          String(prev.senderName ?? "") ===
                            String(msg.senderName ?? ""));
                      const sameAsNext =
                        Boolean(next) &&
                        next.type !== "call_log" &&
                        dateKey === nextDateKey &&
                        next.senderType === msg.senderType &&
                        (isInbound ||
                          String(next.senderName ?? "") ===
                            String(msg.senderName ?? ""));

                      const showAvatar = isInbound && !sameAsPrev;
                      const showAgentHeader =
                        !isInbound && !isAi && !sameAsPrev && Boolean(msg.senderName);
                      const showFooter =
                        !sameAsNext ||
                        msg._status === "sending" ||
                        msg._status === "failed";
                      const showAiHeader = isAi && !sameAsPrev;

                      // Group consecutive images from same sender (within 30s) into a Messenger-style grid
                      const thisImgUrl = isGroupableImage(msg);
                      if (
                        thisImgUrl &&
                        prev &&
                        isGroupableImage(prev) &&
                        canPairInAlbum(prev, msg)
                      ) {
                        return null;
                      }
                      const imageAlbum: Array<{ id: string; url: string }> = [];
                      if (thisImgUrl) {
                        imageAlbum.push({ id: msgId, url: thisImgUrl });
                        for (let j = idx + 1; j < messages.length; j++) {
                          const candidate = messages[j];
                          const url = isGroupableImage(candidate);
                          if (!url || !canPairInAlbum(messages[j - 1], candidate)) {
                            break;
                          }
                          imageAlbum.push({
                            id: String(candidate.id),
                            url,
                          });
                        }
                      }
                      const albumLastMsg =
                        imageAlbum.length >= 2
                          ? messages[idx + imageAlbum.length - 1]
                          : msg;
                      const albumNext =
                        imageAlbum.length >= 2
                          ? messages[idx + imageAlbum.length] ?? null
                          : next;
                      const albumSameAsNext =
                        Boolean(albumNext) &&
                        albumNext.type !== "call_log" &&
                        dateKey === (albumNext ? getDateKey(albumNext.createdAt) : "") &&
                        albumNext.senderType === msg.senderType;
                      const effectiveShowFooter =
                        imageAlbum.length >= 2
                          ? !albumSameAsNext ||
                            albumLastMsg?._status === "sending" ||
                            albumLastMsg?._status === "failed"
                          : showFooter;

                      return (
                        <div
                          key={
                            realToClientKeyRef.current.get(Number(msg.id)) ??
                            msgId
                          }
                          className={`min-w-0 shrink-0 ${sameAsPrev ? "mt-0" : "mt-2.5"}`}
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
                              {showAgentHeader && (
                                <MessageHeader className="justify-end px-1">
                                  <span className="text-[11px] font-medium text-muted-foreground">
                                    {senderLabel}
                                  </span>
                                </MessageHeader>
                              )}
                              <div
                                className={`group/msg flex items-center gap-2 ${
                                  isInbound ? "flex-row" : "flex-row-reverse"
                                }`}
                              >
                                {(() => {
                                  if (imageAlbum.length >= 2) {
                                    return (
                                      <div
                                        className={`grid w-[280px] max-w-[75vw] grid-cols-2 gap-1 overflow-hidden rounded-2xl sm:w-[320px] ${
                                          imageAlbum.length === 3
                                            ? "[&>*:first-child]:col-span-2 [&>*:first-child]:aspect-[16/9]"
                                            : ""
                                        }`}
                                      >
                                        {imageAlbum.map((img) => (
                                          <button
                                            key={img.id}
                                            type="button"
                                            onClick={() =>
                                              setPreviewMedia({
                                                url: img.url,
                                                alt: "Image",
                                              })
                                            }
                                            className="group/tile relative aspect-square overflow-hidden bg-muted/40"
                                            aria-label="Preview image"
                                          >
                                            <img
                                              src={img.url}
                                              alt="Image"
                                              decoding="async"
                                              onLoad={() => {
                                                if (isNearBottomRef.current) {
                                                  scrollTimelineToBottom("auto");
                                                }
                                              }}
                                              className="size-full object-cover transition-transform duration-150 group-hover/tile:scale-[1.03]"
                                            />
                                          </button>
                                        ))}
                                      </div>
                                    );
                                  }

                                  const bodyStr = String(msg.body ?? "");
                                const media = getStandaloneMedia(msg);
                                const emojiCount = media
                                  ? 0
                                  : countOnlyEmojis(bodyStr);

                                if (media?.kind === "audio") {
                                  return (
                                    <VoiceMessagePlayer
                                      src={media.url}
                                      isOutbound={!isInbound}
                                    />
                                  );
                                }

                                if (media?.kind === "video") {
                                  return <ChatVideoPlayer src={media.url} />;
                                }

                                if (media?.kind === "location") {
                                  return (
                                    <a
                                      href={media.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="flex max-w-[260px] items-center gap-2.5 rounded-2xl border bg-muted/50 px-3.5 py-2.5 transition-colors hover:bg-muted"
                                    >
                                      <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400">
                                        <MapPin className="size-4" />
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        <div className="truncate text-[13px] font-semibold">
                                          {media.label}
                                        </div>
                                        <div className="text-[11px] text-muted-foreground">
                                          Open in Google Maps
                                        </div>
                                      </div>
                                    </a>
                                  );
                                }

                                if (media?.kind === "file") {
                                  return (
                                    <a
                                      href={media.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="flex max-w-[280px] items-center gap-2.5 rounded-2xl border bg-muted/50 px-3.5 py-2.5 transition-colors hover:bg-muted"
                                    >
                                      <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                        <FileText className="size-4" />
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        <div className="truncate text-[13px] font-medium">
                                          {media.fileName}
                                        </div>
                                        <div className="text-[11px] text-muted-foreground">
                                          Click to open / download
                                        </div>
                                      </div>
                                      <Download className="size-4 shrink-0 text-muted-foreground" />
                                    </a>
                                  );
                                }

                                if (media) {
                                  const altLabel =
                                    media.kind === "sticker"
                                      ? "Sticker"
                                      : media.kind === "gif"
                                        ? "GIF"
                                        : "Image";
                                  return (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (media.kind !== "sticker") {
                                          setPreviewMedia({
                                            url: media.url,
                                            alt: altLabel,
                                          });
                                        }
                                      }}
                                      className={`block overflow-hidden rounded-2xl text-left ${
                                        media.kind !== "sticker"
                                          ? "cursor-zoom-in transition-opacity hover:opacity-95"
                                          : "cursor-default"
                                      }`}
                                      aria-label={
                                        media.kind !== "sticker"
                                          ? `Preview ${altLabel}`
                                          : altLabel
                                      }
                                    >
                                      <img
                                        src={media.url}
                                        alt={altLabel}
                                        decoding="async"
                                        onLoad={() => {
                                          if (isNearBottomRef.current) {
                                            scrollTimelineToBottom("auto");
                                          }
                                        }}
                                        className={
                                          media.kind === "sticker"
                                            ? `block h-auto w-auto max-h-40 max-w-[160px] rounded-2xl object-contain ${
                                                msg._status === "sending"
                                                  ? "opacity-75"
                                                  : ""
                                              }`
                                            : `block h-auto w-auto max-h-72 max-w-[300px] rounded-2xl object-contain ${
                                                msg._status === "sending"
                                                  ? "opacity-75"
                                                  : ""
                                              }`
                                        }
                                      />
                                    </button>
                                  );
                                }

                                if (emojiCount >= 1 && emojiCount <= 3) {
                                  return (
                                    <div
                                      className={`select-text px-1 py-0.5 leading-none ${
                                        emojiCount === 1
                                          ? "text-5xl"
                                          : "text-4xl tracking-tight"
                                      } ${
                                        msg._status === "sending"
                                          ? "opacity-75"
                                          : ""
                                      }`}
                                    >
                                      {bodyStr.trim()}
                                    </div>
                                  );
                                }

                                const parsedMeta = parseJsonSafe<{
                                  cards?: Array<{
                                    title?: string;
                                    subtitle?: string;
                                    imageUrl?: string;
                                    buttons?: Array<{
                                      title?: string;
                                      payload?: string;
                                    }>;
                                  }>;
                                  receipt?: {
                                    orderNumber?: string;
                                    recipientName?: string;
                                    currency?: string;
                                    paymentMethod?: string;
                                    address?: { street1?: string };
                                    elements?: Array<{
                                      title?: string;
                                      quantity?: number;
                                      price?: number;
                                    }>;
                                    summary?: { totalCost?: number };
                                  };
                                  buttons?: Array<{ title?: string }>;
                                  quickReplies?: Array<{ title?: string }>;
                                }>(msg.metaJson, {});
                                const richCards = Array.isArray(parsedMeta.cards)
                                  ? parsedMeta.cards
                                  : [];
                                const richReceipt = parsedMeta.receipt;
                                const extractProductIdFromCard = (card: {
                                  buttons?: Array<{ payload?: string }>;
                                }): number | null => {
                                  for (const b of card.buttons ?? []) {
                                    const m = String(b?.payload ?? "").match(
                                      /^(?:ORDER|VIEW)_ID_(\d+)_/i,
                                    );
                                    if (m?.[1]) return Number(m[1]);
                                  }
                                  return null;
                                };
                                const richChips = [
                                  ...(Array.isArray(parsedMeta.buttons)
                                    ? parsedMeta.buttons
                                    : []),
                                  ...(Array.isArray(parsedMeta.quickReplies)
                                    ? parsedMeta.quickReplies
                                    : []),
                                ].filter((b) => b?.title);

                                const renderBoldText = (raw: string) =>
                                  raw.split(/(\*\*[^*]+\*\*)/g).map((part, pi) =>
                                    part.startsWith("**") &&
                                    part.endsWith("**") &&
                                    part.length > 4 ? (
                                      <strong key={pi} className="font-semibold">
                                        {part.slice(2, -2)}
                                      </strong>
                                    ) : (
                                      <span key={pi}>{part}</span>
                                    ),
                                  );

                                return (
                                  <div
                                    className={`flex min-w-0 max-w-[85%] flex-col gap-2 ${
                                      isInbound ? "items-start" : "items-end"
                                    }`}
                                  >
                                    {richReceipt && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (richReceipt.orderNumber) {
                                            Drawer.open("orders:view", {
                                              orderNumber:
                                                richReceipt.orderNumber,
                                            });
                                          }
                                        }}
                                        className={`w-[260px] max-w-full overflow-hidden rounded-2xl border border-border/70 bg-card text-left text-card-foreground shadow-sm transition-all ${
                                          richReceipt.orderNumber
                                            ? "cursor-pointer hover:border-primary/50 hover:shadow-md"
                                            : "cursor-default"
                                        }`}
                                      >
                                        <div className="flex items-center justify-between border-b border-border/60 bg-muted/40 px-3.5 py-2">
                                          <span className="flex items-center gap-1.5 text-xs font-semibold">
                                            <Check className="size-3.5 text-emerald-500" />
                                            Order Confirmation
                                          </span>
                                          {richReceipt.orderNumber && (
                                            <span className="font-mono text-[10.5px] font-semibold text-primary">
                                              {richReceipt.orderNumber}
                                            </span>
                                          )}
                                        </div>
                                        <div className="flex flex-col gap-1.5 px-3.5 py-2.5 text-xs">
                                          {(richReceipt.elements ?? []).map(
                                            (el, ei) => (
                                              <div
                                                key={ei}
                                                className="flex items-center justify-between gap-2"
                                              >
                                                <span className="truncate font-medium">
                                                  {el.title}
                                                  {el.quantity
                                                    ? ` × ${el.quantity}`
                                                    : ""}
                                                </span>
                                                <span className="shrink-0 text-muted-foreground">
                                                  {richReceipt.currency || "BDT"}{" "}
                                                  {Number(el.price ?? 0).toFixed(2)}
                                                </span>
                                              </div>
                                            ),
                                          )}
                                          <div className="mt-1 flex items-center justify-between border-t border-border/50 pt-1.5 font-semibold">
                                            <span>
                                              {richReceipt.paymentMethod || "COD"}
                                            </span>
                                            <span>
                                              {richReceipt.currency || "BDT"}{" "}
                                              {Number(
                                                richReceipt.summary?.totalCost ?? 0,
                                              ).toFixed(2)}
                                            </span>
                                          </div>
                                          {richReceipt.address?.street1 && (
                                            <div className="truncate text-[11px] text-muted-foreground">
                                              {richReceipt.address.street1}
                                            </div>
                                          )}
                                          {richReceipt.orderNumber && (
                                            <div className="mt-0.5 text-[10.5px] font-medium text-primary">
                                              Click to view full order
                                            </div>
                                          )}
                                        </div>
                                      </button>
                                    )}

                                    {richCards.length > 0 && (
                                      <Carousel
                                        opts={{ align: "start", dragFree: true }}
                                        className="w-full max-w-full"
                                      >
                                        <CarouselContent className="-ml-2 pb-1">
                                          {richCards.slice(0, 6).map((c, ci) => {
                                            const cardProductId =
                                              extractProductIdFromCard(c);
                                            return (
                                              <CarouselItem
                                                key={ci}
                                                className="basis-[188px] pl-2"
                                              >
                                                <button
                                                  type="button"
                                                  disabled={!cardProductId}
                                                  onClick={() => {
                                                    if (cardProductId) {
                                                      Drawer.open("products:view", {
                                                        productId: cardProductId,
                                                      });
                                                    }
                                                  }}
                                                  className={`h-full w-full overflow-hidden rounded-2xl border border-border/70 bg-card text-left text-card-foreground shadow-sm transition-all ${
                                                    cardProductId
                                                      ? "cursor-pointer hover:border-primary/50 hover:shadow-md"
                                                      : "cursor-default"
                                                  }`}
                                                >
                                                  {c.imageUrl && (
                                                    <img
                                                      src={c.imageUrl}
                                                      alt={c.title || "Item"}
                                                      onLoad={() => {
                                                        if (isNearBottomRef.current) {
                                                          scrollTimelineToBottom("auto");
                                                        }
                                                      }}
                                                      className="h-24 w-full object-cover"
                                                    />
                                                  )}
                                                  <div className="flex flex-col gap-1 p-2.5">
                                                    <div className="line-clamp-2 text-xs font-semibold leading-snug">
                                                      {c.title}
                                                    </div>
                                                    {c.subtitle && (
                                                      <div className="line-clamp-1 text-[10.5px] text-muted-foreground">
                                                        {c.subtitle}
                                                      </div>
                                                    )}
                                                    {cardProductId && (
                                                      <span className="mt-0.5 text-[10.5px] font-medium text-primary">
                                                        View product
                                                      </span>
                                                    )}
                                                  </div>
                                                </button>
                                              </CarouselItem>
                                            );
                                          })}
                                        </CarouselContent>
                                        <CarouselPrevious className="left-1.5 top-1/2 size-7 -translate-y-1/2 border-border/60 bg-background/90 shadow-md backdrop-blur-sm disabled:pointer-events-none disabled:opacity-0" />
                                        <CarouselNext className="right-1.5 top-1/2 size-7 -translate-y-1/2 border-border/60 bg-background/90 shadow-md backdrop-blur-sm disabled:pointer-events-none disabled:opacity-0" />
                                      </Carousel>
                                    )}

                                    {msg.body && (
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
                                        className="max-w-full"
                                      >
                                        <BubbleContent
                                          className={`rounded-[18px] px-3.5 py-2 text-[13.5px] leading-[1.4] whitespace-pre-wrap ${
                                            msg._status === "sending"
                                              ? "opacity-80"
                                              : ""
                                          }`}
                                        >
                                          {renderBoldText(String(msg.body))}
                                        </BubbleContent>
                                      </Bubble>
                                    )}

                                    {richChips.length > 0 && (
                                      <div className="flex flex-wrap gap-1">
                                        {richChips.map((chip, chi) => (
                                          <span
                                            key={chi}
                                            className="rounded-full border border-border/70 bg-card px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground"
                                          >
                                            {chip.title}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                );
                              })()}
                                {msg.createdAt && (
                                  <span className="pointer-events-none shrink-0 rounded-full bg-popover px-2 py-0.5 text-[10.5px] font-medium text-popover-foreground opacity-0 shadow-sm ring-1 ring-border/60 transition-opacity duration-150 group-hover/msg:opacity-100">
                                    {formatHoverTimestamp(msg.createdAt)}
                                  </span>
                                )}
                              </div>
                              {effectiveShowFooter && (
                                <MessageFooter className="gap-1 px-1.5 text-[11px]">
                                  <span>
                                    {formatMessageTime(
                                      albumLastMsg?.createdAt ?? msg.createdAt,
                                    )}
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
                        </div>
                      );
                    })
                  )}
                  {typingLabel && (
                    <div className="mt-2.5 min-w-0 shrink-0">
                      <Message align="start">
                        <MessageAvatar className="size-7 min-w-7 translate-y-0! bg-transparent!">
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
                    </div>
                  )}
                </div>
              </ScrollArea>

              {showScrollDown && (
                <Button
                  type="button"
                  size={Number(activeConv.unreadCount ?? 0) > 0 ? "sm" : "icon-sm"}
                  variant="secondary"
                  onClick={() => scrollTimelineToBottom("smooth")}
                  className={`absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border shadow-sm ${
                    Number(activeConv.unreadCount ?? 0) > 0
                      ? "h-8 gap-1.5 bg-[#0084FF] px-3 text-xs font-semibold text-white hover:bg-[#0073E6]"
                      : ""
                  }`}
                  aria-label="Scroll to latest message"
                >
                  <ArrowDown className="size-4" />
                  {Number(activeConv.unreadCount ?? 0) > 0 && (
                    <span>{Number(activeConv.unreadCount)}</span>
                  )}
                </Button>
              )}
            </div>

            {/* Messenger-style Composer (or Blocked Banner) */}
            {canReply && activeConv.isBlocked ? (
              <div className="shrink-0 border-t bg-muted/40 px-4 py-3 sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Ban className="size-4 text-destructive" />
                    <span>
                      You blocked{" "}
                      <strong className="font-semibold text-foreground">
                        {activeConv.contactName}
                      </strong>
                      . New messages from them are ignored.
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleToggleBlock(activeConv)}
                  >
                    Unblock
                  </Button>
                </div>
              </div>
            ) : canReply ? (
              <div className="shrink-0 border-t border-border/60 bg-card px-4 pb-4 pt-2 sm:px-6">
                <div className="w-full">
                  <InputGroup className="rounded-3xl border border-border/60 bg-muted/50 shadow-none focus-within:border-[#0084FF]/50 focus-within:bg-background">
                    <InputGroupTextarea
                      rows={1}
                      value={composer}
                      onChange={(e) => handleComposerChange(e.target.value)}
                      placeholder="Aa"
                      className="min-h-[44px] max-h-36 resize-none px-4 pt-3 pb-1 text-[13.5px] placeholder:text-muted-foreground/70"
                      onKeyDown={(e) => {
                        if (chatSettings.enterToSend) {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            void handleSend("agent");
                          }
                        } else if (
                          e.key === "Enter" &&
                          (e.metaKey || e.ctrlKey)
                        ) {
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
                                      prev
                                        ? `${prev}\n${r.body}`
                                        : String(r.body),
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
                          className="size-9 rounded-full bg-[#0084FF] text-white hover:bg-[#0073E6]"
                          aria-label="Send message"
                        >
                          {sending ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <Send className="size-4" />
                          )}
                        </InputGroupButton>
                      </div>
                    </InputGroupAddon>
                  </InputGroup>
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>

      {/* COLUMN 3: Clean Messenger-style Contact Info Sidebar */}
      {activeConv && showInfo && (
        <div className="hidden h-full min-h-0 w-[320px] shrink-0 flex-col border-l border-border/70 bg-card xl:flex xl:w-[340px]">
          <div className="flex h-16 shrink-0 items-center justify-between px-4">
            <span className="text-[14px] font-semibold">Contact Info</span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              onClick={() => setShowInfo(false)}
            >
              <X className="size-4" />
            </Button>
          </div>
          <ScrollArea className="min-h-0 flex-1">
            <div className="flex flex-col gap-5 px-4 pb-6 pt-1">
              {/* Centered Profile Header */}
              <div className="flex flex-col items-center text-center">
                <div className="relative">
                  <Avatar className="size-[72px]">
                    {activeConv.contactAvatar ? (
                      <AvatarImage
                        src={String(activeConv.contactAvatar)}
                        alt={String(activeConv.contactName ?? "")}
                        className="object-cover"
                      />
                    ) : null}
                    <AvatarFallback className="bg-primary/10 text-xl font-bold text-primary">
                      {getInitials(String(activeConv.contactName ?? "?"))}
                    </AvatarFallback>
                  </Avatar>
                  {activeMeta && ActiveChannelIcon && (
                    <span
                      className={`absolute bottom-0 right-0 flex size-6 items-center justify-center rounded-full ring-[3px] ring-background ${activeMeta.avatarBadgeClass}`}
                      title={activeMeta.label}
                    >
                      <ActiveChannelIcon className="size-3" />
                    </span>
                  )}
                </div>

                <div className="mt-3 text-[16px] font-bold leading-snug">
                  {activeConv.contactName}
                </div>

                {(() => {
                  const phone =
                    contactDetails?.customer?.phone ||
                    String(activeConv.contactPhone ?? "").trim();
                  const handle = String(activeConv.contactHandle ?? "").trim();
                  const humanHandle =
                    handle && !/^\d{8,}$/.test(handle) ? handle : "";
                  const sub = phone || humanHandle;
                  if (!sub) return null;
                  return (
                    <div className="mt-0.5 text-[12px] text-muted-foreground">
                      {sub}
                    </div>
                  );
                })()}

                {(() => {
                  const activeSource = resolveConvSource(activeConv);
                  if (!activeSource.label && !contactDetails?.customer) {
                    return null;
                  }
                  return (
                    <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                      {activeSource.label && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-muted/70 px-2.5 py-1 text-[11px] font-medium text-foreground/80">
                          {activeSource.logo ? (
                            <img
                              src={activeSource.logo}
                              alt={activeSource.label}
                              className="size-3.5 rounded-full object-cover"
                            />
                          ) : null}
                          <span className="max-w-[160px] truncate">
                            {activeSource.label}
                          </span>
                        </span>
                      )}
                      {contactDetails?.customer && (
                        <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-medium capitalize text-primary">
                          {contactDetails.customer.customerType}
                        </span>
                      )}
                    </div>
                  );
                })()}

                {/* Messenger-style Circular Quick Actions */}
                <div className="mt-4 flex items-start justify-center gap-4">
                  <button
                    type="button"
                    onClick={() => Drawer.open("orders:create", {})}
                    className="group flex flex-col items-center gap-1.5"
                  >
                    <span className="flex size-10 items-center justify-center rounded-full bg-muted/80 text-foreground transition-colors group-hover:bg-muted">
                      <ShoppingBag className="size-4" />
                    </span>
                    <span className="text-[11px] font-medium text-muted-foreground group-hover:text-foreground">
                      Order
                    </span>
                  </button>

                  {!contactDetails?.customer && (
                    <button
                      type="button"
                      onClick={() =>
                        Drawer.open("customers:create", {
                          initialName: activeConv.contactName,
                          initialPhone: activeConv.contactPhone ?? "",
                        })
                      }
                      className="group flex flex-col items-center gap-1.5"
                    >
                      <span className="flex size-10 items-center justify-center rounded-full bg-muted/80 text-foreground transition-colors group-hover:bg-muted">
                        <UserPlus className="size-4" />
                      </span>
                      <span className="text-[11px] font-medium text-muted-foreground group-hover:text-foreground">
                        Save
                      </span>
                    </button>
                  )}

                  {contactDetails?.hasCallsApp && (
                    <button
                      type="button"
                      onClick={openCallAction}
                      className="group flex flex-col items-center gap-1.5"
                    >
                      <span className="flex size-10 items-center justify-center rounded-full bg-muted/80 text-foreground transition-colors group-hover:bg-muted">
                        <Phone className="size-4" />
                      </span>
                      <span className="text-[11px] font-medium text-muted-foreground group-hover:text-foreground">
                        Call
                      </span>
                    </button>
                  )}

                  {canReply && (
                    <button
                      type="button"
                      onClick={() => handleToggleBlock(activeConv)}
                      className="group flex flex-col items-center gap-1.5"
                    >
                      <span
                        className={`flex size-10 items-center justify-center rounded-full transition-colors ${
                          activeConv.isBlocked
                            ? "bg-emerald-500/15 text-emerald-600 group-hover:bg-emerald-500/25"
                            : "bg-muted/80 text-foreground group-hover:bg-amber-500/15 group-hover:text-amber-600"
                        }`}
                      >
                        <Ban className="size-4" />
                      </span>
                      <span className="text-[11px] font-medium text-muted-foreground group-hover:text-foreground">
                        {activeConv.isBlocked ? "Unblock" : "Block"}
                      </span>
                    </button>
                  )}

                  {canDelete && (
                    <button
                      type="button"
                      onClick={handleDeleteConv}
                      className="group flex flex-col items-center gap-1.5"
                    >
                      <span className="flex size-10 items-center justify-center rounded-full bg-muted/80 text-foreground transition-colors group-hover:bg-destructive/15 group-hover:text-destructive">
                        <Trash2 className="size-4" />
                      </span>
                      <span className="text-[11px] font-medium text-muted-foreground group-hover:text-destructive">
                        Delete
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Customer & Orders Skeleton while loading */}
              {contactDetailsState.isLoading && !contactDetails && (
                <div className="flex flex-col gap-2.5 rounded-2xl bg-muted/40 p-3.5">
                  <div className="grid grid-cols-3 gap-2">
                    <Skeleton className="h-12 rounded-xl" />
                    <Skeleton className="h-12 rounded-xl" />
                    <Skeleton className="h-12 rounded-xl" />
                  </div>
                  <Skeleton className="h-3 w-3/4 rounded-full" />
                </div>
              )}

              {/* Customer Details (when Customers app is installed & matched) */}
              {contactDetails?.customer && (
                <div className="flex flex-col gap-2.5 rounded-2xl bg-muted/40 p-3.5">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-background/90 py-2">
                      <div className="text-[14px] font-bold tabular-nums">
                        {contactDetails.customer.ordersCount}
                      </div>
                      <div className="text-[10.5px] text-muted-foreground">
                        Orders
                      </div>
                    </div>
                    <div className="rounded-xl bg-background/90 py-2">
                      <div className="text-[14px] font-bold tabular-nums">
                        ৳
                        {Math.round(
                          contactDetails.customer.totalSpent,
                        ).toLocaleString()}
                      </div>
                      <div className="text-[10.5px] text-muted-foreground">
                        Spent
                      </div>
                    </div>
                    <div className="rounded-xl bg-background/90 py-2">
                      <div
                        className={`text-[14px] font-bold tabular-nums ${
                          contactDetails.customer.dueBalance > 0
                            ? "text-amber-600 dark:text-amber-400"
                            : ""
                        }`}
                      >
                        ৳
                        {Math.round(
                          contactDetails.customer.dueBalance,
                        ).toLocaleString()}
                      </div>
                      <div className="text-[10.5px] text-muted-foreground">
                        Due
                      </div>
                    </div>
                  </div>
                  {(contactDetails.customer.email ||
                    contactDetails.customer.address ||
                    contactDetails.customer.city) && (
                    <div className="flex flex-col gap-1.5 pt-1 text-[12px] text-muted-foreground">
                      {contactDetails.customer.email && (
                        <div className="flex items-center gap-2 truncate">
                          <Mail className="size-3.5 shrink-0" />
                          <span className="truncate">
                            {contactDetails.customer.email}
                          </span>
                        </div>
                      )}
                      {(contactDetails.customer.address ||
                        contactDetails.customer.city) && (
                        <div className="flex items-start gap-2">
                          <MapPin className="mt-0.5 size-3.5 shrink-0" />
                          <span className="line-clamp-2">
                            {[
                              contactDetails.customer.address,
                              contactDetails.customer.city,
                            ]
                              .filter(Boolean)
                              .join(", ")}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                  {contactDetails?.customer && (
                    <button
                      type="button"
                      onClick={() =>
                        Drawer.open("customers:overview", {
                          customerId: contactDetails.customer!.id,
                        })
                      }
                      className="mt-1 w-full rounded-xl bg-background/90 py-1.5 text-[11.5px] font-semibold text-primary transition-colors hover:bg-background"
                    >
                      View full 360° profile
                    </button>
                  )}
                </div>
              )}

              {/* Customer Behavior & Cancellation Ratio (when Orders app installed & has orders) */}
              {contactDetails?.behavior && (
                <div className="flex flex-col gap-2.5 rounded-2xl bg-muted/40 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold">
                      Customer Behavior
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        contactDetails.behavior.riskLevel === "trusted"
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          : contactDetails.behavior.riskLevel === "moderate"
                            ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                            : contactDetails.behavior.riskLevel === "high_risk"
                              ? "bg-destructive/15 text-destructive"
                              : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {contactDetails.behavior.riskLevel === "trusted"
                        ? "Trusted"
                        : contactDetails.behavior.riskLevel === "moderate"
                          ? "Moderate"
                          : contactDetails.behavior.riskLevel === "high_risk"
                            ? "High Risk"
                            : "New Buyer"}
                    </span>
                  </div>

                  {contactDetails.behavior.successRate !== null && (
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-muted-foreground">
                          Delivery success
                        </span>
                        <span className="font-semibold tabular-nums">
                          {contactDetails.behavior.successRate}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-background">
                        <div
                          className={`h-full rounded-full transition-all ${
                            contactDetails.behavior.riskLevel === "trusted"
                              ? "bg-emerald-500"
                              : contactDetails.behavior.riskLevel === "moderate"
                                ? "bg-amber-500"
                                : "bg-destructive"
                          }`}
                          style={{
                            width: `${contactDetails.behavior.successRate}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-1.5 text-center">
                    <div className="rounded-xl bg-background/90 py-1.5">
                      <div className="text-[12.5px] font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {contactDetails.behavior.deliveredCount}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        Delivered
                      </div>
                    </div>
                    <div className="rounded-xl bg-background/90 py-1.5">
                      <div className="text-[12.5px] font-bold tabular-nums text-amber-600 dark:text-amber-400">
                        {contactDetails.behavior.cancelledCount}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        Cancelled
                      </div>
                    </div>
                    <div className="rounded-xl bg-background/90 py-1.5">
                      <div className="text-[12.5px] font-bold tabular-nums text-destructive">
                        {contactDetails.behavior.returnedCount}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        Returned
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Top Purchased Products */}
              {contactDetails?.topProducts &&
                contactDetails.topProducts.length > 0 && (
                  <div className="flex flex-col gap-2 rounded-2xl bg-muted/40 p-3.5">
                    <div className="flex items-center gap-1.5 text-[12px] font-semibold">
                      <ShoppingBag className="size-3.5 text-muted-foreground" />
                      <span>Products Purchased</span>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {contactDetails.topProducts.map(
                        (prod: ChatPurchasedProduct) => (
                          <div
                            key={prod.name}
                            className="flex items-center justify-between gap-2 rounded-xl bg-background/90 px-3 py-2"
                          >
                            <span className="min-w-0 flex-1 truncate text-[12px] font-medium">
                              {prod.name}
                            </span>
                            <div className="flex shrink-0 items-center gap-2 text-[11px] tabular-nums">
                              <span className="rounded-full bg-muted px-2 py-0 text-[10px] font-semibold">
                                {prod.qty}×
                              </span>
                              <span className="text-muted-foreground">
                                ৳{Math.round(prod.totalSpent).toLocaleString()}
                              </span>
                            </div>
                          </div>
                        ),
                      )}
                    </div>
                  </div>
                )}

              {/* Previous Orders (ONLY when Orders app is installed) */}
              {contactDetails?.hasOrdersApp && (
                <div className="flex flex-col gap-2 rounded-2xl bg-muted/40 p-3.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-[12px] font-semibold">
                      <Package className="size-3.5 text-muted-foreground" />
                      <span>Previous Orders</span>
                    </div>
                    {contactDetails.orders.length > 0 && (
                      <button
                        type="button"
                        className="text-[11px] font-medium text-primary hover:underline"
                        onClick={() =>
                          navigate(
                            `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/orders`,
                          )
                        }
                      >
                        View all
                      </button>
                    )}
                  </div>
                  {contactDetails.orders.length === 0 ? (
                    <div className="rounded-xl bg-background/80 px-3 py-3 text-center text-[11.5px] text-muted-foreground">
                      No previous orders yet.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-1.5">
                      {contactDetails.orders.map((ord: ChatOrderSummary) => (
                        <button
                          key={ord.id}
                          type="button"
                          onClick={() =>
                            Drawer.open("orders:view", {
                              orderId: ord.id,
                              orderNumber: ord.orderNumber,
                            })
                          }
                          className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-transparent bg-background/90 px-3 py-2 text-left transition-all hover:border-primary/40 hover:bg-background"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-[12px] font-semibold">
                              {ord.orderNumber}
                            </div>
                            <div className="text-[10.5px] text-muted-foreground">
                              {ord.itemsCount} item
                              {ord.itemsCount === 1 ? "" : "s"} ·{" "}
                              {ord.createdAt
                                ? new Date(ord.createdAt).toLocaleDateString(
                                    "en-US",
                                    { month: "short", day: "numeric" },
                                  )
                                : "—"}
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <div className="text-[12px] font-semibold tabular-nums">
                              ৳{Math.round(ord.grandTotal).toLocaleString()}
                            </div>
                            <span className="inline-block rounded-full bg-muted px-2 py-0 text-[9.5px] font-medium capitalize text-muted-foreground">
                              {ord.status.replace(/_/g, " ")}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Clean Status Selector */}
              <div className="flex flex-col gap-1.5">
                <span className="px-1 text-[11.5px] font-semibold text-muted-foreground">
                  Status
                </span>
                <Select
                  value={String(activeConv.status ?? "open")}
                  disabled={!canReply}
                  onValueChange={(v) =>
                    void handleStatusChange((v as ConversationStatus) || "open")
                  }
                >
                  <SelectTrigger className="h-9 w-full rounded-xl border-0 bg-muted/50 text-xs font-medium capitalize hover:bg-muted/80">
                    <SelectValue>{activeConv.status}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="open">Open</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="resolved">Resolved</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Clean Internal Notes */}
              <div className="flex flex-col gap-1.5">
                <span className="px-1 text-[11.5px] font-semibold text-muted-foreground">
                  Internal Notes
                </span>
                <Textarea
                  rows={3}
                  value={notesDraft}
                  disabled={!canReply}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  onBlur={() => void handleSaveNotes()}
                  placeholder="Write a private note about this customer…"
                  className="resize-none rounded-xl border-0 bg-muted/50 text-xs focus-visible:bg-muted/70"
                />
              </div>
            </div>
          </ScrollArea>
        </div>
      )}

      {/* Image / GIF Fullscreen Preview Modal */}
      <Dialog
        open={Boolean(previewMedia)}
        onOpenChange={(open) => {
          if (!open) setPreviewMedia(null);
        }}
      >
        <DialogContent className="max-w-[90vw] border-border/50 bg-background/95 p-3 backdrop-blur sm:max-w-3xl">
          <DialogHeader className="sr-only">
            <DialogTitle>{previewMedia?.alt ?? "Media Preview"}</DialogTitle>
            <DialogDescription>Full size preview</DialogDescription>
          </DialogHeader>
          {previewMedia && (
            <div className="flex flex-col items-center gap-3">
              <img
                src={previewMedia.url}
                alt={previewMedia.alt}
                className="max-h-[75vh] w-auto max-w-full rounded-xl object-contain"
              />
              <a
                href={previewMedia.url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full bg-muted px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/80"
              >
                Open original
              </a>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Chat Settings Modal */}
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Chat Settings</DialogTitle>
            <DialogDescription>
              Customize notifications, typing behavior & messaging shortcuts.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col divide-y divide-border/60 py-1">
            <div className="flex items-center justify-between gap-4 py-3">
              <div className="flex items-start gap-3">
                <Volume2 className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div>
                  <div className="text-sm font-medium">Sound notifications</div>
                  <div className="text-xs text-muted-foreground">
                    Play a soft chime when a new message arrives
                  </div>
                </div>
              </div>
              <Switch
                checked={chatSettings.soundNotifications}
                onCheckedChange={(v) =>
                  void updateChatSetting("soundNotifications", v)
                }
              />
            </div>

            <div className="flex items-center justify-between gap-4 py-3">
              <div className="flex items-start gap-3">
                <Bell className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div>
                  <div className="text-sm font-medium">Desktop alerts</div>
                  <div className="text-xs text-muted-foreground">
                    Show browser notifications when tab is inactive
                  </div>
                </div>
              </div>
              <Switch
                checked={chatSettings.desktopNotifications}
                onCheckedChange={(v) =>
                  void updateChatSetting("desktopNotifications", v)
                }
              />
            </div>

            <div className="flex items-center justify-between gap-4 py-3">
              <div className="flex items-start gap-3">
                <Keyboard className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div>
                  <div className="text-sm font-medium">Enter to send</div>
                  <div className="text-xs text-muted-foreground">
                    Use Shift+Enter for a new line
                  </div>
                </div>
              </div>
              <Switch
                checked={chatSettings.enterToSend}
                onCheckedChange={(v) =>
                  void updateChatSetting("enterToSend", v)
                }
              />
            </div>

            <div className="flex items-center justify-between gap-4 py-3">
              <div className="flex items-start gap-3">
                <MessageSquarePlus className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div>
                  <div className="text-sm font-medium">Typing indicator</div>
                  <div className="text-xs text-muted-foreground">
                    Show when you are typing in Messenger
                  </div>
                </div>
              </div>
              <Switch
                checked={chatSettings.sendTypingIndicator}
                onCheckedChange={(v) =>
                  void updateChatSetting("sendTypingIndicator", v)
                }
              />
            </div>

            <div className="flex items-center justify-between gap-4 py-3">
              <div className="flex items-start gap-3">
                <Bot className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div>
                  <div className="text-sm font-medium">
                    Auto-pause AI on reply
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Pause AI auto-reply when an agent replies manually
                  </div>
                </div>
              </div>
              <Switch
                checked={chatSettings.autoPauseAiOnReply}
                onCheckedChange={(v) =>
                  void updateChatSetting("autoPauseAiOnReply", v)
                }
              />
            </div>
          </div>

            <div className="flex items-center gap-2 border-t pt-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="flex-1 gap-1.5"
              onClick={() => {
                setSettingsOpen(false);
                navigate(`${chatBaseHref}/canned-replies`);
              }}
            >
              <Zap className="size-3.5" />
              Quick Replies
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="flex-1 gap-1.5"
              onClick={() => {
                setSettingsOpen(false);
                navigate(`${chatBaseHref}/channels`);
              }}
            >
              <PlugZap className="size-3.5" />
              Channels & AI
            </Button>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-full justify-between rounded-xl bg-muted/50 px-3 text-xs hover:bg-muted"
            onClick={() => {
              setSettingsOpen(false);
              setBlockedOpen(true);
            }}
          >
            <span className="flex items-center gap-2">
              <Ban className="size-3.5 text-muted-foreground" />
              Blocked Contacts
            </span>
            <span className="rounded-full bg-background px-2 py-0.5 text-[11px] font-semibold tabular-nums">
              {blockedConversations.length}
            </span>
          </Button>
        </DialogContent>
      </Dialog>

      {/* Blocked Contacts Modal */}
      <Dialog open={blockedOpen} onOpenChange={setBlockedOpen}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Blocked Contacts</DialogTitle>
            <DialogDescription>
              Messages from blocked contacts are silently ignored until unblocked.
            </DialogDescription>
          </DialogHeader>
          {blockedConversations.length === 0 ? (
            <div className="rounded-2xl bg-muted/50 px-5 py-10 text-center">
              <div className="mx-auto mb-2 flex size-10 items-center justify-center rounded-full bg-background text-muted-foreground">
                <Ban className="size-5" />
              </div>
              <div className="text-sm font-semibold">No blocked contacts</div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Contacts you block will appear here.
              </p>
            </div>
          ) : (
            <ScrollArea className="max-h-80">
              <div className="flex flex-col gap-1.5 pr-2">
                {blockedConversations.map((c: any) => {
                  const ch = (c.channel as ConversationChannel) ?? "web";
                  const meta = CHANNEL_META[ch] ?? CHANNEL_META.web;
                  return (
                    <div
                      key={c.id}
                      className="flex items-center gap-3 rounded-xl border bg-background px-3 py-2.5"
                    >
                      <Avatar className="size-9 shrink-0">
                        {c.contactAvatar ? (
                          <AvatarImage
                            src={String(c.contactAvatar)}
                            alt={String(c.contactName ?? "")}
                            className="object-cover"
                          />
                        ) : null}
                        <AvatarFallback className="text-xs font-semibold">
                          {getInitials(String(c.contactName ?? "?"))}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">
                          {c.contactName}
                        </div>
                        <div className="truncate text-[11px] text-muted-foreground">
                          {meta.label}
                          {c.blockedAt
                            ? ` · Blocked ${new Date(c.blockedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
                            : ""}
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => handleToggleBlock(c)}
                      >
                        Unblock
                      </Button>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
