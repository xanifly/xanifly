import { useCallback, useEffect, useRef, useState } from "react";
import { GoogleGenAI, Modality } from "@google/genai";
import { Check, Mic, MicOff, PhoneOff, ShieldAlert, X } from "lucide-react";
import { navigate } from "xanix";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/layout/DrawerHost";
import { collectAppAiCatalog, findAiTool } from "@/ai/toolRegistry";
import type {
  AiPendingConfirmation,
  AiToolContext,
  AiUiCard,
  AiUiCardItem,
} from "@/ai/types";

type CallStatus =
  | "connecting"
  | "listening"
  | "speaking"
  | "error"
  | "ended";

function floatToPcm16Base64(float32: Float32Array): string {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i] ?? 0));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const samples = Math.floor(bytes.byteLength / 2);
  const out = new Float32Array(new ArrayBuffer(samples * 4));
  for (let i = 0; i < samples; i++) {
    out[i] = view.getInt16(i * 2, true) / 0x8000;
  }
  return out;
}

export function AiOrbOverlay({
  open,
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
  onClose: () => void;
  orgId: number;
  orgOid: string;
  orgName: string;
  branchId: number | null;
  branchBid: string | null;
  branchName: string | null;
  currency?: string;
}) {
  const [status, setStatus] = useState<CallStatus>("connecting");
  const [muted, setMuted] = useState(false);
  const [level, setLevel] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pending, setPending] = useState<AiPendingConfirmation | null>(null);
  const [uiCard, setUiCard] = useState<AiUiCard | null>(null);

  const mutedRef = useRef(false);
  const sessionRef = useRef<any>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextPlayTimeRef = useRef(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const pendingCallIdRef = useRef<string | null>(null);
  const mountedRef = useRef(false);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const stopPlayback = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
    activeSourcesRef.current.clear();
    if (outputCtxRef.current) {
      nextPlayTimeRef.current = outputCtxRef.current.currentTime;
    }
  }, []);

  const cleanup = useCallback(() => {
    stopPlayback();
    try {
      processorRef.current?.disconnect();
    } catch {
      // ignore
    }
    processorRef.current = null;
    try {
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    } catch {
      // ignore
    }
    mediaStreamRef.current = null;
    try {
      void inputCtxRef.current?.close();
    } catch {
      // ignore
    }
    inputCtxRef.current = null;
    try {
      void outputCtxRef.current?.close();
    } catch {
      // ignore
    }
    outputCtxRef.current = null;
    try {
      sessionRef.current?.close?.();
    } catch {
      // ignore
    }
    sessionRef.current = null;
    setLevel(0);
  }, [stopPlayback]);

  const schedulePcmPlayback = useCallback((base64: string) => {
    const ctx = outputCtxRef.current;
    if (!ctx) return;
    if (ctx.state === "suspended") void ctx.resume();

    const samples = base64Pcm16ToFloat32(base64);
    if (samples.length === 0) return;

    // Update bounce energy level from AI audio
    let sum = 0;
    for (let i = 0; i < samples.length; i += 8) {
      const v = samples[i] ?? 0;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / Math.max(1, samples.length / 8));
    setLevel(Math.min(1, rms * 4.5));

    const audioBuffer = ctx.createBuffer(1, samples.length, 24000);
    audioBuffer.copyToChannel(samples, 0);

    const src = ctx.createBufferSource();
    src.buffer = audioBuffer;
    src.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now, nextPlayTimeRef.current);
    nextPlayTimeRef.current = startAt + audioBuffer.duration;

    activeSourcesRef.current.add(src);
    setStatus("speaking");

    src.onended = () => {
      activeSourcesRef.current.delete(src);
      if (activeSourcesRef.current.size === 0 && mountedRef.current) {
        setStatus("listening");
        setLevel(0);
      }
    };
    src.start(startAt);
  }, []);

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

  const sendToolResponse = useCallback(
    (callId: string, name: string, response: Record<string, any>) => {
      try {
        sessionRef.current?.sendToolResponse?.({
          functionResponses: [{ id: callId, name, response }],
        });
      } catch {
        // ignore if socket already closed
      }
    },
    [],
  );

  useEffect(() => {
    if (!open) {
      mountedRef.current = false;
      cleanup();
      setPending(null);
      setUiCard(null);
      setErrorMsg(null);
      setStatus("connecting");
      return;
    }

    mountedRef.current = true;
    let cancelled = false;

    const startCall = async () => {
      setStatus("connecting");
      setErrorMsg(null);
      setPending(null);
      setUiCard(null);

      try {
        // 1. Mint ephemeral token securely on our backend (GEMINI_API_KEY stays in .env)
        const tokenRes = await fetch("/api/ai/live-token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orgId, orgName, branchName }),
        });
        const tokenData = (await tokenRes.json().catch(() => ({}))) as {
          ok?: boolean;
          token?: string;
          model?: string;
          userName?: string;
          permissions?: string[];
          error?: string;
        };
        if (!tokenRes.ok || !tokenData.ok || !tokenData.token) {
          throw new Error(tokenData.error || "Could not start live AI call.");
        }
        if (Array.isArray(tokenData.permissions)) {
          toolCtxRef.current = {
            ...toolCtxRef.current,
            permissions: tokenData.permissions,
          };
        }
        if (cancelled) return;

        // 2. Prepare microphone + playback audio contexts
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        mediaStreamRef.current = stream;

        const inputCtx = new AudioContext({ sampleRate: 16000 });
        const outputCtx = new AudioContext({ sampleRate: 24000 });
        inputCtxRef.current = inputCtx;
        outputCtxRef.current = outputCtx;
        nextPlayTimeRef.current = outputCtx.currentTime;

        // 3. Open true bidirectional Gemini Live WebSocket session
        const ai = new GoogleGenAI({
          apiKey: tokenData.token,
          httpOptions: { apiVersion: "v1alpha" },
        });

        const session = await ai.live.connect({
          model: tokenData.model || "gemini-live-1",
          config: {
            responseModalities: [Modality.AUDIO],
          },
          callbacks: {
            onopen: () => {
              if (cancelled) return;
              setStatus("listening");
            },
            onmessage: (msg: any) => {
              if (cancelled) return;

              // Barge-in / user interrupted AI speech
              if (msg?.serverContent?.interrupted) {
                stopPlayback();
                setStatus("listening");
                return;
              }

              // Stream natural native audio chunks
              const parts: any[] = msg?.serverContent?.modelTurn?.parts ?? [];
              for (const part of parts) {
                const mime = String(part?.inlineData?.mimeType ?? "");
                if (mime.startsWith("audio/") && part?.inlineData?.data) {
                  schedulePcmPlayback(part.inlineData.data);
                }
              }

              // Handle real-time tool / function calls from Gemini Live
              const calls: any[] = msg?.toolCall?.functionCalls ?? [];
              for (const fc of calls) {
                const rawName = String(fc?.name ?? "");
                const toolName = rawName.replace(/__/g, ".");
                const args = (fc?.args ?? {}) as Record<string, any>;
                const tool = findAiTool(
                  toolName,
                  "workspace",
                  toolCtxRef.current.permissions,
                );

                if (!tool) {
                  sendToolResponse(fc.id, rawName, {
                    ok: false,
                    error: `Tool "${toolName}" not found.`,
                  });
                  continue;
                }

                // Check confirmation both on the tool itself and on nested `action` targets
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
                  pendingCallIdRef.current = fc.id;
                  setPending({
                    toolName: tool.name,
                    title: confirmTitle,
                    description: confirmDesc,
                    args,
                  });
                  continue;
                }

                void Promise.resolve(tool.execute(args, toolCtxRef.current)).then(
                  (res) => {
                    console.info("[ai-tool]", toolName, args, "→", res);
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
                      // Send tool response first, then close after brief grace period so goodbye audio finishes
                      sendToolResponse(fc.id, rawName, {
                        ok: res.ok,
                        message: res.message,
                        data: res.data ?? null,
                      });
                      setTimeout(() => {
                        if (mountedRef.current) onClose();
                      }, 1500);
                      return;
                    }
                    sendToolResponse(fc.id, rawName, {
                      ok: res.ok,
                      message: res.message,
                      data: res.data ?? null,
                    });
                  },
                );
              }
            },
            onerror: (e: any) => {
              if (cancelled) return;
              setErrorMsg(e?.message || "Live connection error.");
              setStatus("error");
            },
            onclose: () => {
              if (cancelled) return;
              setStatus("ended");
            },
          },
        });

        if (cancelled) {
          session?.close?.();
          return;
        }
        sessionRef.current = session;

        // Trigger an instant warm greeting right when the call connects
        try {
          const greetingTrigger =
            "Call connected. Say ONLY: আসসালামু আলাইকুম স্যার, কেমন আছেন? Nothing else. Do not repeat স্যার later.";
          session.sendClientContent?.({
            turns: [{ role: "user", parts: [{ text: greetingTrigger }] }],
            turnComplete: true,
          });
        } catch {
          // ignore if client content unsupported
        }

        // 4. Stream continuous 16kHz PCM microphone audio chunks
        const source = inputCtx.createMediaStreamSource(stream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        processor.onaudioprocess = (e) => {
          if (cancelled || mutedRef.current || !sessionRef.current) return;
          const input = e.inputBuffer.getChannelData(0);

          // Update mic bounce energy when user speaks
          if (activeSourcesRef.current.size === 0) {
            let sum = 0;
            for (let i = 0; i < input.length; i += 8) {
              const v = input[i] ?? 0;
              sum += v * v;
            }
            const rms = Math.sqrt(sum / Math.max(1, input.length / 8));
            setLevel(Math.min(1, rms * 5));
          }

          try {
            sessionRef.current.sendRealtimeInput({
              audio: {
                data: floatToPcm16Base64(input),
                mimeType: "audio/pcm;rate=16000",
              },
            });
          } catch {
            // ignore transient send error during close
          }
        };

        source.connect(processor);
        processor.connect(inputCtx.destination);
      } catch (err) {
        if (cancelled) return;
        setErrorMsg(
          err instanceof Error ? err.message : "Could not connect live call.",
        );
        setStatus("error");
      }
    };

    void startCall();

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [
    open,
    orgId,
    orgName,
    branchName,
    cleanup,
    stopPlayback,
    schedulePcmPlayback,
    sendToolResponse,
  ]);

  const handleConfirm = async () => {
    if (!pending) return;
    const tool = findAiTool(pending.toolName, "workspace");
    const callId = pendingCallIdRef.current;
    const rawName = pending.toolName.replace(/\./g, "__");
    const args = pending.args;
    setPending(null);
    pendingCallIdRef.current = null;

    if (!tool) {
      if (callId) {
        sendToolResponse(callId, rawName, { ok: false, error: "Tool missing." });
      }
      return;
    }
    const res = await tool.execute(args, toolCtxRef.current);
    if (res.action?.type === "navigate" && res.action.href) {
      navigate(res.action.href);
    } else if (
      res.action?.type === "open_drawer" &&
      res.action.drawerId
    ) {
      Drawer.open(res.action.drawerId, res.action.props);
    }
    if (callId) {
      sendToolResponse(callId, rawName, {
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
      sendToolResponse(callId, rawName, {
        ok: false,
        cancelled: true,
        message: "User cancelled the action.",
      });
    }
  };

  const handlePickItem = (item: AiUiCardItem) => {
    setUiCard(null);
    try {
      sessionRef.current?.sendClientContent?.({
        turns: [
          {
            role: "user",
            parts: [
              {
                text: `I selected: ${item.title}${item.id ? ` (id: ${item.id})` : ""}${item.subtitle ? `, ${item.subtitle}` : ""}. Continue with the next step.`,
              },
            ],
          },
        ],
        turnComplete: true,
      });
    } catch {
      // ignore if socket closed
    }
  };

  if (!open) return null;

  const scale = 1 + level * 0.28;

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
                <div
                  key={idx}
                  className="rounded-xl bg-muted/55 px-3 py-2.5"
                >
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

      {/* Compact Confirm Card right above the corner bubble */}
      {pending && (
        <div className="w-72 rounded-2xl bg-card p-3.5 text-card-foreground shadow-2xl">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-500">
              <ShieldAlert className="size-4" />
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-xs font-semibold">{pending.title}</div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                {pending.description}
              </p>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-end gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7 px-2.5 text-xs"
              onClick={handleCancelConfirm}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-7 gap-1 px-2.5 text-xs"
              onClick={() => void handleConfirm()}
            >
              <Check className="size-3" />
              Confirm
            </Button>
          </div>
        </div>
      )}

      {/* Error Pill (only if connection fails) */}
      {status === "error" && errorMsg && (
        <div className="max-w-xs rounded-xl bg-destructive px-3 py-2 text-xs text-destructive-foreground shadow-lg">
          {errorMsg}
        </div>
      )}

      {/* Floating Animated Real-Time Call Bubble (NO text box) */}
      <div className="flex items-center gap-3 rounded-full bg-card/95 py-2 pr-2.5 pl-3 shadow-2xl backdrop-blur-xl dark:bg-[#1f2229]/95">
        {/* Reactive Bouncing Voice Orb */}
        <div className="relative flex size-11 shrink-0 items-center justify-center">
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
                "bg-destructive/50 opacity-60",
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
            style={{ transform: `scale(${1 + level * 0.16})` }}
          >
            <div className="flex items-end gap-[2px] h-3.5">
              {[0.55, 1, 0.7].map((weight, i) => (
                <span
                  key={i}
                  className="w-[3px] rounded-full bg-white transition-all duration-75"
                  style={{
                    height: `${Math.max(4, Math.min(14, 4 + level * 14 * weight))}px`,
                  }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Minimal Controls: Mute + End Call */}
        <button
          type="button"
          onClick={() => setMuted((m) => !m)}
          className={cn(
            "flex size-9 items-center justify-center rounded-full transition-colors",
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
          className="flex size-9 items-center justify-center rounded-full bg-destructive text-destructive-foreground transition-opacity hover:opacity-90"
          aria-label="End call"
        >
          <PhoneOff className="size-4" />
        </button>
      </div>
    </div>
  );
}
