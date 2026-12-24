import { GoogleGenAI, Modality } from "@google/genai";
import {
  createXanosAIToken,
  runXanosAIChat,
  runXanosAIStream,
  runXanosAITool,
} from "./serve";
import type {
  XanosAIConfig,
  XanosAIRealtimeController,
  XanosAIRealtimeOptions,
  XanosAIResponse,
  XanosAIRoomInfo,
  XanosAITokenResult,
  XanosAIToolResult,
} from "./types";

const REGISTRY_KEY = "__XANOS_AI_INSTANCES__";
type GlobalWithRegistry = typeof globalThis & {
  [REGISTRY_KEY]?: Map<string, XanosAI>;
};

export function getXanosAIRegistry(): Map<string, XanosAI> {
  const g = globalThis as GlobalWithRegistry;
  if (!g[REGISTRY_KEY]) {
    g[REGISTRY_KEY] = new Map<string, XanosAI>();
  }
  return g[REGISTRY_KEY]!;
}

const XANOS_AI_ENDPOINT = "/api/xanos-ai";

function floatToInt16Base64(input: Float32Array): string {
  const pcm = new Int16Array(input.length);
  for (let i = 0; i < input.length; i += 1) {
    const s = Math.max(-1, Math.min(1, input[i] ?? 0));
    pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(pcm.buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary);
}

function base64ToFloat32(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const byteLen = binary.length;
  const buf = new ArrayBuffer(byteLen);
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < byteLen; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(buf);
  const out = new Float32Array(new ArrayBuffer(int16.length * 4));
  for (let i = 0; i < int16.length; i += 1) {
    out[i] = (int16[i] ?? 0) / 32768;
  }
  return out;
}

/**
 * Standalone, zero-hardcode AI client class.
 * All server-side execution (`chat`, `stream`, `getToken`, `runTool`) lives in `./serve.ts`
 * and is mounted automatically on `/api/xanos-ai`.
 */
export class XanosAI {
  public readonly id: string;
  public readonly allowPublic: boolean;
  /** Read by `./serve.ts` on the server. */
  public readonly getConfig: XanosAIConfig["getConfig"];
  /** Read by `./serve.ts` on the server. */
  public readonly getHistory?: XanosAIConfig["getHistory"];
  /** Read by `./serve.ts` on the server. */
  public readonly getMemories?: XanosAIConfig["getMemories"];

  constructor(config: XanosAIConfig) {
    this.id = config.id;
    this.allowPublic = Boolean(config.allowPublic);
    this.getConfig = config.getConfig;
    this.getHistory = config.getHistory;
    this.getMemories = config.getMemories;

    getXanosAIRegistry().set(this.id, this);
  }

  /** Lookup a registered instance by ID. */
  static get(id: string): XanosAI | undefined {
    return getXanosAIRegistry().get(id);
  }

  /** List all registered instance IDs. */
  static list(): string[] {
    return Array.from(getXanosAIRegistry().keys());
  }

  /** Execute a tool via `/api/xanos-ai`. */
  async runTool(
    toolName: string,
    args: Record<string, any>,
    info: XanosAIRoomInfo,
  ): Promise<XanosAIToolResult> {
    if (IS_SSR) {
      return runXanosAITool(this, toolName, args, info);
    }

    const res = await fetch(XANOS_AI_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: this.id,
        action: "tool",
        toolName,
        args,
        info,
      }),
    });
    return (await res.json()) as XanosAIToolResult;
  }

  /** Standard chat completion (executes via `./serve.ts` on server or `/api/xanos-ai` on client). */
  async chat(
    input: XanosAIRoomInfo & {
      message: string;
      confirmedTool?: { name: string; args: Record<string, any> } | null;
    },
  ): Promise<XanosAIResponse> {
    if (IS_SSR) {
      return runXanosAIChat(this, input);
    }

    const res = await fetch(XANOS_AI_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: this.id,
        action: "chat",
        info: input,
        message: input.message,
        confirmedTool: input.confirmedTool ?? null,
      }),
    });
    return (await res.json()) as XanosAIResponse;
  }

  /** Streaming chat completion (SSE on client, direct stream on server). */
  async stream(
    input: XanosAIRoomInfo & {
      message: string;
      onChunk: (text: string) => void;
    },
  ): Promise<XanosAIResponse> {
    if (IS_SSR) {
      return runXanosAIStream(this, input);
    }

    const res = await fetch(XANOS_AI_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: this.id,
        action: "stream",
        info: input,
        message: input.message,
      }),
    });
    if (!res.ok || !res.body) {
      return { ok: false, reply: "", error: `Stream HTTP ${res.status}` };
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let finalRes: XanosAIResponse = { ok: true, reply: "" };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split("\n\n");
      buffer = parts.pop() ?? "";
      for (const part of parts) {
        const line = part.trim();
        if (!line.startsWith("data:")) continue;
        const payload = JSON.parse(line.slice(5).trim()) as any;
        if (payload.type === "chunk" && payload.text) {
          input.onChunk(String(payload.text));
        } else if (payload.type === "done" && payload.result) {
          finalRes = payload.result as XanosAIResponse;
        } else if (payload.type === "error") {
          finalRes = { ok: false, reply: "", error: String(payload.error) };
        }
      }
    }
    return finalRes;
  }

  /** Mint a single-use Gemini Live ephemeral token. */
  async getToken(
    input: XanosAIRoomInfo & { voiceName?: string },
  ): Promise<XanosAITokenResult> {
    if (IS_SSR) {
      return createXanosAIToken(this, input);
    }

    const res = await fetch(XANOS_AI_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: this.id,
        action: "token",
        info: input,
        voiceName: input.voiceName,
      }),
    });
    return (await res.json()) as XanosAITokenResult;
  }

  /**
   * Starts a real-time bidirectional Gemini Live WebSocket session directly in the browser.
   * - `mode: "audio"` (default): live voice call (mic -> Gemini Live -> speaker)
   * - `mode: "text"`: live streaming text chat (no microphone needed)
   */
  async realtime(
    options: XanosAIRealtimeOptions,
  ): Promise<XanosAIRealtimeController> {
    if (IS_SSR) {
      throw new Error("XanosAI.realtime() must be invoked in a browser environment.");
    }

    const mode = options.mode === "text" ? "text" : "audio";
    const isTextMode = mode === "text";
    let token = options.token;
    let model = options.model;

    if (!token) {
      if (!options.info) {
        throw new Error("XanosAI.realtime() requires either `token` or `info`.");
      }
      const res = await this.getToken({
        ...options.info,
        mode,
        voiceName: options.voiceName,
      });
      if (!res.ok) throw new Error(res.error);
      token = res.token;
      model = model || res.model;
    }

    let closed = false;
    let muted = false;
    let pendingEnd = false;
    let turnCompletedSinceEnd = false;
    let endFallbackTimer: ReturnType<typeof setTimeout> | null = null;
    let endTailTimer: ReturnType<typeof setTimeout> | null = null;
    let session: any = null;
    let mediaStream: MediaStream | null = null;
    let inputCtx: AudioContext | null = null;
    let outputCtx: AudioContext | null = null;
    let processor: ScriptProcessorNode | null = null;
    let nextPlayTime = 0;
    const activeSources = new Set<AudioBufferSourceNode>();

    const stopPlayback = () => {
      for (const src of activeSources) {
        try {
          src.stop();
        } catch {}
      }
      activeSources.clear();
      if (outputCtx) nextPlayTime = outputCtx.currentTime;
    };

    const cleanup = () => {
      if (closed) return;
      closed = true;
      if (endFallbackTimer) {
        clearTimeout(endFallbackTimer);
        endFallbackTimer = null;
      }
      if (endTailTimer) {
        clearTimeout(endTailTimer);
        endTailTimer = null;
      }
      stopPlayback();
      try {
        processor?.disconnect();
      } catch {}
      try {
        mediaStream?.getTracks().forEach((t) => t.stop());
      } catch {}
      try {
        inputCtx?.close();
      } catch {}
      try {
        outputCtx?.close();
      } catch {}
      try {
        session?.close?.();
      } catch {}
      options.onLevel?.(0);
    };

    const finishPendingEnd = () => {
      if (closed) return;
      cleanup();
      options.onStatus?.("ended");
      options.onClose?.();
    };

    const maybeFinishAfterSpeaking = () => {
      if (!pendingEnd || closed) return;
      if (activeSources.size > 0) return;
      if (!turnCompletedSinceEnd) return;
      if (endTailTimer) clearTimeout(endTailTimer);
      endTailTimer = setTimeout(() => {
        if (pendingEnd && activeSources.size === 0 && !closed) {
          finishPendingEnd();
        }
      }, 450);
    };

    const schedulePlayback = (base64Pcm: string) => {
      if (!outputCtx || closed) return;
      if (endTailTimer) {
        clearTimeout(endTailTimer);
        endTailTimer = null;
      }
      const samples = base64ToFloat32(base64Pcm);
      const buffer = outputCtx.createBuffer(1, samples.length, 24000);
      buffer.copyToChannel(samples, 0);

      let sum = 0;
      for (let i = 0; i < samples.length; i += 8) {
        const s = samples[i] ?? 0;
        sum += s * s;
      }
      options.onLevel?.(
        Math.min(1, Math.sqrt(sum / Math.max(1, samples.length / 8)) * 4),
      );

      const src = outputCtx.createBufferSource();
      src.buffer = buffer;
      src.connect(outputCtx.destination);
      const startAt = Math.max(outputCtx.currentTime, nextPlayTime);
      nextPlayTime = startAt + buffer.duration;
      activeSources.add(src);
      options.onStatus?.("speaking");
      src.onended = () => {
        activeSources.delete(src);
        if (activeSources.size === 0 && !closed) {
          options.onStatus?.("listening");
          options.onLevel?.(0);
          maybeFinishAfterSpeaking();
        }
      };
      src.start(startAt);
    };

    options.onStatus?.("connecting");

    try {
      if (!isTextMode) {
        try {
          mediaStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              channelCount: 1,
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
          });
        } catch (micErr) {
          const name = (micErr as { name?: string })?.name;
          if (name === "OverconstrainedError" || name === "NotFoundError") {
            try {
              mediaStream = await navigator.mediaDevices.getUserMedia({
                audio: true,
              });
            } catch {
              throw new Error(
                "No microphone found. Please connect a microphone and allow access.",
              );
            }
          } else {
            throw micErr;
          }
        }
        inputCtx = new AudioContext({ sampleRate: 16000 });
        outputCtx = new AudioContext({ sampleRate: 24000 });
        nextPlayTime = outputCtx.currentTime;
      }

      const ai = new GoogleGenAI({
        apiKey: token,
        httpOptions: { apiVersion: "v1alpha" },
      });

      session = await ai.live.connect({
        model: model || "gemini-live-1",
        config: {
          responseModalities: [Modality.AUDIO],
          ...(isTextMode ? { outputAudioTranscription: {} } : {}),
        },
        callbacks: {
          onopen: () => {
            if (!closed) options.onStatus?.("listening");
          },
          onmessage: (msg: any) => {
            if (closed) return;
            if (msg?.serverContent?.interrupted) {
              stopPlayback();
              options.onStatus?.("listening");
              return;
            }
            const transcript = msg?.serverContent?.outputTranscription?.text;
            if (typeof transcript === "string" && transcript) {
              options.onTextChunk?.(transcript);
            }
            const parts: any[] = msg?.serverContent?.modelTurn?.parts ?? [];
            for (const part of parts) {
              if (!transcript && typeof part?.text === "string" && part.text) {
                options.onTextChunk?.(part.text);
              }
              const mime = String(part?.inlineData?.mimeType ?? "");
              if (!isTextMode && mime.startsWith("audio/") && part?.inlineData?.data) {
                schedulePlayback(part.inlineData.data);
              }
            }
            if (msg?.serverContent?.turnComplete) {
              options.onTurnComplete?.();
              if (pendingEnd) {
                turnCompletedSinceEnd = true;
                maybeFinishAfterSpeaking();
              }
            }
            const calls: any[] = msg?.toolCall?.functionCalls ?? [];
            for (const fc of calls) {
              const rawName = String(fc?.name ?? "");
              options.onToolCall?.({
                id: String(fc.id ?? ""),
                name: rawName.replace(/__/g, "."),
                rawName,
                args: (fc?.args ?? {}) as Record<string, any>,
              });
            }
          },
          onerror: (e: any) => {
            if (closed) return;
            options.onStatus?.("error");
            options.onError?.(
              e instanceof Error
                ? e
                : new Error(e?.message || "Live session error."),
            );
          },
          onclose: (e: any) => {
            if (closed) return;
            const reason = String(e?.reason ?? "").trim();
            const code = e?.code;
            if (!pendingEnd && code && code !== 1000 && code !== 1005) {
              const msg = reason
                ? `Call closed (${code}): ${reason}`
                : `Call closed unexpectedly (${code}).`;
              options.onStatus?.("error");
              options.onError?.(new Error(msg));
            } else {
              options.onStatus?.("ended");
            }
            cleanup();
            options.onClose?.();
          },
        },
      });

      if (!isTextMode && inputCtx && mediaStream) {
        const source = inputCtx.createMediaStreamSource(mediaStream);
        processor = inputCtx.createScriptProcessor(2048, 1, 1);
        processor.onaudioprocess = (event) => {
          if (closed || muted || !session) return;
          const data = event.inputBuffer.getChannelData(0);
          session.sendRealtimeInput?.({
            audio: {
              data: floatToInt16Base64(data),
              mimeType: "audio/pcm;rate=16000",
            },
          });
        };
        source.connect(processor);
        processor.connect(inputCtx.destination);
      }
    } catch (err) {
      cleanup();
      options.onStatus?.("error");
      const error =
        err instanceof Error ? err : new Error("Failed to start realtime session.");
      options.onError?.(error);
      throw error;
    }

    return {
      setMuted: (next) => {
        muted = next;
      },
      sendText: (text) => {
        if (closed || !session) return;
        session.sendClientContent?.({
          turns: [{ role: "user", parts: [{ text }] }],
          turnComplete: true,
        });
      },
      sendToolResponse: (callId, name, response) => {
        if (closed || !session) return;
        session.sendToolResponse?.({
          functionResponses: [{ id: callId, name, response }],
        });
      },
      endAfterSpeaking: () => {
        if (closed) return;
        pendingEnd = true;
        turnCompletedSinceEnd = false;
        // Safety fallback so a silent turn never leaves the call hanging forever
        if (endFallbackTimer) clearTimeout(endFallbackTimer);
        endFallbackTimer = setTimeout(() => {
          if (pendingEnd && !closed) {
            finishPendingEnd();
          }
        }, 30_000);
        maybeFinishAfterSpeaking();
      },
      end: () => {
        finishPendingEnd();
      },
    };
  }
}
