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
  Link2,
  Loader2,
  Mail,
  MapPin,
  MessageSquarePlus,
  Mic,
  MoreHorizontal,
  Package,
  Paperclip,
  Phone,
  PhoneMissed,
  PlugZap,
  Plus,
  ReceiptText,
  Search,
  Send,
  Settings,
  ShoppingBag,
  Smile,
  Sparkles,
  Square,
  SquarePen,
  StickyNote,
  Trash2,
  Unlink2,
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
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
  deleteChatUploadedMedia,
  draftCustomerAiReplyForChat,
  getChatContactDetails,
  getChatUserSettings,
  linkConversationCustomer,
  searchCustomersForChatLink,
  unlinkConversationCustomer,
  type ChatLinkableCustomer,
  getChatIntegrationSources,
  listChatOrgMembers,
  saveChatUserSettings,
  searchChatOrders,
  searchChatProducts,
  sendChatOrderReceipt,
  sendChatProductCard,
  sendChatTypingAction,
  sendChatUploadedMedia,
  sendOutboundChatMessage,
  uploadChatMedia,
  type ChatCatalogOrder,
  type ChatCatalogProduct,
  type ChatOrderSummary,
  type ChatOrgMember,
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

type InboxFilter = "all" | "mine" | "unread" | "pending" | "resolved" | "blocked";

type OptimisticMessage = {
  id: string;
  conversationId: number;
  direction: "inbound" | "outbound";
  senderType: MessageSenderType;
  senderName: string;
  type: "text" | "image" | "file";
  body: string | null;
  attachmentUrl?: string;
  metaJson?: string;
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
  const [showInfo, setShowInfo] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1280 : true,
  );
  const [composer, setComposer] = useState("");
  const [sending, setSending] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState("");
  const [productPickerOpen, setProductPickerOpen] = useState(false);
  const [productQuery, setProductQuery] = useState("");
  const [sendingProductId, setSendingProductId] = useState<number | null>(null);
  const [orderPickerOpen, setOrderPickerOpen] = useState(false);
  const [orderQuery, setOrderQuery] = useState("");
  const [sendingOrderId, setSendingOrderId] = useState<number | null>(null);
  const [noteMode, setNoteMode] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [draftingAi, setDraftingAi] = useState(false);
  const [slashDismissed, setSlashDismissed] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [recordingVoice, setRecordingVoice] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [pendingAttachments, setPendingAttachments] = useState<
    Array<{
      id: string;
      fileName: string;
      mimeType: string;
      previewUrl: string | null;
      status: "uploading" | "ready" | "error";
      uploadedUrl?: string;
      attachmentType?: "image" | "audio" | "video" | "file";
    }>
  >([]);
  const cancelRecordRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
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

  const profileIdForSettings = Number((workspace as any)?.profileId ?? 0);
  const freshSettingsState = useSync(
    () =>
      profileIdForSettings > 0
        ? getChatUserSettings({ profileId: profileIdForSettings })
        : Promise.resolve(null),
    [profileIdForSettings],
  );

  useEffect(() => {
    if (freshSettingsState.data) {
      setChatSettings({ ...DEFAULT_CHAT_SETTINGS, ...freshSettingsState.data });
    }
  }, [freshSettingsState.data]);

  useEffect(() => {
    const saved = (workspace?.preferences as any)?.chat;
    if (saved && typeof saved === "object" && !freshSettingsState.data) {
      setChatSettings({ ...DEFAULT_CHAT_SETTINGS, ...saved });
    }
  }, [workspace?.preferences, freshSettingsState.data]);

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

  const slashQuery =
    composer.startsWith("/") && !composer.includes(" ") && !composer.includes("\n")
      ? composer.slice(1).toLowerCase()
      : null;
  const slashMatches = useMemo(() => {
    if (slashQuery === null || slashDismissed) return [];
    const list = Array.isArray(repliesState.data) ? repliesState.data : [];
    if (!slashQuery) return list.slice(0, 8);
    return list
      .filter((r: any) => {
        const sc = String(r.shortcut ?? "").replace(/^\//, "").toLowerCase();
        const title = String(r.title ?? "").toLowerCase();
        const body = String(r.body ?? "").toLowerCase();
        return (
          sc.includes(slashQuery) ||
          title.includes(slashQuery) ||
          body.includes(slashQuery)
        );
      })
      .slice(0, 8);
  }, [slashQuery, slashDismissed, repliesState.data]);

  const orgMembersState = useSync(
    () => listChatOrgMembers({ orgId }),
    [orgId],
  );
  const orgMembers: ChatOrgMember[] = Array.isArray(orgMembersState.data)
    ? orgMembersState.data
    : [];

  const chatProductsState = useSync(
    () => searchChatProducts({ orgId, query: productQuery }),
    [orgId, productQuery],
  );
  const hasProductsApp = Boolean(chatProductsState.data?.hasProductsApp);
  const chatCatalogProducts: ChatCatalogProduct[] = Array.isArray(
    chatProductsState.data?.items,
  )
    ? chatProductsState.data.items
    : [];

  const chatOrdersState = useSync(
    () =>
      selectedId
        ? searchChatOrders({
            orgId,
            conversationId: selectedId,
            query: orderQuery,
          })
        : Promise.resolve({ hasOrdersApp: false, items: [] }),
    [orgId, selectedId, orderQuery],
  );
  const hasOrdersApp = Boolean(chatOrdersState.data?.hasOrdersApp);
  const chatCatalogOrders: ChatCatalogOrder[] = Array.isArray(
    chatOrdersState.data?.items,
  )
    ? chatOrdersState.data.items
    : [];

  const handleSendOrderReceipt = async (ord: ChatCatalogOrder) => {
    if (!activeConv || sendingOrderId) return;
    setSendingOrderId(ord.id);
    try {
      const res = await sendChatOrderReceipt({
        orgId,
        conversationId: Number(activeConv.id),
        orderId: ord.id,
        senderName: user?.name || "Agent",
      });
      if (!res.ok) {
        toast.add({
          title: res.error || "Could not send order receipt.",
          type: "error",
        });
      } else {
        setOrderPickerOpen(false);
        await Promise.all([msgState.reload(), convState.reload()]);
      }
    } finally {
      setSendingOrderId(null);
    }
  };

  const handleDraftAiReply = async () => {
    if (!activeConv || draftingAi) return;
    setDraftingAi(true);
    try {
      const res = await draftCustomerAiReplyForChat({
        orgId,
        conversationId: Number(activeConv.id),
      });
      if (!res.ok || !res.reply) {
        toast.add({
          title: res.error || "Could not generate AI reply.",
          type: "error",
        });
      } else {
        setComposer(res.reply);
      }
    } finally {
      setDraftingAi(false);
    }
  };

  const handleSendProductCard = async (prod: ChatCatalogProduct) => {
    if (!activeConv || sendingProductId) return;
    setSendingProductId(prod.id);
    try {
      const res = await sendChatProductCard({
        orgId,
        conversationId: Number(activeConv.id),
        productId: prod.id,
        senderName: user?.name || "Agent",
      });
      if (!res.ok) {
        toast.add({
          title: res.error || "Could not send product card.",
          type: "error",
        });
      } else {
        setProductPickerOpen(false);
        await Promise.all([msgState.reload(), convState.reload()]);
      }
    } finally {
      setSendingProductId(null);
    }
  };

  const hasUploadingAttachment = pendingAttachments.some(
    (a) => a.status === "uploading",
  );
  const hasReadyAttachment = pendingAttachments.some(
    (a) => a.status === "ready" && Boolean(a.uploadedUrl),
  );

  const stageAndUploadBlob = async (
    fileName: string,
    mimeType: string,
    blob: Blob,
  ) => {
    const id = `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const isMediaPreview = /^image\/|^audio\//i.test(mimeType);
    const previewUrl = isMediaPreview ? URL.createObjectURL(blob) : null;
    const attachmentType: "image" | "audio" | "video" | "file" = /^image\//i.test(
      mimeType,
    )
      ? "image"
      : /^audio\//i.test(mimeType)
        ? "audio"
        : /^video\//i.test(mimeType)
          ? "video"
          : "file";

    setPendingAttachments((prev) => [
      ...prev,
      { id, fileName, mimeType, previewUrl, status: "uploading", attachmentType },
    ]);

    try {
      const buf = await blob.arrayBuffer();
      let binary = "";
      const bytes = new Uint8Array(buf);
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
      }
      const base64Data = btoa(binary);
      const res = await uploadChatMedia({
        orgId,
        fileName,
        mimeType,
        base64Data,
      });
      if (!res.ok || !res.url) {
        setPendingAttachments((prev) =>
          prev.map((a) => (a.id === id ? { ...a, status: "error" } : a)),
        );
        toast.add({
          title: res.error || "Could not upload attachment.",
          type: "error",
        });
        return;
      }
      setPendingAttachments((prev) =>
        prev.map((a) =>
          a.id === id
            ? {
                ...a,
                status: "ready",
                uploadedUrl: res.url,
                attachmentType: res.attachmentType ?? attachmentType,
              }
            : a,
        ),
      );
    } catch {
      setPendingAttachments((prev) =>
        prev.map((a) => (a.id === id ? { ...a, status: "error" } : a)),
      );
      toast.add({ title: "Upload failed.", type: "error" });
    }
  };

  const removePendingAttachment = (id: string) => {
    setPendingAttachments((prev) => {
      const target = prev.find((a) => a.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      if (target?.uploadedUrl) {
        void deleteChatUploadedMedia({ orgId, url: target.uploadedUrl });
      }
      return prev.filter((a) => a.id !== id);
    });
  };

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      toast.add({ title: "Max file size is 15 MB.", type: "error" });
      return;
    }
    await stageAndUploadBlob(
      file.name || "attachment",
      file.type || "application/octet-stream",
      file,
    );
  };

  const stopVoiceRecording = (discard: boolean) => {
    cancelRecordRef.current = discard;
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    mediaRecorderRef.current?.stop();
    setRecordingVoice(false);
  };

  const handleToggleVoiceRecord = async () => {
    if (!activeConv || uploadingMedia) return;
    if (recordingVoice) {
      stopVoiceRecording(false);
      return;
    }
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      toast.add({
        title: "Voice recording is not supported in this browser.",
        type: "error",
      });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = MediaRecorder.isTypeSupported("audio/mp4")
        ? "audio/mp4"
        : MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
          ? "audio/webm;codecs=opus"
          : "audio/webm";
      const recorder = new MediaRecorder(stream, { mimeType: preferredMime });
      recordChunksRef.current = [];
      cancelRecordRef.current = false;
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const discard = cancelRecordRef.current;
        cancelRecordRef.current = false;
        const blob = new Blob(recordChunksRef.current, { type: preferredMime });
        recordChunksRef.current = [];
        setRecordSec(0);
        if (!discard && blob.size > 0) {
          const ext = preferredMime.includes("mp4") ? "m4a" : "webm";
          void stageAndUploadBlob(`voice-${Date.now()}.${ext}`, preferredMime, blob);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordSec(0);
      setRecordingVoice(true);
      recordTimerRef.current = setInterval(() => {
        setRecordSec((s) => s + 1);
      }, 1000);
    } catch {
      toast.add({
        title: "Microphone permission denied.",
        type: "error",
      });
    }
  };

  const QUICK_EMOJIS = [
    "😊", "🙏", "👍", "❤️", "🎉", "✅",
    "🔥", "💯", "😍", "🤝", "👋", "📦",
    "🚚", "💳", "⭐", "✨", "😄", "🥰",
    "👌", "📞", "💬", "🛍️", "⏰", "🙏",
  ];

  const sourcesState = useSync(async () => {
    if (!orgId) return [];
    return getChatIntegrationSources({ orgId });
  }, [orgId]);

  const contactDetailsState = useSync(async () => {
    if (!orgId || !selectedId) return null;
    return getChatContactDetails({ orgId, conversationId: selectedId });
  }, [orgId, selectedId]);
  const contactDetails = contactDetailsState.data;

  // Customer link/unlink state for active conversation
  const [linkCustomerOpen, setLinkCustomerOpen] = useState(false);
  const [linkCustomerQuery, setLinkCustomerQuery] = useState("");
  const [linkCustomerResults, setLinkCustomerResults] = useState<
    ChatLinkableCustomer[]
  >([]);
  const [linkCustomerLoading, setLinkCustomerLoading] = useState(false);
  const [linkCustomerBusy, setLinkCustomerBusy] = useState(false);

  useEffect(() => {
    setLinkCustomerOpen(false);
    setLinkCustomerQuery("");
  }, [selectedId]);

  useEffect(() => {
    if (!linkCustomerOpen || !orgId) return;
    let active = true;
    setLinkCustomerLoading(true);
    const timer = window.setTimeout(() => {
      searchCustomersForChatLink({ orgId, query: linkCustomerQuery })
        .then((rows) => {
          if (active) setLinkCustomerResults(rows ?? []);
        })
        .catch(() => {
          if (active) setLinkCustomerResults([]);
        })
        .finally(() => {
          if (active) setLinkCustomerLoading(false);
        });
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [linkCustomerOpen, linkCustomerQuery, orgId]);

  const handleLinkCustomer = async (customerId: number) => {
    if (!orgId || !activeConv || !customerId) return;
    setLinkCustomerBusy(true);
    try {
      const res = await linkConversationCustomer({
        orgId,
        conversationId: Number(activeConv.id),
        customerId,
      });
      if (!res?.ok) {
        toast.add({
          title: res?.error || "Failed to link customer.",
          type: "error",
        });
        return;
      }
      setLinkCustomerOpen(false);
      await Promise.all([convState.reload(), contactDetailsState.reload()]);
    } finally {
      setLinkCustomerBusy(false);
    }
  };

  const handleUnlinkCustomer = async () => {
    if (!orgId || !activeConv || !contactDetails?.customer) return;
    const confirmed = await Confirm.danger({
      title: "Unlink customer?",
      description: `Unlink ${contactDetails.customer.name} from this conversation? The customer profile and orders will not be deleted.`,
      confirmText: "Unlink",
    });
    if (!confirmed) return;
    setLinkCustomerBusy(true);
    try {
      const res = await unlinkConversationCustomer({
        orgId,
        conversationId: Number(activeConv.id),
      });
      if (!res?.ok) {
        toast.add({
          title: res?.error || "Failed to unlink customer.",
          type: "error",
        });
        return;
      }
      await Promise.all([convState.reload(), contactDetailsState.reload()]);
    } finally {
      setLinkCustomerBusy(false);
    }
  };

  const handleCreateAndLinkCustomer = () => {
    if (!activeConv) return;
    Drawer.open(
      "customers:create",
      {
        initialName: activeConv.contactName,
        initialPhone: activeConv.contactPhone ?? "",
      },
      {
        onSuccess: (saved: any) => {
          const newId = Number(saved?.id ?? 0);
          if (newId > 0) {
            void handleLinkCustomer(newId);
          }
        },
      },
    );
  };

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

  const currentUserId = Number(user?.id ?? 0);

  const filterCounts = useMemo(() => {
    let all = 0;
    let mine = 0;
    let unread = 0;
    let pending = 0;
    let resolved = 0;
    let blocked = 0;
    for (const c of conversations) {
      if (c.isBlocked) {
        blocked++;
        continue;
      }
      const status = String(c.status ?? "open");
      if (status !== "resolved") all++;
      if (
        currentUserId > 0 &&
        Number(c.assignedUserId ?? 0) === currentUserId &&
        status !== "resolved"
      ) {
        mine++;
      }
      if (Number(c.unreadCount ?? 0) > 0 && status !== "resolved") unread++;
      if (status === "pending") pending++;
      if (status === "resolved") resolved++;
    }
    return { all, mine, unread, pending, resolved, blocked };
  }, [conversations, currentUserId]);

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((c: any) => {
      const isBlocked = Boolean(c.isBlocked);
      if (filter === "blocked") {
        if (!isBlocked) return false;
      } else if (isBlocked) {
        return false;
      }
      const status = String(c.status ?? "open");
      if (!q && filter === "all" && status === "resolved") return false;
      if (
        filter === "mine" &&
        (currentUserId <= 0 ||
          Number(c.assignedUserId ?? 0) !== currentUserId ||
          status === "resolved")
      ) {
        return false;
      }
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
  }, [conversations, filter, search, sourceMap, currentUserId]);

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

    const unsubConv = Socket.on<{ conversationId?: number }>(
      "chat:conversation_updated",
      (payload) => {
        void convState.reload();
        if (
          payload?.conversationId &&
          Number(payload.conversationId) === Number(selectedId)
        ) {
          void msgState.reload();
        }
      },
    );
    const unsubMsg = Socket.on<{ conversationId?: number }>(
      "chat:message_new",
      (payload) => {
        void convState.reload();
        if (
          payload?.conversationId &&
          Number(payload.conversationId) === Number(selectedId)
        ) {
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
    setSlashDismissed(false);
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
    if (!activeConv || !canReply || hasUploadingAttachment) return;
    const readyAtts = pendingAttachments.filter(
      (a) => a.status === "ready" && Boolean(a.uploadedUrl),
    );
    const body = composer.trim();
    if (!body && readyAtts.length === 0) return;
    emitTypingOff(activeConv);
    if (readyAtts.length > 0 && !noteMode && (!overrideSender || overrideSender === "agent")) {
      const toSend = [...readyAtts];
      const convId = Number(activeConv.id);
      const senderName = user?.name ?? "Agent";
      setSending(true);
      try {
        let allOk = true;
        for (let idx = 0; idx < toSend.length; idx++) {
          const att = toSend[idx]!;
          const res = await sendChatUploadedMedia({
            orgId,
            conversationId: convId,
            senderName,
            url: att.uploadedUrl,
            fileName: att.fileName,
            mimeType: att.mimeType,
            attachmentType: att.attachmentType,
            caption: idx === 0 && body ? body : undefined,
            autoPauseAi: chatSettings.autoPauseAiOnReply,
            autoPauseMinutes: chatSettings.autoResumeAiMinutes,
          });
          if (!res.ok) {
            allOk = false;
            toast.add({
              title: res.error || "Could not send attachment.",
              type: "error",
            });
          }
        }
        // Only clear input & attachments AFTER server confirms send
        if (allOk) {
          setComposer("");
          setPendingAttachments((prev) => {
            for (const a of prev) {
              if (a.previewUrl && toSend.some((s) => s.id === a.id)) {
                URL.revokeObjectURL(a.previewUrl);
              }
            }
            return prev.filter((a) => !toSend.some((s) => s.id === a.id));
          });
        }
        await Promise.all([msgState.reload(), convState.reload()]);
        requestAnimationFrame(() => scrollTimelineToBottom("smooth"));
      } finally {
        setSending(false);
      }
      return;
    }
    if (!body) return;
    if (noteMode && (!overrideSender || overrideSender === "agent")) {
      setSending(true);
      setComposer("");
      try {
        await ChatMessageModel.create({
          data: {
            organization: orgId,
            conversation: Number(activeConv.id),
            direction: "outbound",
            senderType: "system",
            senderName: user?.name || "Agent",
            type: "text",
            body: `[Internal Note] ${body}`,
            metaJson: JSON.stringify({ internalNote: true }),
          },
        });
        await msgState.reload();
      } finally {
        setSending(false);
      }
      return;
    }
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
          // Rolling pause whenever a human agent replies (uses configured Auto-resume AI minutes; 0 = manual resume)
          ...(senderType === "agent" &&
          (activeConv.aiEnabled || activeConv.aiPausedUntil) &&
          chatSettings.autoPauseAiOnReply
            ? Number(chatSettings.autoResumeAiMinutes ?? 5) > 0
              ? {
                  aiEnabled: true,
                  aiPausedUntil: new Date(
                    Date.now() +
                      Number(chatSettings.autoResumeAiMinutes ?? 5) * 60_000,
                  ),
                }
              : {
                  aiEnabled: false,
                  aiPausedUntil: null,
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

  const handleAssignUser = async (value: string) => {
    if (!activeConv || !canReply) return;
    const isUnassigned = !value || value === "unassigned";
    const member = isUnassigned
      ? null
      : orgMembers.find((m) => String(m.id) === value) ?? null;
    await ChatConversationModel.update({
      where: { id: Number(activeConv.id) },
      data: {
        assignedUserId: member ? member.id : null,
        assignedUserName: member ? member.name : null,
      },
    });
    toast.add({
      title: member ? `Assigned to ${member.name}.` : "Unassigned.",
      type: "success",
    });
    await convState.reload();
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
              title="Chat Settings"
              onClick={() => navigate(`${chatBaseHref}/settings`)}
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

        {/* Messenger-style Filter Pills (4 clean tabs + More menu for Resolved & Blocked) */}
        <div className="flex shrink-0 items-center gap-1 px-4 pb-3">
          {(
            [
              { key: "all", label: "All" },
              { key: "mine", label: "Mine" },
              { key: "unread", label: "Unread" },
              { key: "pending", label: "Pending" },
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

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  title="More views"
                  className={`flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors ${
                    filter === "resolved" || filter === "blocked"
                      ? "bg-[#0084FF]/15 text-[#0084FF] dark:bg-[#0084FF]/25 dark:text-[#4599FF]"
                      : "text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                  }`}
                >
                  <MoreHorizontal className="size-4" />
                </button>
              }
            />
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem
                onClick={() => setFilter("resolved")}
                className="flex items-center justify-between gap-2 text-xs"
              >
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="size-3.5 text-emerald-600" />
                  Resolved
                </span>
                <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] tabular-nums text-muted-foreground">
                  {filterCounts.resolved}
                </span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setFilter("blocked")}
                className="flex items-center justify-between gap-2 text-xs"
              >
                <span className="flex items-center gap-2">
                  <Ban className="size-3.5 text-destructive" />
                  Blocked
                </span>
                <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] tabular-nums text-muted-foreground">
                  {filterCounts.blocked}
                </span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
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
                      : filter === "mine"
                        ? "No chats assigned to you"
                        : filter === "resolved"
                          ? "No resolved chats"
                          : filter === "blocked"
                            ? "No blocked contacts"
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
                          className={`absolute -bottom-0.5 -right-0.5 flex size-[18px] items-center justify-center overflow-hidden rounded-full ring-2 ring-background ${meta.avatarBadgeClass}`}
                          title={meta.label}
                        >
                          <Icon className="size-full" />
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span
                              className={`truncate text-[14px] leading-snug ${
                                isUnread
                                  ? "font-bold text-foreground"
                                  : "font-semibold text-foreground/95"
                              }`}
                            >
                              {conv.contactName}
                            </span>
                            {convSource.logo ? (
                              <img
                                src={convSource.logo}
                                alt={convSource.label ?? ""}
                                title={convSource.label ?? undefined}
                                className="size-3.5 shrink-0 rounded-full object-cover opacity-85 ring-1 ring-border/50"
                              />
                            ) : null}
                          </div>
                          <span
                            className={`shrink-0 text-[11px] ${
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
                          {conv.assignedUserName && (() => {
                            const assignedMember = orgMembers.find(
                              (m) => m.id === Number(conv.assignedUserId ?? 0),
                            );
                            const assignedAvatar = assignedMember?.avatar || null;
                            if (assignedAvatar) {
                              return (
                                <img
                                  src={assignedAvatar}
                                  alt={String(conv.assignedUserName)}
                                  title={`Assigned to ${String(conv.assignedUserName)}`}
                                  className="size-4 shrink-0 rounded-full object-cover"
                                />
                              );
                            }
                            return (
                              <span
                                title={`Assigned to ${String(conv.assignedUserName)}`}
                                className={`flex size-4 shrink-0 items-center justify-center rounded-full text-[8px] font-bold leading-none ${
                                  currentUserId > 0 &&
                                  Number(conv.assignedUserId ?? 0) ===
                                    currentUserId
                                    ? "bg-[#0084FF]/15 text-[#0084FF] dark:bg-[#0084FF]/25 dark:text-[#4599FF]"
                                    : "bg-muted text-muted-foreground"
                                }`}
                              >
                                {getInitials(String(conv.assignedUserName))}
                              </span>
                            );
                          })()}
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
                      className={`absolute -bottom-0.5 -right-0.5 flex size-[18px] items-center justify-center overflow-hidden rounded-full ring-2 ring-background ${activeMeta.avatarBadgeClass}`}
                      title={activeMeta.label}
                    >
                      <ActiveChannelIcon className="size-full" />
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
                                  const audioCaption = String(
                                    parseJsonSafe<{ caption?: string }>(
                                      msg.metaJson,
                                      {},
                                    ).caption ?? "",
                                  ).trim();
                                  if (!audioCaption) {
                                    return (
                                      <VoiceMessagePlayer
                                        src={media.url}
                                        isOutbound={!isInbound}
                                      />
                                    );
                                  }
                                  return (
                                    <div
                                      className={`overflow-hidden rounded-2xl shadow-sm ${
                                        isInbound
                                          ? "border border-border/70 bg-muted text-foreground"
                                          : "bg-primary text-primary-foreground"
                                      }`}
                                    >
                                      <VoiceMessagePlayer
                                        src={media.url}
                                        isOutbound={!isInbound}
                                      />
                                      <div
                                        className={`whitespace-pre-wrap break-words border-t px-3.5 py-2 text-[13.5px] leading-snug ${
                                          isInbound
                                            ? "border-border/60"
                                            : "border-primary-foreground/20"
                                        }`}
                                      >
                                        {audioCaption}
                                      </div>
                                    </div>
                                  );
                                }

                                if (media?.kind === "video") {
                                  const videoCaption = String(
                                    parseJsonSafe<{ caption?: string }>(
                                      msg.metaJson,
                                      {},
                                    ).caption ?? "",
                                  ).trim();
                                  if (!videoCaption) {
                                    return <ChatVideoPlayer src={media.url} />;
                                  }
                                  return (
                                    <div
                                      className={`max-w-[300px] overflow-hidden rounded-2xl shadow-sm ${
                                        isInbound
                                          ? "border border-border/70 bg-muted text-foreground"
                                          : "bg-primary text-primary-foreground"
                                      }`}
                                    >
                                      <ChatVideoPlayer src={media.url} />
                                      <div className="whitespace-pre-wrap break-words px-3.5 py-2 text-[13.5px] leading-snug">
                                        {videoCaption}
                                      </div>
                                    </div>
                                  );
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
                                  const fileCaption = String(
                                    parseJsonSafe<{ caption?: string }>(
                                      msg.metaJson,
                                      {},
                                    ).caption ?? "",
                                  ).trim();
                                  const fileCard = (
                                    <a
                                      href={media.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="flex max-w-[280px] items-center gap-2.5 px-3.5 py-2.5 transition-colors hover:bg-muted/70"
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
                                  if (!fileCaption) {
                                    return (
                                      <div className="overflow-hidden rounded-2xl border bg-muted/50">
                                        {fileCard}
                                      </div>
                                    );
                                  }
                                  return (
                                    <div className="max-w-[280px] overflow-hidden rounded-2xl border bg-muted/50">
                                      {fileCard}
                                      <div className="border-t border-border/60 bg-background/60 px-3.5 py-2 text-[13px] leading-snug">
                                        {fileCaption}
                                      </div>
                                    </div>
                                  );
                                }

                                if (media) {
                                  const mediaCaption = String(
                                    parseJsonSafe<{ caption?: string }>(
                                      msg.metaJson,
                                      {},
                                    ).caption ?? "",
                                  ).trim();
                                  const altLabel =
                                    media.kind === "sticker"
                                      ? "Sticker"
                                      : media.kind === "gif"
                                        ? "GIF"
                                        : "Image";
                                  const imgNode = (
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
                                      className={`block overflow-hidden text-left ${
                                        mediaCaption ? "w-full" : "rounded-2xl"
                                      } ${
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
                                            : `block h-auto w-auto max-h-72 max-w-[300px] object-contain ${
                                                mediaCaption ? "w-full" : "rounded-2xl"
                                              } ${
                                                msg._status === "sending"
                                                  ? "opacity-75"
                                                  : ""
                                              }`
                                        }
                                      />
                                    </button>
                                  );
                                  if (!mediaCaption) return imgNode;
                                  return (
                                    <div
                                      className={`max-w-[300px] overflow-hidden rounded-2xl shadow-sm ${
                                        isInbound
                                          ? "border border-border/70 bg-muted text-foreground"
                                          : "bg-primary text-primary-foreground"
                                      }`}
                                    >
                                      {imgNode}
                                      <div className="whitespace-pre-wrap break-words px-3.5 py-2 text-[13.5px] leading-snug">
                                        {mediaCaption}
                                      </div>
                                    </div>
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

                                    {richCards.length > 0 &&
                                      (() => {
                                        const renderCard = (
                                          c: (typeof richCards)[number],
                                          ci: number,
                                          single = false,
                                        ) => {
                                          const cardProductId =
                                            extractProductIdFromCard(c);
                                          return (
                                            <button
                                              key={ci}
                                              type="button"
                                              disabled={!cardProductId}
                                              onClick={() => {
                                                if (cardProductId) {
                                                  Drawer.open("products:view", {
                                                    productId: cardProductId,
                                                  });
                                                }
                                              }}
                                              className={`${
                                                single ? "w-[220px] max-w-full" : "h-full w-full"
                                              } overflow-hidden rounded-2xl border border-border/70 bg-card text-left text-card-foreground shadow-sm transition-all ${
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
                                                  className={`${
                                                    single ? "h-32" : "h-24"
                                                  } w-full object-cover`}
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
                                          );
                                        };

                                        if (richCards.length === 1) {
                                          return renderCard(richCards[0]!, 0, true);
                                        }

                                        return (
                                          <Carousel
                                            opts={{ align: "start", dragFree: true }}
                                            className="w-full max-w-full"
                                          >
                                            <CarouselContent className="-ml-2 pb-1">
                                              {richCards.slice(0, 6).map((c, ci) => (
                                                <CarouselItem
                                                  key={ci}
                                                  className="basis-[188px] pl-2"
                                                >
                                                  {renderCard(c, ci, false)}
                                                </CarouselItem>
                                              ))}
                                            </CarouselContent>
                                            <CarouselPrevious className="left-1.5 top-1/2 size-7 -translate-y-1/2 border-border/60 bg-background/90 shadow-md backdrop-blur-sm disabled:pointer-events-none disabled:opacity-0" />
                                            <CarouselNext className="right-1.5 top-1/2 size-7 -translate-y-1/2 border-border/60 bg-background/90 shadow-md backdrop-blur-sm disabled:pointer-events-none disabled:opacity-0" />
                                          </Carousel>
                                        );
                                      })()}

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
                <div className="relative w-full">
                  {slashMatches.length > 0 && (
                    <div className="absolute bottom-full left-0 right-0 z-30 mb-2 max-h-64 overflow-y-auto rounded-2xl border border-border/70 bg-popover p-1.5 shadow-lg">
                      <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Quick Replies
                      </div>
                      {slashMatches.map((r: any) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            setComposer(String(r.body ?? ""));
                            setSlashDismissed(true);
                          }}
                          className="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-muted"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-medium">
                              {r.title}
                            </div>
                            <div className="truncate text-[11px] text-muted-foreground">
                              {r.body}
                            </div>
                          </div>
                          <code className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-foreground/80">
                            {String(r.shortcut ?? "").startsWith("/")
                              ? r.shortcut
                              : `/${r.shortcut}`}
                          </code>
                        </button>
                      ))}
                    </div>
                  )}
                  <InputGroup
                    className={`rounded-3xl border shadow-none ${
                      noteMode
                        ? "border-amber-400/70 bg-amber-50/70 focus-within:border-amber-500 dark:bg-amber-950/25"
                        : "border-border/60 bg-muted/50 focus-within:border-[#0084FF]/50 focus-within:bg-background"
                    }`}
                  >
                    {/* Messenger-style Attachment & Voice Preview Strip */}
                    {pendingAttachments.length > 0 && (
                      <div className="flex w-full flex-wrap items-center gap-3 px-3.5 pt-3">
                        {pendingAttachments.map((att) => (
                          <div key={att.id} className="relative">
                            {att.attachmentType === "image" && att.previewUrl ? (
                              <div className="relative overflow-hidden rounded-xl border border-border/70 bg-background shadow-sm">
                                <img
                                  src={att.previewUrl}
                                  alt={att.fileName}
                                  className={`size-14 object-cover transition-opacity ${
                                    att.status === "uploading" ? "opacity-50" : "opacity-100"
                                  }`}
                                />
                                {att.status === "uploading" && (
                                  <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                                    <Loader2 className="size-4 animate-spin text-white" />
                                  </div>
                                )}
                              </div>
                            ) : att.attachmentType === "audio" && att.previewUrl ? (
                              <div className="flex items-center gap-2 rounded-2xl border border-border/70 bg-background p-1.5 shadow-sm">
                                <VoiceMessagePlayer
                                  src={att.previewUrl}
                                  isOutbound
                                />
                                {att.status === "uploading" && (
                                  <Loader2 className="mr-1 size-3.5 shrink-0 animate-spin text-muted-foreground" />
                                )}
                              </div>
                            ) : (
                              <div className="flex items-center gap-2 rounded-xl border border-border/70 bg-background px-3 py-2 shadow-sm">
                                <FileText className="size-4 shrink-0 text-primary" />
                                <span className="max-w-40 truncate text-xs font-medium">
                                  {att.fileName}
                                </span>
                                {att.status === "uploading" && (
                                  <Loader2 className="size-3.5 shrink-0 animate-spin text-muted-foreground" />
                                )}
                              </div>
                            )}
                            {att.status === "error" && (
                              <span className="mt-0.5 block text-[10px] font-medium text-destructive">
                                Upload failed
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => removePendingAttachment(att.id)}
                              className="absolute -right-2 -top-2 z-10 flex size-5 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-md transition-colors hover:border-destructive hover:bg-destructive hover:text-white"
                              title="Remove & delete file"
                            >
                              <X className="size-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Messenger-style Active Recording Bar */}
                    {recordingVoice ? (
                      <div className="flex w-full items-center justify-between gap-3 px-3.5 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => stopVoiceRecording(true)}
                            className="flex size-8 items-center justify-center rounded-full text-destructive hover:bg-destructive/10"
                            title="Discard recording"
                          >
                            <Trash2 className="size-4" />
                          </button>
                          <span className="size-2.5 animate-pulse rounded-full bg-red-500" />
                          <span className="font-mono text-xs font-semibold tabular-nums">
                            {Math.floor(recordSec / 60)}:
                            {String(recordSec % 60).padStart(2, "0")}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            Recording voice note…
                          </span>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          className="h-8 gap-1.5 rounded-full px-3 text-xs"
                          onClick={() => stopVoiceRecording(false)}
                        >
                          <Square className="size-3 fill-current" />
                          Stop &amp; Preview
                        </Button>
                      </div>
                    ) : (
                      <InputGroupTextarea
                      rows={1}
                      value={composer}
                      onChange={(e) => handleComposerChange(e.target.value)}
                      placeholder={
                        noteMode
                          ? "Write a private internal note (not sent to customer)…"
                          : "Aa (type / for quick replies)"
                      }
                      className="min-h-[44px] max-h-36 resize-none px-4 pt-3 pb-1 text-[13.5px] placeholder:text-muted-foreground/70"
                      onKeyDown={(e) => {
                        if (slashMatches.length > 0) {
                          if (e.key === "Escape") {
                            e.preventDefault();
                            setSlashDismissed(true);
                            return;
                          }
                          if (e.key === "Tab" || (e.key === "Enter" && !e.shiftKey)) {
                            e.preventDefault();
                            setComposer(String(slashMatches[0]?.body ?? ""));
                            setSlashDismissed(true);
                            return;
                          }
                        }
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
                    )}
                    <InputGroupAddon
                      align="block-end"
                      className="justify-between px-2.5 pb-2 pt-1"
                    >
                      <div className="flex items-center gap-0.5">
                        {/* Hidden file picker input */}
                        <input
                          ref={fileInputRef}
                          type="file"
                          className="hidden"
                          accept="image/*,audio/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
                          onChange={(e) => void handleFilePicked(e)}
                        />

                        {/* Attach File / Image */}
                        <InputGroupButton
                          size="icon-sm"
                          variant="ghost"
                          disabled={uploadingMedia || recordingVoice}
                          onClick={() => fileInputRef.current?.click()}
                          title="Attach File or Image"
                          className="size-7 text-muted-foreground hover:text-foreground"
                        >
                          {uploadingMedia ? (
                            <Loader2 className="size-4 animate-spin text-primary" />
                          ) : (
                            <Paperclip className="size-4" />
                          )}
                        </InputGroupButton>

                        {/* Voice Note Recorder */}
                        <InputGroupButton
                          size={recordingVoice ? "sm" : "icon-sm"}
                          variant={recordingVoice ? "destructive" : "ghost"}
                          disabled={uploadingMedia}
                          onClick={() => void handleToggleVoiceRecord()}
                          title={
                            recordingVoice
                              ? "Stop & Send Voice Note"
                              : "Record Voice Note"
                          }
                          className={
                            recordingVoice
                              ? "h-7 gap-1 rounded-full px-2 text-[11px] font-medium"
                              : "size-7 text-muted-foreground hover:text-foreground"
                          }
                        >
                          {recordingVoice ? (
                            <>
                              <Square className="size-3 fill-current" />
                              <span className="tabular-nums">
                                {Math.floor(recordSec / 60)}:
                                {String(recordSec % 60).padStart(2, "0")}
                              </span>
                            </>
                          ) : (
                            <Mic className="size-4" />
                          )}
                        </InputGroupButton>

                        {/* Quick Replies */}
                        <Popover
                          open={quickOpen}
                          onOpenChange={(open) => {
                            setQuickOpen(open);
                            if (!open) setQuickSearch("");
                          }}
                        >
                          <PopoverTrigger
                            render={
                              <InputGroupButton
                                size="icon-sm"
                                variant="ghost"
                                title="Quick Replies (/)"
                                className="size-7 text-muted-foreground hover:text-foreground"
                              />
                            }
                          >
                            <Zap className="size-4" />
                          </PopoverTrigger>
                          <PopoverContent
                            align="start"
                            side="top"
                            className="w-72 gap-1.5 rounded-xl p-1.5"
                          >
                            <Input
                              value={quickSearch}
                              onChange={(e) => setQuickSearch(e.target.value)}
                              placeholder="Search /shortcut or message…"
                              className="h-8 text-xs"
                            />
                            {(() => {
                              const q = quickSearch
                                .trim()
                                .replace(/^\//, "")
                                .toLowerCase();
                              const filtered = q
                                ? cannedReplies.filter((r: any) => {
                                    const sc = String(r.shortcut ?? "")
                                      .replace(/^\//, "")
                                      .toLowerCase();
                                    return (
                                      sc.includes(q) ||
                                      String(r.title ?? "")
                                        .toLowerCase()
                                        .includes(q) ||
                                      String(r.body ?? "")
                                        .toLowerCase()
                                        .includes(q)
                                    );
                                  })
                                : cannedReplies;
                              if (filtered.length === 0) {
                                return (
                                  <div className="p-3 text-center text-[11px] text-muted-foreground">
                                    {q
                                      ? "No matching quick replies."
                                      : "No quick replies yet."}
                                  </div>
                                );
                              }
                              return (
                                <div className="flex max-h-60 flex-col gap-0.5 overflow-y-auto">
                                  {filtered.map((r: any) => (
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
                                        setQuickSearch("");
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
                                  ))}
                                </div>
                              );
                            })()}
                            <div className="mt-0.5 border-t border-border/60 pt-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setQuickOpen(false);
                                  Drawer.open(
                                    "chat:canned_reply",
                                    { item: null },
                                    { onSuccess: () => void repliesState.reload() },
                                  );
                                }}
                                className="flex w-full items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-primary/10"
                              >
                                <Plus className="size-3.5" />
                                Add New
                              </button>
                            </div>
                          </PopoverContent>
                        </Popover>

                        {/* Product Card Picker — only shown when `products` app is installed */}
                        {hasProductsApp && (
                          <Popover
                            open={productPickerOpen}
                            onOpenChange={setProductPickerOpen}
                          >
                            <PopoverTrigger
                              render={
                                <InputGroupButton
                                  size="icon-sm"
                                  variant="ghost"
                                  title="Send Product Card"
                                  className="size-7 text-muted-foreground hover:text-foreground"
                                />
                              }
                            >
                              <ShoppingBag className="size-4" />
                            </PopoverTrigger>
                            <PopoverContent
                              align="start"
                              side="top"
                              className="w-80 gap-2 rounded-xl p-2"
                            >
                              <Input
                                value={productQuery}
                                onChange={(e) => setProductQuery(e.target.value)}
                                placeholder="Search products…"
                                className="h-8 text-xs"
                              />
                              <div className="flex max-h-60 flex-col gap-1 overflow-y-auto pt-1">
                                {chatCatalogProducts.length === 0 ? (
                                  <div className="py-4 text-center text-[11px] text-muted-foreground">
                                    No products found.
                                  </div>
                                ) : (
                                  chatCatalogProducts.map((p) => (
                                    <button
                                      key={p.id}
                                      type="button"
                                      disabled={sendingProductId === p.id}
                                      onClick={() => void handleSendProductCard(p)}
                                      className="flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors hover:bg-muted disabled:opacity-50"
                                    >
                                      {p.imageUrl ? (
                                        <img
                                          src={p.imageUrl}
                                          alt={p.name}
                                          className="size-9 shrink-0 rounded-md object-cover"
                                        />
                                      ) : (
                                        <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                                          <Package className="size-4" />
                                        </div>
                                      )}
                                      <div className="min-w-0 flex-1">
                                        <div className="truncate text-xs font-medium">
                                          {p.name}
                                        </div>
                                        <div className="text-[10.5px] text-muted-foreground">
                                          {p.currency} {p.price}
                                        </div>
                                      </div>
                                      {sendingProductId === p.id ? (
                                        <Loader2 className="size-3.5 animate-spin text-muted-foreground" />
                                      ) : (
                                        <Send className="size-3.5 text-primary" />
                                      )}
                                    </button>
                                  ))
                                )}
                              </div>
                            </PopoverContent>
                          </Popover>
                        )}

                        {/* Order Receipt Picker — only shown when `orders` app is installed */}
                        {hasOrdersApp && (
                          <Popover
                            open={orderPickerOpen}
                            onOpenChange={setOrderPickerOpen}
                          >
                            <PopoverTrigger
                              render={
                                <InputGroupButton
                                  size="icon-sm"
                                  variant="ghost"
                                  title="Send Order Receipt"
                                  className="size-7 text-muted-foreground hover:text-foreground"
                                />
                              }
                            >
                              <ReceiptText className="size-4" />
                            </PopoverTrigger>
                            <PopoverContent
                              align="start"
                              side="top"
                              className="w-80 gap-2 rounded-xl p-2"
                            >
                              <Input
                                value={orderQuery}
                                onChange={(e) => setOrderQuery(e.target.value)}
                                placeholder="Search order number, name, phone…"
                                className="h-8 text-xs"
                              />
                              <div className="flex max-h-60 flex-col gap-1 overflow-y-auto pt-1">
                                {chatCatalogOrders.length === 0 ? (
                                  <div className="py-4 text-center text-[11px] text-muted-foreground">
                                    No orders found.
                                  </div>
                                ) : (
                                  chatCatalogOrders.map((o) => (
                                    <button
                                      key={o.id}
                                      type="button"
                                      disabled={sendingOrderId === o.id}
                                      onClick={() => void handleSendOrderReceipt(o)}
                                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-muted disabled:opacity-50"
                                    >
                                      <div className="min-w-0">
                                        <div className="truncate font-mono text-xs font-semibold">
                                          {o.orderNumber}
                                        </div>
                                        <div className="truncate text-[10.5px] text-muted-foreground">
                                          {o.customerName} · {o.status}
                                        </div>
                                      </div>
                                      <div className="flex shrink-0 items-center gap-1.5">
                                        <span className="text-xs font-medium tabular-nums">
                                          {o.currency} {o.grandTotal}
                                        </span>
                                        {sendingOrderId === o.id ? (
                                          <Loader2 className="size-3.5 animate-spin text-muted-foreground" />
                                        ) : (
                                          <Send className="size-3.5 text-primary" />
                                        )}
                                      </div>
                                    </button>
                                  ))
                                )}
                              </div>
                            </PopoverContent>
                          </Popover>
                        )}

                        {/* Private Internal Note Toggle */}
                        <InputGroupButton
                          size="icon-sm"
                          variant={noteMode ? "default" : "ghost"}
                          onClick={() => setNoteMode((v) => !v)}
                          title={
                            noteMode
                              ? "Exit Private Note Mode"
                              : "Private Internal Note Mode"
                          }
                          className={`size-7 ${
                            noteMode
                              ? "bg-amber-500 text-white hover:bg-amber-600"
                              : "text-muted-foreground hover:text-amber-600"
                          }`}
                        >
                          <StickyNote className="size-4" />
                        </InputGroupButton>

                        {/* AI Draft Reply — generates answer directly into input */}
                        <InputGroupButton
                          size="icon-sm"
                          variant="ghost"
                          disabled={draftingAi}
                          onClick={() => void handleDraftAiReply()}
                          title="Draft AI Reply"
                          className="size-7 text-muted-foreground hover:text-primary"
                        >
                          {draftingAi ? (
                            <Loader2 className="size-4 animate-spin text-primary" />
                          ) : (
                            <Sparkles className="size-4" />
                          )}
                        </InputGroupButton>

                        {/* Emoji Picker */}
                        <Popover open={emojiOpen} onOpenChange={setEmojiOpen}>
                          <PopoverTrigger
                            render={
                              <InputGroupButton
                                size="icon-sm"
                                variant="ghost"
                                title="Insert Emoji"
                                className="size-7 text-muted-foreground hover:text-foreground"
                              />
                            }
                          >
                            <Smile className="size-4" />
                          </PopoverTrigger>
                          <PopoverContent
                            align="start"
                            side="top"
                            className="w-56 rounded-xl p-2"
                          >
                            <div className="grid grid-cols-6 gap-1">
                              {QUICK_EMOJIS.map((em, idx) => (
                                <button
                                  key={`${em}-${idx}`}
                                  type="button"
                                  onClick={() => {
                                    setComposer((prev) => `${prev}${em}`);
                                    setEmojiOpen(false);
                                  }}
                                  className="flex size-8 items-center justify-center rounded-md text-base transition-colors hover:bg-muted"
                                >
                                  {em}
                                </button>
                              ))}
                            </div>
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
                          disabled={
                            sending ||
                            recordingVoice ||
                            hasUploadingAttachment ||
                            (!composer.trim() && !hasReadyAttachment)
                          }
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

      {/* COLUMN 3: Clean Messenger-style Contact Info Sidebar (overlay drawer on small screens) */}
      {activeConv && showInfo && (
        <>
          <div
            className="fixed inset-0 z-30 bg-black/30 xl:hidden"
            onClick={() => setShowInfo(false)}
          />
          <div className="fixed inset-y-0 right-0 z-40 flex h-full min-h-0 w-[min(320px,92vw)] shrink-0 flex-col border-l border-border/50 bg-card shadow-2xl xl:relative xl:inset-auto xl:z-auto xl:w-[320px] xl:shadow-none">
          <ScrollArea className="min-h-0 flex-1">
            <div className="flex flex-col gap-4 px-4 pb-6 pt-6">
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
                  {(() => {
                    const activeCh = String(activeConv.channel ?? "");
                    const linkedList: Array<{ id: number; channel: string }> =
                      contactDetails?.linkedConversations ?? [];
                    const otherLinked = linkedList.filter(
                      (c) => c.channel !== activeCh && c.id !== Number(activeConv.id),
                    );

                    if (otherLinked.length === 0) {
                      return activeMeta && ActiveChannelIcon ? (
                        <span
                          className={`absolute bottom-0 right-0 flex size-6 items-center justify-center overflow-hidden rounded-full ring-[2.5px] ring-background ${activeMeta.avatarBadgeClass}`}
                          title={activeMeta.label}
                        >
                          <ActiveChannelIcon className="size-full" />
                        </span>
                      ) : null;
                    }

                    return (
                      <div className="absolute -bottom-0.5 right-0 flex translate-x-2 items-center -space-x-1.5">
                        {activeMeta && ActiveChannelIcon && (
                          <span
                            className={`relative z-20 flex size-6 items-center justify-center overflow-hidden rounded-full ring-[2.5px] ring-background ${activeMeta.avatarBadgeClass}`}
                            title={`${activeMeta.label} (Active)`}
                          >
                            <ActiveChannelIcon className="size-full" />
                          </span>
                        )}
                        {otherLinked.map((linked) => {
                          const lMeta =
                            CHANNEL_META[linked.channel as ConversationChannel] ??
                            CHANNEL_META.web;
                          const LIcon = lMeta.icon;
                          return (
                            <button
                              key={linked.id}
                              type="button"
                              onClick={() => {
                                const found = conversations.find(
                                  (c: any) => Number(c.id) === linked.id,
                                );
                                if (found) {
                                  void handleSelectConv(found);
                                } else {
                                  setSelectedId(linked.id);
                                }
                              }}
                              title={`Open ${lMeta.label} conversation`}
                              className={`relative z-10 flex size-6 cursor-pointer items-center justify-center overflow-hidden rounded-full ring-[2.5px] ring-background transition-transform hover:z-30 hover:scale-110 ${lMeta.avatarBadgeClass}`}
                            >
                              <LIcon className="size-full" />
                            </button>
                          );
                        })}
                      </div>
                    );
                  })()}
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
                    onClick={() => {
                      const ch = String(activeConv.channel ?? "").toLowerCase();
                      const initialSource =
                        ch === "messenger" || ch === "facebook"
                          ? "facebook"
                          : ch === "instagram"
                            ? "instagram"
                            : ch === "whatsapp" || ch === "sms" || ch === "phone"
                              ? "phone"
                              : "online";
                      const cust = contactDetails?.customer;
                      const cType =
                        cust?.customerType === "wholesale" ||
                        cust?.customerType === "vip"
                          ? cust.customerType
                          : "retail";
                      Drawer.open("orders:create", {
                        initialSource,
                        initialCustomerId:
                          cust?.id ?? activeConv.customerId ?? null,
                        initialCustomer: cust
                          ? {
                              id: cust.id,
                              name: cust.name,
                              phone: cust.phone ?? null,
                              address: cust.address ?? null,
                              city: cust.city ?? null,
                              customerType: cType,
                              dueBalance: Number(cust.dueBalance ?? 0),
                              creditLimit: 0,
                            }
                          : null,
                      });
                    }}
                    className="group flex flex-col items-center gap-1.5"
                  >
                    <span className="flex size-10 items-center justify-center rounded-full bg-muted/80 text-foreground transition-colors group-hover:bg-muted">
                      <ShoppingBag className="size-4" />
                    </span>
                    <span className="text-[11px] font-medium text-muted-foreground group-hover:text-foreground">
                      Order
                    </span>
                  </button>

                  {contactDetailsState.isLoading && !contactDetails ? (
                    <div className="flex flex-col items-center gap-1.5">
                      <Skeleton className="size-10 rounded-full" />
                      <Skeleton className="h-3 w-8 rounded-full" />
                    </div>
                  ) : contactDetails?.customer ? (
                    <button
                      type="button"
                      disabled={linkCustomerBusy}
                      onClick={() => void handleUnlinkCustomer()}
                      title="Unlink customer from this conversation"
                      className="group flex flex-col items-center gap-1.5 disabled:opacity-50"
                    >
                      <span className="flex size-10 items-center justify-center rounded-full bg-muted/80 text-foreground transition-colors group-hover:bg-destructive/15 group-hover:text-destructive">
                        <Unlink2 className="size-4" />
                      </span>
                      <span className="text-[11px] font-medium text-muted-foreground group-hover:text-destructive">
                        Unlink
                      </span>
                    </button>
                  ) : contactDetails?.hasCustomersApp ? (
                    <Popover
                      open={linkCustomerOpen}
                      onOpenChange={setLinkCustomerOpen}
                    >
                      <PopoverTrigger
                        render={
                          <button
                            type="button"
                            className="group flex flex-col items-center gap-1.5"
                          >
                            <span className="flex size-10 items-center justify-center rounded-full bg-muted/80 text-foreground transition-colors group-hover:bg-muted">
                              <Link2 className="size-4" />
                            </span>
                            <span className="text-[11px] font-medium text-muted-foreground group-hover:text-foreground">
                              Link
                            </span>
                          </button>
                        }
                      />
                      <PopoverContent
                        align="center"
                        className="w-[270px] overflow-hidden p-0"
                      >
                        <div className="border-b border-border/60 p-2">
                          <div className="relative">
                            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                            <input
                              type="text"
                              autoFocus
                              value={linkCustomerQuery}
                              onChange={(e) =>
                                setLinkCustomerQuery(e.target.value)
                              }
                              placeholder="Search name or phone..."
                              className="h-8 w-full rounded-md bg-muted/60 pl-8 pr-2.5 text-xs outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-ring"
                            />
                          </div>
                        </div>
                        <div className="max-h-56 overflow-y-auto p-1">
                          {linkCustomerLoading ? (
                            <div className="flex items-center justify-center py-6 text-muted-foreground">
                              <Loader2 className="size-4 animate-spin" />
                            </div>
                          ) : linkCustomerResults.length === 0 ? (
                            <div className="px-3 py-5 text-center text-xs text-muted-foreground">
                              No matching customers found.
                            </div>
                          ) : (
                            linkCustomerResults.map((c) => (
                              <button
                                key={c.id}
                                type="button"
                                disabled={linkCustomerBusy}
                                onClick={() => void handleLinkCustomer(c.id)}
                                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-muted/70 disabled:opacity-50"
                              >
                                <div className="min-w-0">
                                  <div className="truncate text-xs font-medium text-foreground">
                                    {c.name}
                                  </div>
                                  <div className="truncate text-[10.5px] text-muted-foreground">
                                    {c.phone || c.code || "No phone"}
                                  </div>
                                </div>
                                <span className="shrink-0 rounded-full bg-primary/10 px-1.5 py-0.5 text-[9.5px] font-medium capitalize text-primary">
                                  {c.customerType}
                                </span>
                              </button>
                            ))
                          )}
                        </div>
                        <div className="border-t border-border/60 p-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setLinkCustomerOpen(false);
                              handleCreateAndLinkCustomer();
                            }}
                            className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-primary/10 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-primary/15"
                          >
                            <UserPlus className="size-3.5" />
                            Create New Customer
                          </button>
                        </div>
                      </PopoverContent>
                    </Popover>
                  ) : null}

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

              {/* Customer Snapshot Skeleton while loading */}
              {contactDetailsState.isLoading && !contactDetails && (
                <div className="flex flex-col gap-3 border-t border-border/50 pt-4">
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-3.5 w-28 rounded-full" />
                    <Skeleton className="h-5 w-16 rounded-full" />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <Skeleton className="h-[72px] rounded-xl" />
                    <Skeleton className="h-[72px] rounded-xl" />
                    <Skeleton className="h-[72px] rounded-xl" />
                    <Skeleton className="h-[72px] rounded-xl" />
                  </div>
                  <Skeleton className="h-8 w-full rounded-lg" />
                </div>
              )}

              {/* Compact Customer Snapshot (single source of truth — zero duplicates) */}
              {(contactDetails?.behavior || contactDetails?.customer) && (
                <div className="flex flex-col gap-3 border-t border-border/50 pt-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Customer Snapshot
                    </span>
                    {contactDetails?.behavior && (
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          contactDetails.behavior.riskLevel === "trusted"
                            ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                            : contactDetails.behavior.riskLevel === "moderate"
                              ? "border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                              : contactDetails.behavior.riskLevel === "high_risk"
                                ? "border-destructive/25 bg-destructive/10 text-destructive"
                                : "border-border bg-muted/60 text-muted-foreground"
                        }`}
                      >
                        <span
                          className={`size-1.5 rounded-full ${
                            contactDetails.behavior.riskLevel === "trusted"
                              ? "bg-emerald-500"
                              : contactDetails.behavior.riskLevel === "moderate"
                                ? "bg-amber-500"
                                : contactDetails.behavior.riskLevel === "high_risk"
                                  ? "bg-destructive"
                                  : "bg-muted-foreground/60"
                          }`}
                        />
                        {contactDetails.behavior.riskLevel === "trusted"
                          ? "Good Buyer"
                          : contactDetails.behavior.riskLevel === "moderate"
                            ? "Moderate"
                            : contactDetails.behavior.riskLevel === "high_risk"
                              ? "High Risk"
                              : "New Buyer"}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="flex flex-col gap-2 rounded-xl border border-border/60 bg-gradient-to-br from-blue-500/[0.06] to-transparent p-3 transition-colors hover:border-blue-500/30">
                      <div className="flex items-center justify-between">
                        <span className="text-[10.5px] font-medium text-muted-foreground">
                          Orders
                        </span>
                        <span className="flex size-6 items-center justify-center rounded-lg bg-blue-500/12 text-blue-600 dark:text-blue-400">
                          <ShoppingBag className="size-3.5" />
                        </span>
                      </div>
                      <div className="text-[18px] font-bold leading-none tabular-nums tracking-tight">
                        {contactDetails?.behavior?.totalOrders ??
                          contactDetails?.customer?.ordersCount ??
                          0}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2 rounded-xl border border-border/60 bg-gradient-to-br from-emerald-500/[0.06] to-transparent p-3 transition-colors hover:border-emerald-500/30">
                      <div className="flex items-center justify-between">
                        <span className="text-[10.5px] font-medium text-muted-foreground">
                          Total Spent
                        </span>
                        <span className="flex size-6 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="size-3.5" />
                        </span>
                      </div>
                      <div className="text-[18px] font-bold leading-none tabular-nums tracking-tight">
                        ৳
                        {Math.round(
                          contactDetails?.customer?.totalSpent ??
                            (contactDetails?.orders ?? []).reduce(
                              (sum: number, o: ChatOrderSummary) =>
                                sum + Number(o.grandTotal ?? 0),
                              0,
                            ),
                        ).toLocaleString()}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2 rounded-xl border border-border/60 bg-gradient-to-br from-violet-500/[0.06] to-transparent p-3 transition-colors hover:border-violet-500/30">
                      <div className="flex items-center justify-between">
                        <span className="text-[10.5px] font-medium text-muted-foreground">
                          Delivered / Cancel
                        </span>
                        <span className="flex size-6 items-center justify-center rounded-lg bg-violet-500/12 text-violet-600 dark:text-violet-400">
                          <Package className="size-3.5" />
                        </span>
                      </div>
                      <div className="text-[16px] font-bold leading-none tabular-nums">
                        <span className="text-emerald-600 dark:text-emerald-400">
                          {contactDetails?.behavior?.deliveredCount ?? 0}
                        </span>
                        <span className="mx-1 text-xs font-normal text-muted-foreground">
                          /
                        </span>
                        <span className="text-amber-600 dark:text-amber-400">
                          {contactDetails?.behavior?.cancelledCount ?? 0}
                        </span>
                      </div>
                    </div>

                    <div
                      className={`flex flex-col gap-2 rounded-xl border border-border/60 bg-gradient-to-br p-3 transition-colors ${
                        contactDetails?.customer &&
                        contactDetails.customer.dueBalance > 0
                          ? "from-amber-500/[0.08] to-transparent hover:border-amber-500/30"
                          : "from-sky-500/[0.06] to-transparent hover:border-sky-500/30"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10.5px] font-medium text-muted-foreground">
                          {contactDetails?.customer &&
                          contactDetails.customer.dueBalance > 0
                            ? "Due Balance"
                            : "Success Rate"}
                        </span>
                        <span
                          className={`flex size-6 items-center justify-center rounded-lg ${
                            contactDetails?.customer &&
                            contactDetails.customer.dueBalance > 0
                              ? "bg-amber-500/12 text-amber-600 dark:text-amber-400"
                              : "bg-sky-500/12 text-sky-600 dark:text-sky-400"
                          }`}
                        >
                          <Sparkles className="size-3.5" />
                        </span>
                      </div>
                      <div
                        className={`text-[18px] font-bold leading-none tabular-nums tracking-tight ${
                          contactDetails?.customer &&
                          contactDetails.customer.dueBalance > 0
                            ? "text-amber-600 dark:text-amber-400"
                            : ""
                        }`}
                      >
                        {contactDetails?.customer &&
                        contactDetails.customer.dueBalance > 0
                          ? `৳${Math.round(contactDetails.customer.dueBalance).toLocaleString()}`
                          : contactDetails?.behavior?.successRate !== null &&
                              contactDetails?.behavior?.successRate !== undefined
                            ? `${contactDetails.behavior.successRate}%`
                            : "—"}
                      </div>
                    </div>
                  </div>

                  {contactDetails?.behavior &&
                    contactDetails.behavior.successRate !== null && (() => {
                      const b = contactDetails.behavior!;
                      const totalFinal =
                        b.deliveredCount + b.cancelledCount + b.returnedCount;
                      const dPct =
                        totalFinal > 0
                          ? (b.deliveredCount / totalFinal) * 100
                          : 0;
                      const cPct =
                        totalFinal > 0
                          ? (b.cancelledCount / totalFinal) * 100
                          : 0;
                      const rPct =
                        totalFinal > 0
                          ? (b.returnedCount / totalFinal) * 100
                          : 0;
                      return (
                        <div className="flex flex-col gap-1 px-0.5">
                          <div className="flex items-center justify-between text-[10.5px]">
                            <span className="text-muted-foreground">
                              Delivery reliability
                            </span>
                            <span className="font-semibold tabular-nums">
                              {b.successRate}%
                            </span>
                          </div>
                          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted">
                            {dPct > 0 && (
                              <div
                                className="h-full bg-emerald-500 transition-all"
                                style={{ width: `${dPct}%` }}
                                title={`Delivered: ${b.deliveredCount} (${Math.round(dPct)}%)`}
                              />
                            )}
                            {cPct > 0 && (
                              <div
                                className="h-full bg-amber-500 transition-all"
                                style={{ width: `${cPct}%` }}
                                title={`Cancelled: ${b.cancelledCount} (${Math.round(cPct)}%)`}
                              />
                            )}
                            {rPct > 0 && (
                              <div
                                className="h-full bg-rose-500 transition-all"
                                style={{ width: `${rPct}%` }}
                                title={`Returned: ${b.returnedCount} (${Math.round(rPct)}%)`}
                              />
                            )}
                          </div>
                        </div>
                      );
                    })()}

                  {contactDetails?.customer && (
                    <button
                      type="button"
                      onClick={() =>
                        Drawer.open("customers:overview", {
                          customerId: contactDetails.customer!.id,
                        })
                      }
                      className="w-full rounded-lg border border-border/70 bg-background py-1.5 text-[12px] font-medium text-foreground transition-colors hover:bg-muted/60"
                    >
                      Customer Overview
                    </button>
                  )}
                </div>
              )}

              {/* Professional 2-Column Assignee & Status Controls */}
              <div className="grid grid-cols-2 gap-2.5 border-t border-border/50 pt-4">
                <div className="flex min-w-0 flex-col gap-1.5">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Assignee
                  </span>
                  <Select
                    value={
                      activeConv.assignedUserId
                        ? String(activeConv.assignedUserId)
                        : "unassigned"
                    }
                    disabled={!canReply}
                    onValueChange={(v) =>
                      void handleAssignUser(String(v ?? "unassigned"))
                    }
                  >
                    <SelectTrigger className="h-9 w-full rounded-lg border border-border/70 bg-background px-2.5 text-xs font-medium shadow-none transition-colors hover:bg-muted/40">
                      <span className="flex min-w-0 items-center gap-1.5">
                        {(() => {
                          const assignedMember = orgMembers.find(
                            (m) =>
                              m.id === Number(activeConv.assignedUserId ?? 0),
                          );
                          if (assignedMember?.avatar) {
                            return (
                              <img
                                src={assignedMember.avatar}
                                alt={String(activeConv.assignedUserName ?? "")}
                                className="size-5 shrink-0 rounded-full object-cover"
                              />
                            );
                          }
                          return (
                            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[9.5px] font-bold text-primary">
                              {activeConv.assignedUserName
                                ? getInitials(String(activeConv.assignedUserName))
                                : "—"}
                            </span>
                          );
                        })()}
                        <span className="truncate">
                          {activeConv.assignedUserName || "Unassigned"}
                        </span>
                      </span>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unassigned">Unassigned</SelectItem>
                      {orgMembers.map((m) => (
                        <SelectItem key={m.id} value={String(m.id)}>
                          {m.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex min-w-0 flex-col gap-1.5">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Status
                  </span>
                  <Select
                    value={String(activeConv.status ?? "open")}
                    disabled={!canReply}
                    onValueChange={(v) =>
                      void handleStatusChange(
                        (v as ConversationStatus) || "open",
                      )
                    }
                  >
                    <SelectTrigger className="h-9 w-full rounded-lg border border-border/70 bg-background px-2.5 text-xs font-medium capitalize shadow-none transition-colors hover:bg-muted/40">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span
                          className={`size-2 shrink-0 rounded-full ${
                            activeConv.status === "resolved"
                              ? "bg-muted-foreground/60"
                              : activeConv.status === "pending"
                                ? "bg-amber-500"
                                : "bg-emerald-500"
                          }`}
                        />
                        <span className="truncate">{activeConv.status}</span>
                      </span>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="open">Open</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="resolved">Resolved</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Clean Internal Notes */}
              <div className="flex flex-col gap-1.5 border-t border-border/50 pt-4">
                <span className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Internal Notes
                </span>
                <Textarea
                  rows={3}
                  value={notesDraft}
                  disabled={!canReply}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  onBlur={() => void handleSaveNotes()}
                  placeholder="Write a private note about this customer…"
                  className="resize-none rounded-lg border border-border/70 bg-background text-xs shadow-none focus-visible:border-primary/60"
                />
              </div>
            </div>
          </ScrollArea>
          </div>
        </>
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
                Drawer.open("chat:quick_replies_list", {
                  onChanged: () => void repliesState.reload(),
                });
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
