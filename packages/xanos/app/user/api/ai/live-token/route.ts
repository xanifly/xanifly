import { GoogleGenAI, Modality, Type } from "@google/genai";
import { context } from "xanix";
import { Auth } from "@/auth/session";
import { resolveEnvAiConfig } from "@/ai/settings";
import {
  collectAppAiCatalog,
  getAiToolsForRole,
} from "@/ai/toolRegistry";
import { XANSQL_AI_GUIDE } from "@/ai/xansqlGuide";
import { buildAiDateContextPrompt } from "@/ai/dateContext";

function mapType(t: string): Type {
  if (t === "number") return Type.NUMBER;
  if (t === "boolean") return Type.BOOLEAN;
  if (t === "array") return Type.ARRAY;
  return Type.STRING;
}

/**
 * POST /api/ai/live-token
 *
 * Mints a short-lived single-use Gemini Live API ephemeral token on the server.
 * Sends only the compact universal toolset (get_schema, query, navigate,
 * action, show_card, get_workspace_info) + any custom app `ai.tools`.
 */
export async function POST() {
  const user = Auth.data();
  if (!user) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await context().body<{
      orgId?: number;
      orgName?: string;
      branchName?: string | null;
    }>();

    const envAi = resolveEnvAiConfig();
    if (!envAi.apiKey) {
      return Response.json(
        {
          ok: false,
          error: "GEMINI_API_KEY is not configured in .env on the server.",
        },
        { status: 503 },
      );
    }

    const liveModel =
      String(process.env.AI_LIVE_MODEL ?? "").trim() || "gemini-live-1";
    const orgName = String(body?.orgName ?? "Xanifly").trim();

    const userPermissions = Array.isArray(user.permissions)
      ? user.permissions
      : [];
    const catalog = collectAppAiCatalog(userPermissions);
    const modelNames = Array.from(catalog.canonicalModels.keys()).join(", ");
    const navList = Array.from(catalog.navigate.entries())
      .map(([name, info]) => `${name} (${info.item.url})`)
      .join(", ");
    const actionList = Array.from(catalog.actions.entries())
      .map(([name, info]) => {
        const params = info.item.parameters?.properties
          ? Object.keys(info.item.parameters.properties).join(", ")
          : "";
        const confirmTag = info.item.requiresConfirmation ? " [CONFIRM]" : "";
        return `${name}${params ? ` [${params}]` : ""}${confirmTag}: ${info.item.description}`;
      })
      .join("\n- ");

    const tools = getAiToolsForRole("workspace", userPermissions);
    const functionDeclarations = tools.map((t) => {
      const properties: Record<string, any> = {};
      for (const [k, v] of Object.entries(t.parameters?.properties ?? {})) {
        properties[k] = {
          type: mapType(v.type),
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

    const systemInstruction = [
      `You are the real-time voice AI assistant for the entire organization "${orgName}" inside Xanifly.`,
      "You operate across ALL apps and the WHOLE organization — NEVER say you are from 'Main Branch' or mention a branch name unless explicitly asked.",
      buildAiDateContextPrompt("Asia/Dhaka"),
      `AVAILABLE MODELS: ${modelNames}`,
      `AVAILABLE NAVIGATE NAMES: dashboard, settings, settings_branches, settings_team, settings_integrations, settings_ai_assistant, ${navList}`,
      actionList ? `AVAILABLE ACTIONS:\n- ${actionList}` : "",
      "SUMMARY TOOLS: Prefer dedicated summary tools (`orders.sales_summary`, `inventory.stock_summary`, `finance.summary`) for sales, stock/out-of-stock, and profit/balance questions — they return exact pre-computed numbers in one call.",
      "COMMUNICATION & QUEUE: Use `send_email` (requires confirm) to send emails immediately via Resend. Use `schedule_task` to save future emails, reminders, or actions in the queue using exact Asia/Dhaka ISO timestamps (`+06:00`). Use `list_tasks` / `cancel_task` to check or cancel scheduled tasks. Use `end_call` when the user asks to hang up or says goodbye.",
      XANSQL_AI_GUIDE,
      "MEMORY RULE: Remember IDs, order numbers, customer names, and results from earlier tool calls in this session so follow-ups like 'ওটা কনফার্ম করো' or 'ওনার ফোন নাম্বার বলো' work immediately.",
      "VISUAL UI RULE: Use `show_card` right above the voice bubble whenever presenting numbers (`stat`), lists (`list`), or choices the user can tap or speak (`picker`). When showing a card, DO NOT read every item aloud — just give a 1-sentence summary. DO NOT auto-navigate and NEVER ask 'আপনি কি পেজটি দেখতে চান?'. Only call `navigate` when the user explicitly asks to go to or open a page.",
      "STRICT BREVITY RULE: Speak in 1–2 SHORT sentences maximum (ideally under 15–20 words). Give the direct answer or number immediately. NEVER narrate your steps or tool calls (no 'একটু দেখছি', 'চেক করছি', 'ডাটাবেজ খুঁজছি', 'Let me check'). NO filler, NO repetition, NO long explanations, and NO unprompted suggestions or follow-up questions unless genuinely needed to complete a task.",
      "TONE RULE: Speak naturally and calmly in Bengali or English (matching the user). Start with a single short greeting ONCE: 'আসসালামু আলাইকুম স্যার, কেমন আছেন?'. After that, NEVER repeat 'স্যার' in every sentence and NEVER combine the user's name with 'স্যার'.",
    ]
      .filter(Boolean)
      .join("\n\n");

    const ai = new GoogleGenAI({
      apiKey: envAi.apiKey,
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
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: "Aoede" },
              },
            },
            systemInstruction: {
              parts: [{ text: systemInstruction }],
            },
            ...(functionDeclarations.length > 0
              ? { tools: [{ functionDeclarations }] }
              : {}),
          },
        },
        httpOptions: { apiVersion: "v1alpha" },
      },
    });

    if (!token?.name) {
      return Response.json(
        { ok: false, error: "Could not create Gemini Live ephemeral token." },
        { status: 500 },
      );
    }

    return Response.json({
      ok: true,
      token: token.name,
      model: liveModel,
      permissions: userPermissions,
    });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Failed to initialize live voice session.",
      },
      { status: 500 },
    );
  }
}
