import { GoogleGenAI, Type } from "@google/genai";
import type {
  AiPendingConfirmation,
  AiProvider,
  AiRole,
  AiRunResponse,
  AiToolAction,
  AiToolContext,
} from "./types";
import { findAiTool, getAiToolsForRole } from "./toolRegistry";
import { buildAiDateContextPrompt } from "./dateContext";

export const DEFAULT_AI_MODELS: Record<AiProvider, string> = {
  gemini: "gemini-3.5-flash",
  openai: "gpt-4o-mini",
  openrouter: "google/gemini-3.5-flash",
};

interface RunAiInput {
  provider: AiProvider;
  apiKey: string;
  model?: string;
  role: AiRole;
  prompt: string;
  systemInstructions?: string;
  language?: "auto" | "en" | "bn";
  history?: Array<{ role: "user" | "assistant"; content: string }>;
  context: AiToolContext;
  /** Tool call name already confirmed by the user. */
  confirmedTool?: { name: string; args: Record<string, any> } | null;
}

function buildSystemPrompt(input: RunAiInput): string {
  const roleLine =
    input.role === "workspace"
      ? `You are the Workspace Operator AI for the entire organization "${input.context.orgName}" inside Xanifly. Never say you are from "Main Branch" or mention a branch name unless the user explicitly asks about a branch. You can open any page/sub-page, open creation drawers, and help run business operations across all apps.`
      : `You are the Customer Support AI Agent for "${input.context.orgName}". You help external customers politely with product info, pricing, stock, and order tracking. Never disclose private business totals, profit, staff data, or other customers' info.`;

  const langLine =
    input.language === "bn"
      ? "Reply in 1–2 short sentences max in natural Bengali (বাংলা). Be direct, no filler."
      : input.language === "en"
        ? "Reply in 1–2 short sentences max in clear English. Be direct, no filler."
        : "Match the user's language (Bengali / Banglish or English). Reply in 1–2 short sentences max. Be direct, no filler.";

  return [
    roleLine,
    buildAiDateContextPrompt("Asia/Dhaka"),
    langLine,
    "Use the available tools whenever the user asks to open a page, filter a list, inspect data, or perform an action.",
    input.systemInstructions?.trim() || "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

function mapGeminiParamType(t: string): Type {
  if (t === "number") return Type.NUMBER;
  if (t === "boolean") return Type.BOOLEAN;
  if (t === "array") return Type.ARRAY;
  return Type.STRING;
}

async function callGemini(
  apiKey: string,
  model: string,
  systemPrompt: string,
  userPrompt: string,
  tools: ReturnType<typeof getAiToolsForRole>,
): Promise<
  | {
      ok: true;
      text: string;
      toolCalls: Array<{ name: string; args: Record<string, any> }>;
    }
  | { ok: false; error: string }
> {
  try {
    const ai = new GoogleGenAI({ apiKey });
    const functionDeclarations = tools.map((t) => {
      const properties: Record<string, any> = {};
      for (const [k, v] of Object.entries(t.parameters?.properties ?? {})) {
        properties[k] = {
          type: mapGeminiParamType(v.type),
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

    const response = await ai.models.generateContent({
      model,
      contents: userPrompt,
      config: {
        systemInstruction: systemPrompt,
        ...(functionDeclarations.length > 0
          ? { tools: [{ functionDeclarations }] }
          : {}),
      },
    });

    const text = typeof response.text === "string" ? response.text.trim() : "";
    const toolCalls = (response.functionCalls ?? [])
      .filter((fc) => Boolean(fc?.name))
      .map((fc) => ({
        name: String(fc.name).replace(/__/g, "."),
        args: (fc.args ?? {}) as Record<string, any>,
      }));

    return { ok: true, text, toolCalls };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not reach Gemini API.",
    };
  }
}

async function callOpenAiCompatible(
  baseUrl: string,
  apiKey: string,
  model: string,
  systemPrompt: string,
  userPrompt: string,
  tools: ReturnType<typeof getAiToolsForRole>,
): Promise<
  | {
      ok: true;
      text: string;
      toolCalls: Array<{ name: string; args: Record<string, any> }>;
    }
  | { ok: false; error: string }
> {
  const body: Record<string, any> = {
    model,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
  };

  if (tools.length > 0) {
    body.tools = tools.map((t) => ({
      type: "function",
      function: {
        name: t.name.replace(/\./g, "__"),
        description: t.description,
        parameters: t.parameters ?? { type: "object", properties: {} },
      },
    }));
  }

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, any>;
    if (!res.ok) {
      return {
        ok: false,
        error: json?.error?.message || `AI API error (${res.status}).`,
      };
    }
    const msg = json?.choices?.[0]?.message ?? {};
    const toolCalls: Array<{ name: string; args: Record<string, any> }> = [];
    for (const tc of msg.tool_calls ?? []) {
      const fnName = tc?.function?.name;
      if (!fnName) continue;
      let parsedArgs: Record<string, any> = {};
      try {
        parsedArgs = tc.function.arguments
          ? (JSON.parse(tc.function.arguments) as Record<string, any>)
          : {};
      } catch {
        parsedArgs = {};
      }
      toolCalls.push({
        name: String(fnName).replace(/__/g, "."),
        args: parsedArgs,
      });
    }
    return {
      ok: true,
      text: typeof msg.content === "string" ? msg.content.trim() : "",
      toolCalls,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not reach AI API.",
    };
  }
}

export async function runAiAgent(input: RunAiInput): Promise<AiRunResponse> {
  // 1. If user just confirmed a gated tool action, execute it directly
  if (input.confirmedTool) {
    const tool = findAiTool(input.confirmedTool.name, input.role);
    if (!tool) {
      return {
        ok: false,
        reply: "এই টুলটি আর পাওয়া যাচ্ছে না বা আপনার অনুমতি নেই।",
        error: "Tool not found or not permitted.",
      };
    }
    const result = await tool.execute(input.confirmedTool.args, input.context);
    return {
      ok: result.ok,
      reply: result.message,
      actions: result.action ? [result.action] : [],
      usedTools: [tool.name],
    };
  }

  if (!input.apiKey.trim()) {
    return {
      ok: false,
      reply:
        "AI API Key সেট করা নেই। Settings → AI Assistant পেজে গিয়ে Gemini / OpenAI API Key যোগ করুন।",
      error: "Missing AI API key.",
    };
  }

  const tools = getAiToolsForRole(input.role);
  const model = input.model?.trim() || DEFAULT_AI_MODELS[input.provider];
  const systemPrompt = buildSystemPrompt(input);

  const llmRes =
    input.provider === "gemini"
      ? await callGemini(input.apiKey, model, systemPrompt, input.prompt, tools)
      : await callOpenAiCompatible(
          input.provider === "openrouter"
            ? "https://openrouter.ai/api/v1"
            : "https://api.openai.com/v1",
          input.apiKey,
          model,
          systemPrompt,
          input.prompt,
          tools,
        );

  if (!llmRes.ok) {
    return { ok: false, reply: llmRes.error, error: llmRes.error };
  }

  const actions: AiToolAction[] = [];
  const usedTools: string[] = [];
  const toolMessages: string[] = [];
  let pendingConfirmation: AiPendingConfirmation | null = null;

  for (const call of llmRes.toolCalls) {
    const tool = findAiTool(call.name, input.role);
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

    const result = await tool.execute(call.args, input.context);
    usedTools.push(tool.name);
    if (result.message) toolMessages.push(result.message);
    if (result.action) actions.push(result.action);
  }

  const reply =
    llmRes.text ||
    (pendingConfirmation
      ? "এই কাজটি করার আগে আপনার কনফার্মেশন দরকার।"
      : toolMessages.join(" ")) ||
    "কাজটি সম্পন্ন হয়েছে।";

  return {
    ok: true,
    reply,
    actions,
    usedTools,
    pendingConfirmation,
  };
}
