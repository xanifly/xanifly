import { GoogleGenAI, Modality, Type } from "@google/genai";
import { getXanosAIRegistry, type XanosAI } from "./XanosAI";
import type {
  XanosAIHistoryMessage,
  XanosAIMediaAttachment,
  XanosAIProvider,
  XanosAIResponse,
  XanosAIRoomInfo,
  XanosAITokenResult,
  XanosAITool,
  XanosAIToolResult,
} from "./types";

const MAX_INLINE_MEDIA_BYTES = 8 * 1024 * 1024; // 8 MB safety limit

async function fetchMediaInlineParts(
  attachments?: readonly XanosAIMediaAttachment[],
): Promise<any[]> {
  if (!Array.isArray(attachments) || attachments.length === 0) return [];
  const parts: any[] = [];
  for (const att of attachments.slice(0, 3)) {
    if (!att?.url || !/^https?:\/\//i.test(att.url)) continue;
    try {
      const res = await fetch(att.url, {
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) continue;
      const contentLen = Number(res.headers.get("content-length") ?? 0);
      if (contentLen > MAX_INLINE_MEDIA_BYTES) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.byteLength === 0 || buf.byteLength > MAX_INLINE_MEDIA_BYTES) {
        continue;
      }
      const headerMime = String(res.headers.get("content-type") ?? "")
        .split(";")[0]
        ?.trim();
      const mimeType =
        att.mimeType ||
        (headerMime && headerMime !== "application/octet-stream"
          ? headerMime
          : att.type === "audio"
            ? "audio/mp4"
            : "image/jpeg");
      parts.push({
        inlineData: {
          mimeType,
          data: buf.toString("base64"),
        },
      });
    } catch {
      // Skip unreadable attachment without breaking the rest of the reply
    }
  }
  return parts;
}

const DEFAULT_MODELS: Record<XanosAIProvider, string> = {
  gemini: "gemini-3.5-flash-lite",
  openai: "gpt-4o-mini",
  openrouter: "google/gemini-3.5-flash-lite",
};

function formatFriendlyAiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? "");
  if (/503|UNAVAILABLE|high demand|overloaded/i.test(raw)) {
    return "The AI service is temporarily busy. Please try again in a few seconds.";
  }
  if (/429|RESOURCE_EXHAUSTED|quota|rate limit/i.test(raw)) {
    return "AI quota or rate limit exceeded. Please try again later.";
  }
  try {
    const outer = JSON.parse(raw);
    const innerMsg = outer?.error?.message;
    if (typeof innerMsg === "string") {
      try {
        const inner = JSON.parse(innerMsg);
        if (typeof inner?.error?.message === "string") {
          return inner.error.message;
        }
      } catch {
        return innerMsg;
      }
    }
  } catch {
    // not JSON
  }
  return raw || "Something went wrong. Please try again.";
}

function mapGeminiType(t: string): Type {
  if (t === "number") return Type.NUMBER;
  if (t === "boolean") return Type.BOOLEAN;
  if (t === "array") return Type.ARRAY;
  return Type.STRING;
}

function toGeminiFunctionDeclarations(tools: readonly XanosAITool[]) {
  return tools.map((t) => {
    const properties: Record<string, any> = {};
    for (const [k, v] of Object.entries(t.parameters?.properties ?? {})) {
      properties[k] = {
        type: mapGeminiType(v.type),
        description: v.description,
        ...(v.enum ? { enum: [...v.enum] } : {}),
      };
    }
    return {
      name: t.name.replace(/\./g, "__"),
      description: t.description,
      parameters: {
        type: Type.OBJECT,
        properties,
        ...(t.parameters?.required?.length
          ? { required: [...t.parameters.required] }
          : {}),
      },
    };
  });
}

function formatHistoryPrompt(
  history: readonly XanosAIHistoryMessage[],
  message: string,
): string {
  const recent = history.slice(-12);
  if (recent.length === 0) return message;
  const lines = recent.map(
    (m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`,
  );
  lines.push(`User: ${message}`);
  return lines.join("\n");
}

async function resolveHistory(
  instance: XanosAI,
  info: XanosAIRoomInfo,
): Promise<XanosAIHistoryMessage[]> {
  if (!instance.getHistory) return [];
  const rows = await instance.getHistory(info);
  return Array.isArray(rows) ? rows : [];
}

async function resolveSystemInstructionWithMemories(
  instance: XanosAI,
  baseInstruction: string | undefined,
  info: XanosAIRoomInfo,
): Promise<string> {
  const base = baseInstruction?.trim() || "";
  if (!instance.getMemories) return base;
  try {
    const memories = await instance.getMemories(info);
    if (!Array.isArray(memories) || memories.length === 0) return base;
    const lines = memories
      .filter((m) => m && m.key && m.content)
      .map((m) => `- [${m.category || "fact"}] ${m.key}: ${m.content}`);
    if (lines.length === 0) return base;
    const memBlock = `SAVED MEMORIES (persistent facts & preferences):\n${lines.join("\n")}`;
    return base ? `${base}\n\n${memBlock}` : memBlock;
  } catch {
    return base;
  }
}

/** Run a single tool on the server. */
export async function runXanosAITool(
  instance: XanosAI,
  toolName: string,
  args: Record<string, any>,
  info: XanosAIRoomInfo,
): Promise<XanosAIToolResult> {
  const cfg = await instance.getConfig(info);
  const tools = cfg.tools ?? [];
  const tool = tools.find((t) => t.name === toolName);
  if (!tool) {
    return { ok: false, message: `Tool "${toolName}" not found.` };
  }
  return tool.execute(args, info);
}

/** Execute a chat completion + tool calls on the server. */
export async function runXanosAIChat(
  instance: XanosAI,
  input: XanosAIRoomInfo & {
    message: string;
    attachments?: readonly XanosAIMediaAttachment[];
    confirmedTool?: { name: string; args: Record<string, any> } | null;
  },
): Promise<XanosAIResponse> {
  const cfg = await instance.getConfig(input);
  const tools = cfg.tools ?? [];
  const history = await resolveHistory(instance, input);
  const model = cfg.model || DEFAULT_MODELS[cfg.provider];
  const systemInstruction = await resolveSystemInstructionWithMemories(
    instance,
    cfg.systemInstructions,
    input,
  );

  if (input.confirmedTool?.name) {
    const target = tools.find(
      (t) => t.name === input.confirmedTool!.name,
    );
    if (!target) {
      return {
        ok: false,
        reply: `Action "${input.confirmedTool.name}" is unavailable.`,
        error: `Tool "${input.confirmedTool.name}" not found.`,
      };
    }
    try {
      const res = await target.execute(input.confirmedTool.args ?? {}, input);
      let aiReply = "";

      // Let the AI itself phrase the final answer in the user's exact language.
      if (cfg.provider === "gemini" && cfg.apiKey) {
        try {
          const ai = new GoogleGenAI({ apiKey: cfg.apiKey });
          const prompt = [
            formatHistoryPrompt(history, input.message || "Confirmed."),
            `[Tool "${target.name}" executed after user confirmation. Result JSON: ${JSON.stringify({ ok: res.ok, message: res.message, data: res.data ?? null })}]`,
            "Reply directly to the user in ONE short, natural sentence in the EXACT same language/script they used (e.g. Banglish -> Banglish, Bangla -> Bangla, English -> English, etc.). Do not mention tool names, table names, or raw JSON.",
          ].join("\n\n");
          const resp = await ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              ...(systemInstruction ? { systemInstruction } : {}),
            },
          });
          const candParts: any[] =
            (resp as any)?.candidates?.[0]?.content?.parts ?? [];
          aiReply = candParts
            .filter((p) => typeof p?.text === "string" && p.text)
            .map((p) => p.text)
            .join("")
            .trim();
        } catch {
          // Fallback to tool status message if follow-up phrasing fails
          aiReply = "";
        }
      }

      return {
        ok: res.ok,
        reply:
          aiReply ||
          res.message ||
          (res.ok ? "Done." : "Could not complete this action."),
        actions: res.action ? [res.action] : [],
        usedTools: [target.name],
        pendingConfirmation: null,
        ...(!res.ok ? { error: res.message || "Action failed." } : {}),
      };
    } catch (err) {
      const msg = formatFriendlyAiError(err);
      return {
        ok: false,
        reply: msg || "Could not complete this action.",
        error: msg || "Tool execution failed.",
        pendingConfirmation: null,
      };
    }
  }

  if (!cfg.apiKey) {
    return { ok: false, reply: "", error: "AI API key is not configured." };
  }

  try {
    let text = "";
    let toolCalls: Array<{ name: string; args: Record<string, any> }> = [];

    if (cfg.provider === "gemini") {
      const ai = new GoogleGenAI({ apiKey: cfg.apiKey });
      const functionDeclarations = toGeminiFunctionDeclarations(tools);
      const actions: Array<Record<string, any>> = [];
      const usedTools: string[] = [];
      let pendingConfirmation: XanosAIResponse["pendingConfirmation"] = null;
      let full = "";

      const mediaParts = await fetchMediaInlineParts(input.attachments);
      if (input.attachments?.length) {
        console.info(
          `[xanos-ai] media attachments=${input.attachments.length} loaded=${mediaParts.length}`,
        );
      }
      const userParts: any[] = [
        {
          text: formatHistoryPrompt(
            history,
            input.message ||
              (mediaParts.length > 0
                ? "The customer sent media (image/voice). Understand it and respond helpfully."
                : ""),
          ),
        },
        ...mediaParts,
      ];
      const contents: any[] = [
        {
          role: "user",
          parts: userParts,
        },
      ];

      const maxRounds = 6;
      for (let round = 0; round < maxRounds; round += 1) {
        const response = await ai.models.generateContent({
          model,
          contents,
          config: {
            ...(systemInstruction ? { systemInstruction } : {}),
            ...(functionDeclarations.length > 0
              ? { tools: [{ functionDeclarations }] }
              : {}),
          },
        });
        const candParts: any[] =
          (response as any)?.candidates?.[0]?.content?.parts ?? [];
        const roundText = candParts
          .filter((p) => typeof p?.text === "string" && p.text)
          .map((p) => String(p.text))
          .join("");
        if (roundText.trim()) {
          full += (full ? " " : "") + roundText.trim();
        }
        const modelParts = candParts.filter((p) => Boolean(p?.functionCall?.name));
        if (modelParts.length === 0) break;

        const responseParts: any[] = [];
        let pausedForConfirm = false;

        for (const p of modelParts) {
          const rawName = String(p.functionCall.name);
          const name = rawName.replace(/__/g, ".");
          const callArgs = (p.functionCall.args ?? {}) as Record<string, any>;
          const tool = tools.find((t) => t.name === name);
          if (!tool) {
            responseParts.push({
              functionResponse: {
                name: rawName,
                response: { ok: false, error: `Tool "${name}" not found.` },
              },
            });
            continue;
          }
          if (tool.requiresConfirmation) {
            let preview = null;
            if (tool.buildConfirmationPreview) {
              try {
                preview = await tool.buildConfirmationPreview(callArgs, input);
              } catch (err) {
                responseParts.push({
                  functionResponse: {
                    name: rawName,
                    response: { ok: false, error: formatFriendlyAiError(err) },
                  },
                });
                continue;
              }
              if (preview?.error) {
                responseParts.push({
                  functionResponse: {
                    name: rawName,
                    response: { ok: false, error: preview.error },
                  },
                });
                continue;
              }
            }
            pendingConfirmation = {
              toolName: tool.name,
              title: preview?.title || tool.confirmationTitle || `Confirm: ${tool.name}`,
              description: tool.description,
              args: callArgs,
              preview,
            };
            pausedForConfirm = true;
            break;
          }

          const res = await tool.execute(callArgs, input);
          usedTools.push(tool.name);
          if (res.action) actions.push(res.action);
          responseParts.push({
            functionResponse: {
              name: rawName,
              response: {
                ok: res.ok,
                message: res.message,
                data: res.data ?? null,
              },
            },
          });
        }

        if (pausedForConfirm || responseParts.length === 0) break;

        // Fast-exit: if this round only executed terminal outbound presentation tools
        // (cards/quick_replies) and we already have reply text, skip an extra LLM round-trip.
        const ONLY_TERMINAL_UI_TOOLS = new Set([
          "send_cards",
          "send_quick_replies",
          "send_buttons",
          "send_receipt",
          "handoff_to_human",
        ]);
        const roundToolNames = modelParts.map((p) =>
          String(p.functionCall.name).replace(/__/g, "."),
        );
        if (
          full.trim() &&
          roundToolNames.length > 0 &&
          roundToolNames.every((n) => ONLY_TERMINAL_UI_TOOLS.has(n))
        ) {
          break;
        }

        contents.push({ role: "model", parts: modelParts });
        contents.push({ role: "user", parts: responseParts });
      }

      return {
        ok: true,
        reply: full.trim(),
        actions,
        usedTools,
        pendingConfirmation,
      };
    } else {
      const endpoint =
        cfg.provider === "openrouter"
          ? "https://openrouter.ai/api/v1/chat/completions"
          : "https://api.openai.com/v1/chat/completions";
      const messages = [
        ...(systemInstruction
          ? [{ role: "system", content: systemInstruction }]
          : []),
        ...history.slice(-12),
        { role: "user", content: input.message },
      ];
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        body: JSON.stringify({ model, messages }),
      });
      const data = (await res.json().catch(() => ({}))) as any;
      if (!res.ok) {
        return {
          ok: false,
          reply: "",
          error: data?.error?.message || `AI HTTP ${res.status}`,
        };
      }
      text = String(data?.choices?.[0]?.message?.content ?? "").trim();
    }

    const actions: Array<Record<string, any>> = [];
    const usedTools: string[] = [];
    const toolNotes: string[] = [];
    let pendingConfirmation: XanosAIResponse["pendingConfirmation"] = null;

    for (const call of toolCalls) {
      const tool = tools.find((t) => t.name === call.name);
      if (!tool) continue;

      if (tool.requiresConfirmation) {
        pendingConfirmation = {
          toolName: tool.name,
          title: tool.confirmationTitle || `Confirm: ${tool.name}`,
          description: tool.description,
          args: call.args,
        };
        break;
      }

      const res = await tool.execute(call.args, input);
      usedTools.push(tool.name);
      if (res.action) actions.push(res.action);
      if (res.message) toolNotes.push(res.message);
    }

    return {
      ok: true,
      reply: text || toolNotes.join(" "),
      actions,
      usedTools,
      pendingConfirmation,
    };
  } catch (err) {
    return {
      ok: false,
      reply: "",
      error: formatFriendlyAiError(err),
    };
  }
}

/** Execute a streaming chat completion on the server. */
export async function runXanosAIStream(
  instance: XanosAI,
  input: XanosAIRoomInfo & {
    message: string;
    onChunk: (text: string) => void;
  },
): Promise<XanosAIResponse> {
  const cfg = await instance.getConfig(input);
  const history = await resolveHistory(instance, input);

  if (cfg.provider !== "gemini" || !cfg.apiKey) {
    const res = await runXanosAIChat(instance, input);
    if (res.ok && res.reply) input.onChunk(res.reply);
    return res;
  }

  try {
    const ai = new GoogleGenAI({ apiKey: cfg.apiKey });
    const model = cfg.model || DEFAULT_MODELS.gemini;
    const tools = cfg.tools ?? [];
    const functionDeclarations = toGeminiFunctionDeclarations(tools);
    const systemInstruction = await resolveSystemInstructionWithMemories(
    instance,
    cfg.systemInstructions,
    input,
  );

    const actions: Array<Record<string, any>> = [];
    const usedTools: string[] = [];
    const toolNotes: string[] = [];
    let pendingConfirmation: XanosAIResponse["pendingConfirmation"] = null;
    let full = "";

    const contents: any[] = [
      {
        role: "user",
        parts: [{ text: formatHistoryPrompt(history, input.message) }],
      },
    ];

    const maxRounds = 10;
    for (let round = 0; round < maxRounds; round += 1) {
      const streamResult = await ai.models.generateContentStream({
        model,
        contents,
        config: {
          ...(systemInstruction ? { systemInstruction } : {}),
          ...(functionDeclarations.length > 0
            ? { tools: [{ functionDeclarations }] }
            : {}),
        },
      });

      let roundText = "";
      const roundToolCalls: Array<{ name: string; rawName: string; args: Record<string, any> }> = [];
      const modelParts: any[] = [];

      for await (const chunk of streamResult) {
        const candParts: any[] =
          (chunk as any)?.candidates?.[0]?.content?.parts ?? [];
        for (const p of candParts) {
          if (typeof p?.text === "string" && p.text) {
            roundText += p.text;
            full += p.text;
            input.onChunk(p.text);
          }
          if (p?.functionCall?.name) {
            modelParts.push(p);
            const rawName = String(p.functionCall.name);
            roundToolCalls.push({
              name: rawName.replace(/__/g, "."),
              rawName,
              args: (p.functionCall.args ?? {}) as Record<string, any>,
            });
          }
        }
      }

      if (roundToolCalls.length === 0) {
        break;
      }

      // Execute tools and feed real results back to Gemini for a natural answer
      const responseParts: any[] = [];
      let pausedForConfirm = false;

      for (const call of roundToolCalls) {
        const tool = tools.find((t) => t.name === call.name);
        if (!tool) {
          responseParts.push({
            functionResponse: {
              name: call.rawName,
              response: { ok: false, error: `Tool "${call.name}" not found.` },
            },
          });
          continue;
        }
        if (tool.requiresConfirmation) {
          let preview = null;
          if (tool.buildConfirmationPreview) {
            try {
              preview = await tool.buildConfirmationPreview(call.args, input);
            } catch (err) {
              responseParts.push({
                functionResponse: {
                  name: call.rawName,
                  response: {
                    ok: false,
                    error: formatFriendlyAiError(err),
                  },
                },
              });
              continue;
            }
            if (preview?.error) {
              responseParts.push({
                functionResponse: {
                  name: call.rawName,
                  response: {
                    ok: false,
                    error: preview.error,
                  },
                },
              });
              continue;
            }
          }
          // Guard against empty/malformed `mutate` calls showing a broken Confirm Card
          if (call.name === "mutate") {
            const m = String(call.args?.model ?? "").trim();
            const d = call.args?.data;
            let parsedData: Record<string, any> | null = null;
            if (d && typeof d === "object" && !Array.isArray(d)) {
              parsedData = d as Record<string, any>;
            } else if (typeof d === "string") {
              try {
                const tmp = JSON.parse(d);
                if (tmp && typeof tmp === "object" && !Array.isArray(tmp)) {
                  parsedData = tmp as Record<string, any>;
                }
              } catch {
                parsedData = null;
              }
            }
            if (!m || !parsedData || Object.keys(parsedData).length === 0) {
              responseParts.push({
                functionResponse: {
                  name: call.rawName,
                  response: {
                    ok: false,
                    error:
                      "mutate requires a valid `model` name and a valid non-empty JSON object for `data`. Retry with properly escaped JSON.",
                  },
                },
              });
              continue;
            }
          }
          pendingConfirmation = {
            toolName: tool.name,
            title: preview?.title || tool.confirmationTitle || `Confirm: ${tool.name}`,
            description: tool.description,
            args: call.args,
            preview,
          };
          pausedForConfirm = true;
          break;
        }
        const res = await tool.execute(call.args, input);
        usedTools.push(tool.name);
        if (res.action) actions.push(res.action);
        if (res.message) toolNotes.push(res.message);
        responseParts.push({
          functionResponse: {
            name: call.rawName,
            response: {
              ok: res.ok,
              message: res.message,
              data: res.data ?? null,
            },
          },
        });
      }

      if (pausedForConfirm || responseParts.length === 0) {
        break;
      }

      contents.push({
        role: "model",
        parts:
          modelParts.length > 0
            ? modelParts
            : roundToolCalls.map((c) => ({
                functionCall: { name: c.rawName, args: c.args },
              })),
      });
      contents.push({
        role: "user",
        parts: responseParts,
      });

      if (roundText.trim()) {
        full += " ";
      }
    }

    const confirmPrompt =
      pendingConfirmation && !full.trim()
        ? [
            pendingConfirmation.preview?.title
              ? `${pendingConfirmation.preview.title}${pendingConfirmation.preview.recordLabel ? `: ${pendingConfirmation.preview.recordLabel}` : ""}.`
              : pendingConfirmation.title
                ? `${pendingConfirmation.title}.`
                : "",
            pendingConfirmation.preview?.warnings?.length
              ? pendingConfirmation.preview.warnings.join(" ")
              : "",
          ]
            .filter(Boolean)
            .join(" ")
        : "";
    const finalReply =
      full.trim() ||
      (pendingConfirmation
        ? confirmPrompt
        : usedTools.length > 0
          ? "Done."
          : "Could you please share a bit more detail?");
    if (!full.trim() && finalReply) {
      input.onChunk(finalReply);
    }

    return {
      ok: true,
      reply: finalReply,
      actions,
      usedTools,
      pendingConfirmation,
    };
  } catch (err) {
    return {
      ok: false,
      reply: "",
      error: formatFriendlyAiError(err),
    };
  }
}

/** Mint a single-use Gemini Live API ephemeral token on the server. */
export async function createXanosAIToken(
  instance: XanosAI,
  input: XanosAIRoomInfo & { voiceName?: string },
): Promise<XanosAITokenResult> {
  const cfg = await instance.getConfig(input);
  if (!cfg.apiKey) {
    return { ok: false, error: "AI API key is not configured." };
  }

  const liveModel =
    cfg.liveModel ||
    String(process.env.AI_LIVE_MODEL ?? "").trim() ||
    "gemini-live-1";
  const isTextMode = input.mode === "text";
  const voiceName = input.voiceName || cfg.voiceName || "Aoede";
  const functionDeclarations = toGeminiFunctionDeclarations(cfg.tools ?? []);
  const systemInstruction = await resolveSystemInstructionWithMemories(
    instance,
    cfg.systemInstructions,
    input,
  );

  try {
    const ai = new GoogleGenAI({
      apiKey: cfg.apiKey,
      httpOptions: { apiVersion: "v1alpha" },
    });

    const token = await ai.authTokens.create({
      config: {
        uses: 1,
        expireTime: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
        newSessionExpireTime: new Date(Date.now() + 60 * 1000).toISOString(),
        liveConnectConstraints: {
          model: liveModel,
          config: {
            responseModalities: [Modality.AUDIO],
            ...(isTextMode
              ? { outputAudioTranscription: {} }
              : {
                  speechConfig: {
                    voiceConfig: {
                      prebuiltVoiceConfig: { voiceName },
                    },
                  },
                }),
            ...(systemInstruction
              ? { systemInstruction: { parts: [{ text: systemInstruction }] } }
              : {}),
            ...(functionDeclarations.length > 0
              ? { tools: [{ functionDeclarations }] }
              : {}),
          },
        },
        httpOptions: { apiVersion: "v1alpha" },
      },
    });

    if (!token?.name) {
      return {
        ok: false,
        error: "Could not create Gemini Live ephemeral token.",
      };
    }

    return {
      ok: true,
      token: token.name,
      model: liveModel,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Failed to create live voice token.",
    };
  }
}

/**
 * Single server request handler for ALL `XanosAI` instances.
 * Wired to `/api/xanos-ai`.
 */
export async function handleXanosAIRequest(
  request: Request,
  options?: { isAuthenticated?: boolean },
): Promise<Response> {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      any
    >;
    const id = String(body?.id ?? "").trim();
    const action = String(body?.action ?? "chat").trim().toLowerCase();

    const instance = getXanosAIRegistry().get(id);
    if (!instance) {
      return Response.json(
        { ok: false, error: `XanosAI instance "${id}" not found.` },
        { status: 404 },
      );
    }

    if (!instance.allowPublic && options?.isAuthenticated === false) {
      return Response.json(
        { ok: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const info = (body?.info ?? body) as XanosAIRoomInfo;

    if (action === "token") {
      const res = await createXanosAIToken(instance, {
        ...info,
        voiceName: body?.voiceName,
      });
      return Response.json(res, { status: res.ok ? 200 : 400 });
    }

    if (action === "tool") {
      const toolName = String(body?.toolName ?? "").trim();
      const res = await runXanosAITool(
        instance,
        toolName,
        (body?.args ?? {}) as Record<string, any>,
        info,
      );
      return Response.json(res, { status: res.ok ? 200 : 400 });
    }

    if (action === "stream") {
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          const send = (payload: Record<string, any>) => {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify(payload)}\n\n`),
            );
          };
          try {
            const finalRes = await runXanosAIStream(instance, {
              ...info,
              message: String(body?.message ?? ""),
              onChunk: (chunk) => send({ type: "chunk", text: chunk }),
            });
            send({ type: "done", result: finalRes });
          } catch (err) {
            send({
              type: "error",
              error: err instanceof Error ? err.message : "Stream error",
            });
          } finally {
            controller.close();
          }
        },
      });
      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
        },
      });
    }

    const res = await runXanosAIChat(instance, {
      ...info,
      message: String(body?.message ?? ""),
      confirmedTool: body?.confirmedTool ?? null,
    });
    return Response.json(res, { status: res.ok ? 200 : 400 });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "XanosAI serve error.",
      },
      { status: 500 },
    );
  }
}
