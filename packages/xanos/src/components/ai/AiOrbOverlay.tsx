import { useEffect, useRef, useState } from "react";
import {
  BotMessageSquare,
  Check,
  Copy,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import { navigate } from "xanix";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Drawer } from "@/components/layout/DrawerHost";
import {
  XanosAI,
  type XanosAIRealtimeController,
  type XanosAIRealtimeStatus,
} from "@/lib/xanos-ai";
import { collectAppAiCatalog, findAiTool } from "@/workspace-ai/toolRegistry";
import type {
  AiPendingConfirmation,
  AiToolContext,
  AiUiCard,
  AiUiCardItem,
} from "@/workspace-ai/types";

const QUICK_PROMPTS = [
  "আজকের সেল ও অর্ডার দেখাও",
  "আউট অব স্টক প্রোডাক্ট কয়টা?",
  "এই মাসের আয়-ব্যয় ও লাভ",
  "ব্যবসা বাড়াতে কী করবো?",
] as const;

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function renderInline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={i}
          className="rounded bg-background/70 px-1 py-0.5 font-mono text-[11px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

function RichMessage({ content }: { content: string }) {
  const lines = content.split("\n");
  return (
    <div className="flex flex-col gap-1">
      {lines.map((raw, i) => {
        const line = raw.trim();
        if (!line) return <div key={i} className="h-1" />;
        const bullet = line.match(/^[-*•]\s+(.*)$/);
        if (bullet) {
          return (
            <div key={i} className="flex items-start gap-2 pl-0.5">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary/70" />
              <span className="min-w-0 flex-1">
                {renderInline(bullet[1] ?? "")}
              </span>
            </div>
          );
        }
        const numbered = line.match(/^(\d+)\.\s+(.*)$/);
        if (numbered) {
          return (
            <div key={i} className="flex items-start gap-1.5 pl-0.5">
              <span className="shrink-0 font-semibold text-primary">
                {numbered[1]}.
              </span>
              <span className="min-w-0 flex-1">
                {renderInline(numbered[2] ?? "")}
              </span>
            </div>
          );
        }
        return <p key={i}>{renderInline(line)}</p>;
      })}
    </div>
  );
}

function TemplateCard({
  card,
  onPick,
  onClose,
}: {
  card: AiUiCard;
  onPick: (item: AiUiCardItem) => void;
  onClose?: () => void;
}) {
  return (
    <div className="w-full overflow-hidden rounded-2xl bg-card shadow-sm ring-1 ring-border/60">
      <div className="flex items-start justify-between gap-2 px-3.5 pt-3 pb-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold leading-tight">
            {card.title}
          </div>
          {card.subtitle && (
            <div className="mt-0.5 truncate text-xs text-muted-foreground">
              {card.subtitle}
            </div>
          )}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Close card"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      {card.type === "stat" && card.stats && card.stats.length > 0 && (
        <div className="grid grid-cols-2 gap-2 px-3.5 pb-3.5">
          {card.stats.map((st, idx) => (
            <div
              key={idx}
              className="rounded-xl bg-muted/55 px-3 py-2.5"
            >
              <div className="truncate text-[11px] font-medium text-muted-foreground">
                {st.label}
              </div>
              <div className="mt-0.5 text-base font-bold tracking-tight">
                {st.value}
              </div>
              {st.hint && (
                <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                  {st.hint}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {(card.type === "list" || card.type === "picker") &&
        card.items &&
        card.items.length > 0 && (
          <div className="flex flex-col gap-1.5 px-2.5 pb-3">
            {card.items.map((item) =>
              card.type === "picker" ? (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onPick(item)}
                  className="flex w-full items-center justify-between gap-2.5 rounded-xl bg-muted/45 px-3 py-2.5 text-left transition-colors hover:bg-primary/10"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">
                      {item.title}
                    </div>
                    {item.subtitle && (
                      <div className="truncate text-xs text-muted-foreground">
                        {item.subtitle}
                      </div>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-0.5">
                    {item.meta && (
                      <span className="text-sm font-semibold">{item.meta}</span>
                    )}
                    {item.badge && (
                      <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-medium text-primary">
                        {item.badge}
                      </span>
                    )}
                  </div>
                </button>
              ) : (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2.5 rounded-xl bg-muted/35 px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">
                      {item.title}
                    </div>
                    {item.subtitle && (
                      <div className="truncate text-xs text-muted-foreground">
                        {item.subtitle}
                      </div>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-0.5">
                    {item.meta && (
                      <span className="text-sm font-semibold">{item.meta}</span>
                    )}
                    {item.badge && (
                      <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-medium text-primary">
                        {item.badge}
                      </span>
                    )}
                  </div>
                </div>
              ),
            )}
          </div>
        )}
    </div>
  );
}

function humanizeKey(key: string): string {
  return key
    .replace(/_/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^./, (c) => c.toUpperCase());
}

const CURRENCY_KEYS =
  /^(grandTotal|subtotal|dueAmount|paidAmount|shippingFee|discountAmount|unitPrice|lineTotal|amount|price|total)$/i;
const STATUS_KEYS = /^(status|paymentStatus)$/i;

function formatConfirmValue(key: string, value: unknown): React.ReactNode {
  if (value === null || value === undefined || value === "") {
    return <span className="text-muted-foreground">—</span>;
  }
  const str = typeof value === "object" ? JSON.stringify(value) : String(value);
  if (STATUS_KEYS.test(key)) {
    const tone =
      /paid|confirmed|delivered|active|done/i.test(str)
        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
        : /cancelled|failed|inactive|returned/i.test(str)
          ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
          : "bg-amber-500/15 text-amber-600 dark:text-amber-400";
    return (
      <span className={cn("inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium capitalize", tone)}>
        {str.replace(/_/g, " ")}
      </span>
    );
  }
  if (CURRENCY_KEYS.test(key) && Number.isFinite(Number(value))) {
    return `৳${Number(value).toFixed(2)}`;
  }
  return str;
}

function parseJsonSafe<T>(raw: unknown): T | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "object") return raw as T;
  if (typeof raw !== "string") return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function ConfirmCard({
  pending,
  onConfirm,
  onCancel,
  className,
}: {
  pending: AiPendingConfirmation;
  onConfirm: () => void;
  onCancel: () => void;
  className?: string;
}) {
  const preview = pending.preview;
  if (preview) {
    const isDestructive = Boolean(preview.destructive);
    return (
      <div
        className={cn(
          "overflow-hidden rounded-2xl bg-card text-card-foreground shadow-lg ring-1",
          isDestructive ? "ring-destructive/50" : "ring-border/70",
          className,
        )}
      >
        <div
          className={cn(
            "flex items-start gap-3 px-4 pt-4 pb-3",
            isDestructive && "bg-destructive/5",
          )}
        >
          <span
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-xl",
              isDestructive
                ? "bg-destructive/15 text-destructive"
                : "bg-amber-500/12 text-amber-500",
            )}
          >
            <ShieldAlert className="size-4.5" />
          </span>
          <div className="min-w-0 flex-1">
            {preview.recordLabel && (
              <span
                className={cn(
                  "inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide",
                  isDestructive
                    ? "bg-destructive/12 text-destructive"
                    : "bg-primary/10 text-primary",
                )}
              >
                {preview.recordLabel}
              </span>
            )}
            <div className="mt-1 text-sm font-semibold leading-tight">
              {preview.title}
            </div>
            {preview.amountImpact && (
              <div className="mt-0.5 text-xs font-medium text-muted-foreground">
                {preview.amountImpact}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2 px-4 pb-3 pt-2">
          {Array.isArray(preview.warnings) && preview.warnings.length > 0 && (
            <div className="rounded-xl bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
              {preview.warnings.map((w, wi) => (
                <div key={wi}>{w}</div>
              ))}
            </div>
          )}

          {Array.isArray(preview.fields) && preview.fields.length > 0 && (
            <div className="rounded-xl bg-muted/45 px-3 py-2.5">
              <div className="flex flex-col gap-1.5">
                {preview.fields.map((f, fi) => (
                  <div
                    key={fi}
                    className="flex items-start justify-between gap-3 text-xs"
                  >
                    <span className="shrink-0 text-muted-foreground">
                      {f.label}
                    </span>
                    <span className="min-w-0 break-words text-right font-medium">
                      {f.before !== undefined ? (
                        <span className="inline-flex flex-wrap items-center justify-end gap-1">
                          <span className="text-muted-foreground line-through">
                            {f.before}
                          </span>
                          <span className="text-muted-foreground">→</span>
                          <span
                            className={cn(
                              "font-semibold",
                              isDestructive && "text-destructive",
                            )}
                          >
                            {f.after}
                          </span>
                        </span>
                      ) : (
                        f.after
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {Array.isArray(preview.items) && preview.items.length > 0 && (
            <div className="rounded-xl bg-muted/45 px-3 py-2.5">
              <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Items
              </div>
              <div className="flex flex-col gap-1.5">
                {preview.items.map((it, ii) => (
                  <div
                    key={ii}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="min-w-0 truncate font-medium">
                      {it.name}
                      {it.qty !== undefined && (
                        <span className="ml-1 text-muted-foreground">
                          × {it.qty}
                        </span>
                      )}
                    </span>
                    {it.total !== undefined && (
                      <span className="shrink-0 font-semibold">
                        ৳{Number(it.total).toFixed(2)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 px-4 pb-4 pt-1">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="h-9 rounded-xl text-xs font-medium"
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            variant={isDestructive ? "destructive" : "default"}
            className="h-9 gap-1.5 rounded-xl text-xs font-semibold"
            onClick={onConfirm}
          >
            <Check className="size-3.5" />
            {preview.confirmLabel || "Confirm"}
          </Button>
        </div>
      </div>
    );
  }

  const args = pending.args ?? {};
  const actionType =
    typeof args.action === "string"
      ? args.action.toLowerCase()
      : pending.toolName === "send_email"
        ? "email"
        : "";
  const modelName =
    typeof args.model === "string" ? args.model.replace(/_/g, " ") : "";

  const displayTitle =
    pending.toolName === "mutate" && modelName
      ? `${actionType === "update" ? "Update" : "Create"} ${modelName}`
      : pending.title.replace(/^Confirm:\s*/i, "");

  const badgeLabel =
    actionType === "update"
      ? "Update"
      : actionType === "create"
        ? "Create"
        : actionType === "email"
          ? "Email"
          : "Confirm";

  const whereObj = parseJsonSafe<Record<string, any>>(args.where);
  const dataObj = parseJsonSafe<Record<string, any>>(args.data);
  const childBatches = parseJsonSafe<
    Array<{ model?: string; rows?: Array<Record<string, any>> }>
  >(args.children);
  const plainEntries = Object.entries(args).filter(
    ([k]) =>
      ![
        "where",
        "data",
        "children",
        "model",
        "action",
        "organization",
        "branch",
        "createdBy",
      ].includes(k),
  );

  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl bg-card text-card-foreground shadow-lg ring-1 ring-border/70",
        className,
      )}
    >
      {/* Header */}
      <div className="flex items-start gap-3 px-4 pt-4 pb-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/12 text-amber-500">
          <ShieldAlert className="size-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
              {badgeLabel}
            </span>
          </div>
          <div className="mt-1 truncate text-sm font-semibold leading-tight">
            {displayTitle}
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Please review the details before confirming.
          </p>
        </div>
      </div>

      {/* Details */}
      <div className="flex flex-col gap-2.5 px-4 pb-3">
        {whereObj && Object.keys(whereObj).length > 0 && (
          <div className="rounded-xl bg-muted/45 px-3 py-2.5">
            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Target
            </div>
            <div className="flex flex-col gap-1.5">
              {Object.entries(whereObj).map(([fk, fv]) => (
                <div
                  key={fk}
                  className="flex items-center justify-between gap-3 text-xs"
                >
                  <span className="text-muted-foreground">{humanizeKey(fk)}</span>
                  <span className="min-w-0 break-words text-right font-medium">
                    {formatConfirmValue(fk, fv)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {dataObj && Object.keys(dataObj).length > 0 && (
          <div className="rounded-xl bg-muted/45 px-3 py-2.5">
            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {actionType === "update" ? "Changes" : "Details"}
            </div>
            <div className="flex flex-col gap-1.5">
              {Object.entries(dataObj).map(([fk, fv]) => (
                <div
                  key={fk}
                  className="flex items-center justify-between gap-3 text-xs"
                >
                  <span className="text-muted-foreground">{humanizeKey(fk)}</span>
                  <span className="min-w-0 break-words text-right font-medium">
                    {formatConfirmValue(fk, fv)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {Array.isArray(childBatches) && childBatches.length > 0 && (
          <div className="flex flex-col gap-1.5">
            {childBatches.map((b, bi) => (
              <div key={bi} className="rounded-xl bg-muted/45 px-3 py-2.5">
                <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {humanizeKey(String(b.model ?? "Items"))}
                </div>
                <div className="flex flex-col gap-1.5">
                  {(b.rows ?? []).map((it, ri) => {
                    const label = String(
                      it.productName ??
                        it.product_name ??
                        it.name ??
                        it.title ??
                        it.sku ??
                        `Item ${ri + 1}`,
                    );
                    const qty = it.quantity ?? it.qty;
                    const price = it.salePrice ?? it.unitPrice ?? it.costPrice;
                    const total = it.lineTotal ?? it.total;
                    const nestedStock = Array.isArray(it.children)
                      ? it.children.find(
                          (nc: any) =>
                            String(nc?.model ?? "").toLowerCase() ===
                            "inventory_stocks",
                        )?.rows?.[0]?.quantity
                      : undefined;
                    return (
                      <div
                        key={ri}
                        className="flex flex-col gap-0.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="min-w-0 truncate font-medium">
                            {label}
                            {qty !== undefined && (
                              <span className="ml-1 text-muted-foreground">
                                × {String(qty)}
                              </span>
                            )}
                          </span>
                          {total !== undefined ? (
                            <span className="shrink-0 font-semibold">
                              ৳{Number(total).toFixed(2)}
                            </span>
                          ) : price !== undefined ? (
                            <span className="shrink-0 font-semibold">
                              ৳{Number(price).toFixed(2)}
                            </span>
                          ) : null}
                        </div>
                        {nestedStock !== undefined && (
                          <div className="text-[11px] text-muted-foreground">
                            Stock: {String(nestedStock)} pcs
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {plainEntries.length > 0 && (
          <div className="rounded-xl bg-muted/45 px-3 py-2.5">
            <div className="flex flex-col gap-1.5">
              {plainEntries.map(([fk, fv]) => (
                <div
                  key={fk}
                  className="flex items-start justify-between gap-3 text-xs"
                >
                  <span className="shrink-0 text-muted-foreground">
                    {humanizeKey(fk)}
                  </span>
                  <span className="min-w-0 break-words text-right font-medium">
                    {formatConfirmValue(fk, fv)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-2 gap-2 px-4 pb-4 pt-1">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="h-9 rounded-xl text-xs font-medium"
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button
          type="button"
          size="sm"
          className="h-9 gap-1.5 rounded-xl text-xs font-semibold"
          onClick={onConfirm}
        >
          <Check className="size-3.5" />
          Confirm
        </Button>
      </div>
    </div>
  );
}

// Lightweight client handle pointing at the server-registered `id: "workspace"` instance.
// Guarded with `!IS_SSR` so SSR rendering never overwrites the real server instance.
const workspaceAIClient = !IS_SSR
  ? new XanosAI({
      id: "workspace",
      getConfig: () => {
        throw new Error(
          "workspaceAI getConfig runs on the server via /api/xanos-ai.",
        );
      },
    })
  : null;

export function AiOrbOverlay({
  open,
  mode = "chat",
  assistantName,
  voiceName = "Aoede",
  language = "auto",
  tone = "professional",
  onSwitchMode,
  onClose,
  orgId,
  orgOid,
  orgName,
  branchId,
  branchBid,
  branchName,
  currency,
}: {
  open: boolean;
  mode?: "call" | "chat";
  assistantName?: string;
  voiceName?: string;
  language?: "auto" | "bn" | "en";
  tone?: "professional" | "friendly" | "concise";
  onSwitchMode?: (mode: "chat" | "call") => void;
  onClose: () => void;
  orgId: number;
  orgOid: string;
  orgName: string;
  branchId: number | null;
  branchBid: string | null;
  branchName: string | null;
  currency?: string;
}) {
  const [status, setStatus] = useState<XanosAIRealtimeStatus>("connecting");
  const [muted, setMuted] = useState(false);
  const [level, setLevel] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pending, setPending] = useState<AiPendingConfirmation | null>(null);
  const [uiCard, setUiCard] = useState<AiUiCard | null>(null);
  const [chatInput, setChatInput] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [callSeconds, setCallSeconds] = useState(0);
  const [hasMoreHistory, setHasMoreHistory] = useState(false);
  const [historyCursor, setHistoryCursor] = useState<number | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [chatMessages, setChatMessages] = useState<
    Array<{ id?: number; role: "user" | "assistant"; content: string; card?: AiUiCard }>
  >([]);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
  const skipAutoScrollRef = useRef(false);

  const callRef = useRef<XanosAIRealtimeController | null>(null);
  const pendingCallIdRef = useRef<string | null>(null);
  const mountedRef = useRef(false);
  const streamingMsgActiveRef = useRef(false);
  const streamDoneRef = useRef(false);
  const textQueueRef = useRef("");
  const lastFailedChatRef = useRef<string | null>(null);
  const rafRef = useRef<number | null>(null);
  const pendingChatTextRef = useRef<string | null>(null);
  const onCloseRef = useRef(onClose);
  const [reconnectTick, setReconnectTick] = useState(0);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open || mode !== "call" || (status !== "listening" && status !== "speaking")) {
      if (!open || mode !== "call") setCallSeconds(0);
      return;
    }
    const id = setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [open, mode, status]);

  const loadOlderMessages = async () => {
    if (IS_SSR || !orgId || !hasMoreHistory || !historyCursor || loadingOlder) {
      return;
    }
    setLoadingOlder(true);
    const viewport = scrollAreaRef.current?.querySelector(
      "[data-slot='scroll-area-viewport']",
    ) as HTMLElement | null;
    const prevHeight = viewport?.scrollHeight ?? 0;
    const prevTop = viewport?.scrollTop ?? 0;

    try {
      const res = await fetch(
        `/api/ai/messages?orgId=${encodeURIComponent(String(orgId))}&room=${encodeURIComponent(`chat:${orgId}`)}&limit=15&beforeId=${encodeURIComponent(String(historyCursor))}`,
      );
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        messages?: Array<{
          id?: number;
          role: "user" | "assistant";
          content: string;
          card?: AiUiCard;
        }>;
        hasMore?: boolean;
        nextCursor?: number | null;
      };
      if (data.ok && Array.isArray(data.messages) && data.messages.length > 0) {
        skipAutoScrollRef.current = true;
        setChatMessages((prev) => [...data.messages!, ...prev]);
        setHasMoreHistory(Boolean(data.hasMore));
        setHistoryCursor(data.nextCursor ?? null);
        requestAnimationFrame(() => {
          if (viewport) {
            viewport.scrollTop = viewport.scrollHeight - prevHeight + prevTop;
          }
        });
      } else {
        setHasMoreHistory(false);
        setHistoryCursor(null);
      }
    } catch {
      // ignore
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleCopyMessage = (idx: number, content: string) => {
    void navigator.clipboard?.writeText(content).then(() => {
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx((c) => (c === idx ? null : c)), 1500);
    });
  };

  const toolCtxRef = useRef<AiToolContext>({
    orgId,
    orgOid,
    orgName,
    branchId,
    branchBid,
    branchName,
    role: "workspace",
    currency,
  });

  useEffect(() => {
    toolCtxRef.current = {
      orgId,
      orgOid,
      orgName,
      branchId,
      branchBid,
      branchName,
      role: "workspace",
      currency,
    };
  }, [orgId, orgOid, orgName, branchId, branchBid, branchName, currency]);

  useEffect(() => {
    callRef.current?.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    if (skipAutoScrollRef.current) {
      skipAutoScrollRef.current = false;
      return;
    }
    chatEndRef.current?.scrollIntoView({ behavior: "auto" });
  }, [chatMessages, chatBusy, pending]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  const drainTextQueue = () => {
    if (rafRef.current !== null) return;
    const step = () => {
      const queued = textQueueRef.current;
      if (!queued) {
        rafRef.current = null;
        if (streamDoneRef.current) {
          streamingMsgActiveRef.current = false;
          streamDoneRef.current = false;
        }
        return;
      }
      // Smooth adaptive pacing: faster when backlog grows, gentle when short
      const take = queued.length > 40 ? 4 : queued.length > 15 ? 2 : 1;
      const slice = queued.slice(0, take);
      textQueueRef.current = queued.slice(take);

      setChatMessages((prev) => {
        if (!streamingMsgActiveRef.current || prev.length === 0) {
          streamingMsgActiveRef.current = true;
          return [...prev, { role: "assistant", content: slice }];
        }
        const next = [...prev];
        const last = next[next.length - 1];
        if (last && last.role === "assistant") {
          next[next.length - 1] = {
            ...last,
            content: last.content + slice,
          };
        } else {
          next.push({ role: "assistant", content: slice });
        }
        return next;
      });

      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    if (!open || mode !== "chat" || !orgId || IS_SSR) return;
    let cancelled = false;
    const loadHistory = async () => {
      try {
        const res = await fetch(
          `/api/ai/messages?orgId=${encodeURIComponent(String(orgId))}&room=${encodeURIComponent(`chat:${orgId}`)}&limit=15`,
        );
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          messages?: Array<{
            id?: number;
            role: "user" | "assistant";
            content: string;
            card?: AiUiCard;
          }>;
          hasMore?: boolean;
          nextCursor?: number | null;
        };
        if (!cancelled && data.ok && Array.isArray(data.messages)) {
          setChatMessages(data.messages);
          setHasMoreHistory(Boolean(data.hasMore));
          setHistoryCursor(data.nextCursor ?? null);
        }
      } catch {
        // ignore load failure
      }
    };
    void loadHistory();
    return () => {
      cancelled = true;
    };
  }, [open, mode, orgId]);

  const persistChatMessage = (
    role: "user" | "assistant",
    content: string,
    card?: AiUiCard | null,
  ) => {
    if (IS_SSR || !orgId || (!content.trim() && !card)) return;
    void fetch("/api/ai/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orgId,
        room: `chat:${orgId}`,
        role,
        content: content.trim(),
        ...(card ? { card } : {}),
      }),
    }).catch(() => {});
  };

  useEffect(() => {
    if (!open || mode !== "call") {
      mountedRef.current = false;
      streamingMsgActiveRef.current = false;
      callRef.current?.end();
      callRef.current = null;
      setPending(null);
      setUiCard(null);
      setErrorMsg(null);
      setChatBusy(false);
      setLevel(0);
      setStatus("connecting");
      return;
    }

    mountedRef.current = true;
    let cancelled = false;
    const isTextMode = false;

    const startRealtime = async () => {
      setStatus("connecting");
      setErrorMsg(null);
      setPending(null);
      setUiCard(null);

      try {
        if (!workspaceAIClient) return;
        const controller = await workspaceAIClient.realtime({
          mode: isTextMode ? "text" : "audio",
          voiceName,
          info: {
            room: `${isTextMode ? "chat" : "voice"}:${orgId}`,
            orgId,
            orgOid,
            orgName,
            branchId,
            branchBid,
            branchName,
            currency,
            assistantName,
            voiceName,
            language,
            tone,
            mode: isTextMode ? "text" : "audio",
          },
          onStatus: (next) => {
            if (!cancelled) setStatus(next);
          },
          onLevel: (lv) => {
            if (!cancelled) setLevel(lv);
          },
          onTextChunk: (chunk) => {
            if (cancelled || !isTextMode) return;
            setChatBusy(false);
            textQueueRef.current += chunk;
            drainTextQueue();
          },
          onTurnComplete: () => {
            if (!cancelled && isTextMode) {
              setChatBusy(false);
              // Wait until the smooth queue finishes draining before starting a new bubble
              const waitDrain = () => {
                if (textQueueRef.current.length > 0) {
                  requestAnimationFrame(waitDrain);
                } else {
                  streamingMsgActiveRef.current = false;
                }
              };
              requestAnimationFrame(waitDrain);
            }
          },
          onError: (err) => {
            if (!cancelled) {
              setErrorMsg(err.message);
              setChatBusy(false);
            }
          },
          onClose: () => {
            if (!cancelled) {
              callRef.current = null;
              streamingMsgActiveRef.current = false;
              setChatBusy(false);
            }
          },
          onToolCall: ({ id: callId, name: toolName, rawName, args }) => {
            const tool = findAiTool(
              toolName,
              "workspace",
              toolCtxRef.current.permissions,
            );
            if (!tool) {
              callRef.current?.sendToolResponse(callId, rawName, {
                ok: false,
                error: `Tool "${toolName}" not found.`,
              });
              return;
            }

            // Check confirmation both on the tool and on nested `action` targets
            let needsConfirm = Boolean(tool.requiresConfirmation);
            let confirmTitle =
              tool.confirmationTitle || `Confirm: ${tool.name}`;
            let confirmDesc = tool.description;
            if (!needsConfirm && toolName === "action") {
              const targetName = String(args.name ?? "").trim();
              const { actions } = collectAppAiCatalog(
                toolCtxRef.current.permissions,
              );
              const targetItem = actions.get(targetName)?.item;
              if (targetItem?.requiresConfirmation) {
                needsConfirm = true;
                confirmTitle = `Confirm: ${targetName.replace(/_/g, " ")}`;
                confirmDesc = targetItem.description;
              }
            }

            if (needsConfirm) {
              pendingCallIdRef.current = callId;
              setPending({
                toolName: tool.name,
                title: confirmTitle,
                description: confirmDesc,
                args,
              });
              return;
            }

            void Promise.resolve(tool.execute(args, toolCtxRef.current)).then(
              (res) => {
                if (res.action?.type === "navigate" && res.action.href) {
                  navigate(res.action.href);
                } else if (
                  res.action?.type === "open_drawer" &&
                  res.action.drawerId
                ) {
                  Drawer.open(res.action.drawerId, res.action.props);
                } else if (
                  res.action?.type === "show_card" &&
                  res.action.card
                ) {
                  setUiCard(res.action.card);
                } else if (res.action?.type === "end_call") {
                  callRef.current?.sendToolResponse(callId, rawName, {
                    ok: res.ok,
                    message: res.message,
                    data: res.data ?? null,
                  });
                  // Wait until the AI finishes speaking its full answer before closing
                  callRef.current?.endAfterSpeaking();
                  return;
                }
                callRef.current?.sendToolResponse(callId, rawName, {
                  ok: res.ok,
                  message: res.message,
                  data: res.data ?? null,
                });
              },
            );
          },
        });

        if (cancelled) {
          controller.end();
          return;
        }
        callRef.current = controller;

        // Flush queued chat message if user typed while connecting/reconnecting
        if (isTextMode && pendingChatTextRef.current) {
          const queued = pendingChatTextRef.current;
          pendingChatTextRef.current = null;
          streamingMsgActiveRef.current = false;
          setChatBusy(true);
          controller.sendText(queued);
        }

        // Instant short greeting right after connecting (voice call only)
        if (!isTextMode) {
          controller.sendText(
            "Call connected. Say ONLY: আসসালামু আলাইকুম স্যার, কেমন আছেন? Nothing else. Do not repeat স্যার later.",
          );
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : "Could not start realtime AI session.",
          );
          setStatus("error");
        }
      }
    };

    void startRealtime();

    return () => {
      cancelled = true;
      callRef.current?.end();
      callRef.current = null;
    };
  }, [
    open,
    mode,
    assistantName,
    voiceName,
    orgId,
    orgOid,
    orgName,
    branchId,
    branchBid,
    branchName,
    currency,
    reconnectTick,
  ]);

  const applyStreamActions = (actions?: Array<Record<string, any>>) => {
    for (const action of actions ?? []) {
      if (action?.type === "navigate" && action.href) {
        navigate(String(action.href));
      } else if (action?.type === "open_drawer" && action.drawerId) {
        Drawer.open(String(action.drawerId), action.props);
      } else if (action?.type === "show_card" && action.card) {
        const card = action.card as AiUiCard;
        if (mode === "chat") {
          setChatMessages((prev) => {
            const next = [...prev];
            const last = next[next.length - 1];
            if (last && last.role === "assistant") {
              next[next.length - 1] = { ...last, card };
              return next;
            }
            next.push({ role: "assistant", content: "", card });
            return next;
          });
        } else {
          setUiCard(card);
        }
      } else if (action?.type === "end_call") {
        onCloseRef.current();
      }
    }
  };

  const handleSendChat = async (overrideText?: string) => {
    const text = (overrideText ?? chatInput).trim();
    if (!text || chatBusy || !workspaceAIClient) return;
    if (!overrideText) setChatInput("");
    setPending(null);
    setChatMessages((prev) => [...prev, { role: "user", content: text }]);
    persistChatMessage("user", text);
    lastFailedChatRef.current = null;
    setErrorMsg(null);
    textQueueRef.current = "";
    streamingMsgActiveRef.current = false;
    streamDoneRef.current = false;
    setChatBusy(true);

    try {
      const res = await workspaceAIClient.stream({
        room: `chat:${orgId}`,
        orgId,
        orgOid,
        orgName,
        branchId,
        branchBid,
        branchName,
        currency,
        assistantName,
        voiceName,
        language,
        tone,
        message: text,
        onChunk: (chunk) => {
          setChatBusy(false);
          textQueueRef.current += chunk;
          drainTextQueue();
        },
      });

      if (!res.ok) {
        lastFailedChatRef.current = text;
        setErrorMsg(res.error || "Could not send message.");
      } else {
        const cardAction = (res.actions ?? []).find(
          (a) => a?.type === "show_card" && a.card,
        );
        const card = cardAction ? (cardAction.card as AiUiCard) : null;
        if (res.reply?.trim() || card) {
          persistChatMessage("assistant", res.reply || "", card);
        }
        applyStreamActions(res.actions);
        if (res.pendingConfirmation) {
          setPending(res.pendingConfirmation);
        }
      }
    } catch (err) {
      lastFailedChatRef.current = text;
      setErrorMsg(
        err instanceof Error ? err.message : "Could not send message.",
      );
    } finally {
      setChatBusy(false);
      if (textQueueRef.current.length === 0 && rafRef.current === null) {
        streamingMsgActiveRef.current = false;
        streamDoneRef.current = false;
      } else {
        streamDoneRef.current = true;
      }
    }
  };

  const handleConfirm = async () => {
    if (!pending) return;
    if (mode === "chat") {
      if (!workspaceAIClient) return;
      const confirmed = { name: pending.toolName, args: pending.args };
      setPending(null);
      setChatBusy(true);
      try {
        const res = await workspaceAIClient.chat({
          room: `chat:${orgId}`,
          orgId,
          orgOid,
          orgName,
          branchId,
          branchBid,
          branchName,
          currency,
          assistantName,
          voiceName,
          message: "Confirmed.",
          confirmedTool: confirmed,
        });
        if (res.ok && typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent("xanifly:data-changed", {
              detail: { toolName: confirmed.name, args: confirmed.args },
            }),
          );
        }
        applyStreamActions(res.actions);
        const replyText =
          res.reply?.trim() ||
          res.error?.trim() ||
          (res.ok ? "Done." : "Could not complete this action.");
        persistChatMessage("assistant", replyText);
        setChatMessages((prev) => [
          ...prev,
          { role: "assistant", content: replyText },
        ]);
      } catch (err) {
        const msg =
          err instanceof Error && err.message.trim()
            ? err.message
            : "Something went wrong. Please try again.";
        setChatMessages((prev) => [
          ...prev,
          { role: "assistant", content: msg },
        ]);
        setErrorMsg(msg);
      } finally {
        setChatBusy(false);
      }
      return;
    }

    const tool = findAiTool(pending.toolName, "workspace");
    const callId = pendingCallIdRef.current;
    const rawName = pending.toolName.replace(/\./g, "__");
    const args = pending.args;
    setPending(null);
    pendingCallIdRef.current = null;

    if (!tool) {
      if (callId) {
        callRef.current?.sendToolResponse(callId, rawName, {
          ok: false,
          error: "Tool missing.",
        });
      }
      return;
    }

    const res = await tool.execute(args, toolCtxRef.current);
    if (res.ok && typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("xanifly:data-changed", {
          detail: { toolName: pending.toolName, args },
        }),
      );
    }
    if (res.action?.type === "navigate" && res.action.href) {
      navigate(res.action.href);
    } else if (res.action?.type === "open_drawer" && res.action.drawerId) {
      Drawer.open(res.action.drawerId, res.action.props);
    }
    if (callId) {
      callRef.current?.sendToolResponse(callId, rawName, {
        ok: res.ok,
        message: res.message,
        data: res.data ?? null,
      });
    }
  };

  const handleCancelConfirm = () => {
    const callId = pendingCallIdRef.current;
    const rawName = pending?.toolName.replace(/\./g, "__") ?? "";
    setPending(null);
    pendingCallIdRef.current = null;
    if (callId && rawName) {
      callRef.current?.sendToolResponse(callId, rawName, {
        ok: false,
        cancelled: true,
        message: "User cancelled the action.",
      });
    }
  };

  const handlePickItem = (item: AiUiCardItem) => {
    setUiCard(null);
    const msg = `I selected: ${item.title}${item.id ? ` (id: ${item.id})` : ""}${item.subtitle ? `, ${item.subtitle}` : ""}. Continue with the next step.`;
    if (mode === "chat") {
      void handleSendChat(msg);
      return;
    }
    callRef.current?.sendText(msg);
  };

  if (!open) return null;

  const scale = 1 + level * 0.28;

  if (mode === "chat") {
    return (
      <aside className="fixed inset-y-0 right-0 z-50 flex w-96 max-w-[92vw] flex-col bg-card text-card-foreground shadow-2xl md:static md:z-auto md:h-full md:w-[360px] md:shrink-0 md:border-l md:shadow-none">
        {/* Clean Header */}
        <div className="flex items-center justify-between border-b border-border/50 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="relative flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-500 text-white shadow-sm">
              <Sparkles className="size-4" />
              <span
                className={cn(
                  "absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-card",
                  chatBusy ? "animate-pulse bg-amber-400" : "bg-emerald-500",
                )}
              />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold leading-tight">
                {assistantName || "AI Chat"}
              </div>
              <div className="truncate text-[11px] text-muted-foreground">
                {chatBusy ? "Typing..." : orgName}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {onSwitchMode && (
              <button
                type="button"
                onClick={() => onSwitchMode("call")}
                className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                aria-label="Switch to voice call"
                title="Switch to Call"
              >
                <PhoneCall className="size-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label="Close AI chat"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Messages + Cards */}
        <div
          ref={scrollAreaRef}
          className="flex min-h-0 flex-1 flex-col"
          onScrollCapture={(e) => {
            const target = e.target as HTMLElement | null;
            if (
              target &&
              target.scrollTop <= 40 &&
              hasMoreHistory &&
              !loadingOlder
            ) {
              void loadOlderMessages();
            }
          }}
        >
        <ScrollArea className="min-h-0 flex-1">
          <div className="flex flex-col gap-3 px-4 py-4">
            {hasMoreHistory && (
              <button
                type="button"
                onClick={() => void loadOlderMessages()}
                disabled={loadingOlder}
                className="self-center rounded-full bg-muted/60 px-3 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-60"
              >
                {loadingOlder ? "Loading..." : "Load older messages"}
              </button>
            )}
            {chatMessages.length === 0 && (
              <div className="flex flex-col gap-3 py-4">
                <div className="flex flex-col items-center gap-2 text-center">
                  <div className="flex size-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500/15 via-indigo-500/15 to-violet-500/15 text-blue-500">
                    <Sparkles className="size-5" />
                  </div>
                  <div className="text-sm font-semibold">
                    {assistantName || "Xanifly AI"}
                  </div>
                  <p className="max-w-[260px] text-xs leading-relaxed text-muted-foreground">
                    অর্ডার, স্টক, হিসাব বা ব্যবসার পরামর্শ — যেকোনো প্রশ্ন করুন।
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-1.5 pt-1">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void handleSendChat(q)}
                      className="rounded-xl bg-muted/55 px-3.5 py-2.5 text-left text-sm text-foreground/90 transition-colors hover:bg-muted"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {chatMessages.map((m, idx) =>
              m.role === "user" ? (
                <div
                  key={idx}
                  className="max-w-[85%] self-end rounded-2xl rounded-br-sm bg-primary px-3.5 py-2.5 text-sm leading-relaxed text-primary-foreground shadow-sm"
                >
                  {m.content}
                </div>
              ) : (
                <div
                  key={idx}
                  className="flex w-full max-w-[94%] flex-col gap-2 self-start"
                >
                  {m.content && (
                    <div className="group relative rounded-2xl rounded-bl-sm bg-[#f0f2f5] px-3.5 py-2.5 text-sm leading-relaxed text-foreground dark:bg-muted/70">
                      <RichMessage content={m.content} />
                      <button
                        type="button"
                        onClick={() => handleCopyMessage(idx, m.content)}
                        className="absolute right-1.5 bottom-1.5 hidden items-center gap-1 rounded-md bg-card/90 px-1.5 py-0.5 text-[10px] text-muted-foreground shadow-sm backdrop-blur transition-colors hover:text-foreground group-hover:inline-flex"
                        aria-label="Copy reply"
                      >
                        {copiedIdx === idx ? (
                          <>
                            <Check className="size-3 text-emerald-500" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="size-3" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                  )}
                  {m.card && (
                    <TemplateCard card={m.card} onPick={handlePickItem} />
                  )}
                </div>
              ),
            )}

            {uiCard && (
              <TemplateCard
                card={uiCard}
                onPick={handlePickItem}
                onClose={() => setUiCard(null)}
              />
            )}

          {pending && (
            <ConfirmCard
              pending={pending}
              onConfirm={() => void handleConfirm()}
              onCancel={handleCancelConfirm}
              className="w-full max-w-[94%] self-start"
            />
          )}

          {chatBusy && (
            <div className="flex items-center gap-1 self-start rounded-2xl rounded-bl-sm bg-[#f0f2f5] px-3.5 py-3 dark:bg-muted/70">
              <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/70 [animation-delay:-0.2s]" />
              <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/70 [animation-delay:-0.1s]" />
              <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/70" />
            </div>
          )}

          {errorMsg && (
            <div className="flex items-start justify-between gap-2 rounded-xl bg-destructive/15 px-3 py-2 text-xs text-destructive">
              <span className="min-w-0 flex-1 leading-snug">{errorMsg}</span>
              {lastFailedChatRef.current && (
                <button
                  type="button"
                  onClick={() => {
                    const retryText = lastFailedChatRef.current;
                    if (retryText) {
                      lastFailedChatRef.current = null;
                      void handleSendChat(retryText);
                    }
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md bg-destructive/20 px-2 py-0.5 text-[11px] font-medium hover:bg-destructive/30"
                >
                  <RotateCcw className="size-3" />
                  Retry
                </button>
              )}
            </div>
          )}

          <div ref={chatEndRef} />
        </div>
        </ScrollArea>
        </div>

        {/* Sticky Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSendChat();
          }}
          className="border-t border-border/50 bg-card p-3"
        >
          <div className="flex items-center gap-2 rounded-2xl bg-muted/65 p-1.5 pl-3.5 transition-colors focus-within:bg-muted">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask anything..."
              className="h-9 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            <button
              type="submit"
              disabled={chatBusy || !chatInput.trim()}
              className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground transition-all hover:opacity-90 disabled:opacity-40"
              aria-label="Send message"
            >
              <Send className="size-3.5" />
            </button>
          </div>
        </form>
      </aside>
    );
  }

  return (
    <div className="fixed right-5 bottom-5 z-50 flex flex-col items-end gap-3">
      {/* Floating Visual AI Side Card (stat / list / interactive picker) */}
      {uiCard && (
        <div className="w-80 max-h-[60vh] overflow-hidden rounded-2xl bg-card/98 text-card-foreground shadow-2xl backdrop-blur-xl">
          <div className="flex items-start justify-between gap-2 px-4 pt-3.5 pb-2">
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">{uiCard.title}</div>
              {uiCard.subtitle && (
                <div className="truncate text-[11px] text-muted-foreground">
                  {uiCard.subtitle}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setUiCard(null)}
              className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted/70 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label="Close card"
            >
              <X className="size-3.5" />
            </button>
          </div>

          {uiCard.type === "stat" && uiCard.stats && uiCard.stats.length > 0 && (
            <div className="grid grid-cols-2 gap-2 px-4 pb-4 pt-1">
              {uiCard.stats.map((st, idx) => (
                <div key={idx} className="rounded-xl bg-muted/55 px-3 py-2.5">
                  <div className="text-[11px] text-muted-foreground">
                    {st.label}
                  </div>
                  <div className="mt-0.5 text-base font-bold tracking-tight">
                    {st.value}
                  </div>
                  {st.hint && (
                    <div className="text-[10px] text-muted-foreground">
                      {st.hint}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {(uiCard.type === "list" || uiCard.type === "picker") &&
            uiCard.items &&
            uiCard.items.length > 0 && (
              <div className="flex max-h-72 flex-col gap-1 overflow-y-auto px-2.5 pb-3 pt-1">
                {uiCard.items.map((item) => {
                  const isPicker = uiCard.type === "picker";
                  return isPicker ? (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handlePickItem(item)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl bg-muted/45 px-3 py-2 text-left transition-colors hover:bg-muted"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-medium">
                          {item.title}
                        </div>
                        {item.subtitle && (
                          <div className="truncate text-[11px] text-muted-foreground">
                            {item.subtitle}
                          </div>
                        )}
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-0.5">
                        {item.meta && (
                          <span className="text-xs font-semibold">
                            {item.meta}
                          </span>
                        )}
                        {item.badge && (
                          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
                            {item.badge}
                          </span>
                        )}
                      </div>
                    </button>
                  ) : (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-muted/35 px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-medium">
                          {item.title}
                        </div>
                        {item.subtitle && (
                          <div className="truncate text-[11px] text-muted-foreground">
                            {item.subtitle}
                          </div>
                        )}
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-0.5">
                        {item.meta && (
                          <span className="text-xs font-semibold">
                            {item.meta}
                          </span>
                        )}
                        {item.badge && (
                          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
                            {item.badge}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
        </div>
      )}

      {/* Confirm Card right above the corner bubble */}
      {pending && (
        <ConfirmCard
          pending={pending}
          onConfirm={() => void handleConfirm()}
          onCancel={handleCancelConfirm}
          className="w-80 shadow-2xl"
        />
      )}

      {/* Error Badge with Retry */}
      {errorMsg && (status === "error" || status === "ended") && (
        <div className="flex max-w-xs items-start gap-2 rounded-2xl bg-card p-3 text-xs shadow-2xl">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-destructive" />
          <div className="min-w-0 flex-1">
            <div className="leading-snug text-destructive">{errorMsg}</div>
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setCallSeconds(0);
                setReconnectTick((n) => n + 1);
              }}
              className="mt-2 inline-flex items-center gap-1 rounded-lg bg-muted px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-muted/80"
            >
              <RotateCcw className="size-3" />
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Professional Live Voice Call Bar */}
      <div className="flex items-center gap-3 rounded-2xl bg-card/95 px-3 py-2.5 shadow-2xl backdrop-blur-xl dark:bg-[#1a1d24]/95">
        <div className="relative flex size-10 shrink-0 items-center justify-center">
          <div
            className={cn(
              "absolute inset-0 rounded-full blur-md transition-all duration-100",
              status === "speaking" &&
                "bg-gradient-to-tr from-emerald-400 via-cyan-400 to-blue-500 opacity-85",
              status === "listening" &&
                "bg-gradient-to-tr from-cyan-400 via-blue-500 to-violet-500 opacity-75",
              status === "connecting" &&
                "animate-pulse bg-gradient-to-tr from-blue-500 to-indigo-500 opacity-60",
              (status === "error" || status === "ended") &&
                "bg-destructive/40 opacity-50",
            )}
            style={{ transform: `scale(${scale})` }}
          />
          <div
            className={cn(
              "relative flex size-9 items-center justify-center rounded-full bg-gradient-to-br transition-transform duration-100",
              status === "speaking" &&
                "from-emerald-400 via-cyan-400 to-blue-500",
              status === "listening" &&
                "from-cyan-400 via-blue-500 to-violet-500",
              status === "connecting" &&
                "animate-pulse from-blue-500 to-indigo-500",
              (status === "error" || status === "ended") &&
                "from-rose-500 to-red-600",
            )}
            style={{ transform: `scale(${1 + level * 0.14})` }}
          >
            <div className="flex h-3.5 items-end gap-[2px]">
              {[0.55, 1, 0.7].map((weight, i) => (
                <span
                  key={i}
                  className="w-[2.5px] rounded-full bg-white transition-all duration-75"
                  style={{
                    height: `${Math.max(4, Math.min(14, 4 + level * 14 * weight))}px`,
                  }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="min-w-24 pr-1">
          <div className="truncate text-xs font-semibold leading-tight">
            {assistantName || "AI Call"}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span
              className={cn(
                "size-1.5 rounded-full",
                status === "speaking" && "bg-emerald-500",
                status === "listening" && "bg-blue-500",
                status === "connecting" && "animate-pulse bg-amber-400",
                (status === "error" || status === "ended") && "bg-destructive",
              )}
            />
            <span>
              {status === "connecting"
                ? "Connecting…"
                : status === "speaking"
                  ? "Speaking"
                  : status === "listening"
                    ? "Listening"
                    : "Disconnected"}
            </span>
            {(status === "listening" || status === "speaking") && (
              <span className="font-mono text-[10px] opacity-80">
                {formatDuration(callSeconds)}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {onSwitchMode && (
            <button
              type="button"
              onClick={() => onSwitchMode("chat")}
              className="flex size-9 items-center justify-center rounded-xl bg-muted text-foreground transition-colors hover:bg-muted/80"
              aria-label="Switch to chat"
              title="Switch to Chat"
            >
              <BotMessageSquare className="size-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className={cn(
              "flex size-9 items-center justify-center rounded-xl transition-colors",
              muted
                ? "bg-amber-500/20 text-amber-500"
                : "bg-muted text-foreground hover:bg-muted/80",
            )}
            aria-label={muted ? "Unmute" : "Mute"}
          >
            {muted ? <MicOff className="size-4" /> : <Mic className="size-4" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="flex size-9 items-center justify-center rounded-xl bg-destructive text-destructive-foreground transition-opacity hover:opacity-90"
            aria-label="End call"
          >
            <PhoneOff className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
