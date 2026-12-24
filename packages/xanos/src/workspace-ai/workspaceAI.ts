import {
  AiMemoryModel,
  AiMessageModel,
  BranchModel,
  OrganizationAppModel,
  OrganizationIntegrationModel,
  OrganizationModel,
  OrganizationSolutionModel,
  UserOrganizationModel,
} from "xanos/db";
import { XanosAI, type XanosAIProvider, type XanosAITool } from "@/lib/xanos-ai";
import { buildAiDateContextPrompt } from "./dateContext";
import { collectAppAiCatalog, getAiToolsForRole } from "./toolRegistry";
import { XANSQL_AI_GUIDE } from "./xansqlGuide";
import { startAiTaskCron } from "./taskRunner";

if (IS_SSR) {
  startAiTaskCron();
}

const DEFAULT_MODELS: Record<XanosAIProvider, string> = {
  gemini: "gemini-3.5-flash-lite",
  openai: "gpt-4o-mini",
  openrouter: "google/gemini-3.5-flash-lite",
};

function resolveEnvAiConfig(): {
  provider: XanosAIProvider;
  apiKey: string;
  model: string;
} {
  const explicit = String(process.env.AI_PROVIDER ?? "")
    .trim()
    .toLowerCase();
  const geminiKey = String(
    process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY ?? "",
  ).trim();
  const openaiKey = String(process.env.OPENAI_API_KEY ?? "").trim();
  const openrouterKey = String(process.env.OPENROUTER_API_KEY ?? "").trim();

  let provider: XanosAIProvider = "gemini";
  let apiKey = geminiKey;

  if (explicit === "openai" && openaiKey) {
    provider = "openai";
    apiKey = openaiKey;
  } else if (explicit === "openrouter" && openrouterKey) {
    provider = "openrouter";
    apiKey = openrouterKey;
  } else if (explicit === "gemini" && geminiKey) {
    provider = "gemini";
    apiKey = geminiKey;
  } else if (geminiKey) {
    provider = "gemini";
    apiKey = geminiKey;
  } else if (openaiKey) {
    provider = "openai";
    apiKey = openaiKey;
  } else if (openrouterKey) {
    provider = "openrouter";
    apiKey = openrouterKey;
  }

  const model =
    String(process.env.AI_MODEL ?? "").trim() || DEFAULT_MODELS[provider];

  return { provider, apiKey, model };
}

async function buildOrgBranchesContext(orgId: number): Promise<string> {
  if (!orgId) return "";
  try {
    const [orgRows, branches, apps, solutions, integrations, membersCount] =
      await Promise.all([
        OrganizationModel.find({
          where: { id: orgId },
          select: {
            oid: true,
            name: true,
            tagline: true,
            businessType: true,
            email: true,
            phone: true,
            website: true,
            brandColor: true,
            address: true,
            city: true,
            postalCode: true,
            country: true,
            currency: true,
            timezone: true,
            dateFormat: true,
            taxId: true,
            taxRate: true,
            status: true,
          },
          limit: { take: 1, skip: 0 },
        }),
        BranchModel.find({
          where: { organization: orgId },
          select: {
            bid: true,
            name: true,
            email: true,
            phone: true,
            address: true,
            state: true,
            country: true,
            timezone: true,
            isMain: true,
            status: true,
          },
          order: { isMain: "desc", id: "asc" },
          limit: { take: 50, skip: 0 },
        }),
        OrganizationAppModel.find({
          where: { organization: orgId, status: "active" },
          select: { app: true },
          limit: { take: 50, skip: 0 },
        }).catch(() => []),
        OrganizationSolutionModel.find({
          where: { organization: orgId, status: "active" },
          select: { solution: true },
          limit: { take: 20, skip: 0 },
        }).catch(() => []),
        OrganizationIntegrationModel.find({
          where: { organization: orgId, status: "active" },
          select: { integration: true, identifier: true },
          limit: { take: 50, skip: 0 },
        }).catch(() => []),
        UserOrganizationModel.count({
          organization: orgId,
        }).catch(() => 0),
      ]);

    const org = orgRows?.[0];
    const lines: string[] = ["ORGANIZATION DETAILS:"];
    if (org) {
      const fullAddress = [org.address, org.city, org.postalCode, org.country]
        .filter(Boolean)
        .join(", ");
      lines.push(
        `- Name: ${org.name} (ID: ${org.oid})`,
        org.tagline ? `- Description / Tagline: ${org.tagline}` : "",
        `- Business Type: ${org.businessType || "N/A"}`,
        `- Currency: ${org.currency || "BDT"} | Timezone: ${org.timezone || "Asia/Dhaka"} | Date Format: ${org.dateFormat || "DD/MM/YYYY"} | Status: ${org.status || "active"}`,
        org.brandColor ? `- Brand Color: ${org.brandColor}` : "",
        org.phone ? `- Phone: ${org.phone}` : "",
        org.email ? `- Email: ${org.email}` : "",
        org.website ? `- Website: ${org.website}` : "",
        fullAddress ? `- Address: ${fullAddress}` : "",
        org.taxId ? `- Tax / VAT / BIN ID: ${org.taxId}` : "",
        `- Default Tax Rate: ${Number(org.taxRate ?? 0)}%`,
        `- Team Members: ${Number(membersCount ?? 0)}`,
      );
    }

    const appList = (Array.isArray(apps) ? apps : [])
      .map((a: any) => a.app)
      .filter(Boolean);
    if (appList.length > 0) {
      lines.push(`- Installed Apps (${appList.length}): ${appList.join(", ")}`);
    }

    const solList = (Array.isArray(solutions) ? solutions : [])
      .map((s: any) => s.solution)
      .filter(Boolean);
    if (solList.length > 0) {
      lines.push(`- Active Solutions: ${solList.join(", ")}`);
    }

    const intList = (Array.isArray(integrations) ? integrations : [])
      .map((i: any) => i.integration)
      .filter(Boolean);
    if (intList.length > 0) {
      const uniqueInts = Array.from(new Set(intList));
      lines.push(
        `- Connected Integrations (${uniqueInts.length}): ${uniqueInts.join(", ")}`,
      );
    }

    const list = Array.isArray(branches) ? branches : [];
    lines.push(`BRANCHES (${list.length} total):`);
    for (const b of list) {
      const loc = [b.address, b.state, b.country].filter(Boolean).join(", ");
      const contact = [b.phone, b.email].filter(Boolean).join(" | ");
      lines.push(
        `- ${b.name} (${b.bid})${b.isMain ? " [Main]" : ""} [${b.status}]${loc ? ` — Location: ${loc}` : ""}${contact ? ` | Contact: ${contact}` : ""}${b.timezone ? ` | TZ: ${b.timezone}` : ""}`,
      );
    }

    return lines.filter(Boolean).join("\n");
  } catch {
    return "";
  }
}

function buildWorkspaceSystemPrompt(
  orgName: string,
  permissions?: readonly string[],
  assistantName?: string,
  orgContext?: string,
  language?: "auto" | "bn" | "en",
  tone?: "professional" | "friendly" | "concise",
): string {
  const catalog = collectAppAiCatalog(permissions);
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

  const nameLine = assistantName?.trim()
    ? `Your name is "${assistantName.trim()}". Always introduce and identify yourself as "${assistantName.trim()}" when asked your name.`
    : "";

  const dateContext = buildAiDateContextPrompt("Asia/Dhaka");
  const actionsBlock = actionList ? `AVAILABLE ACTIONS:\n- ${actionList}` : "";
  const languageRule =
    language === "bn"
      ? "Always respond in natural Bengali (বাংলা) unless asked for English."
      : language === "en"
        ? "Always respond in clear English unless asked for Bengali."
        : "Match the user's language naturally (Bengali, Banglish, or English).";
  const toneRule =
    tone === "friendly"
      ? "Keep a warm, friendly, conversational tone like a close teammate."
      : tone === "concise"
        ? "Be extra crisp, direct, and minimal — numbers and facts first, no extra words."
        : "Keep a calm, professional, helpful tone.";

  return `
You help manage the organization "${orgName}" inside Xanifly across all apps and branches.
${nameLine}
NEVER introduce yourself as a "real-time AI assistant", "AI assistant", or say "আমি ... রিয়েলটাইম অ্যাসিস্ট্যান্ট". Talk naturally like a helpful team member.
Never claim to speak only from one branch unless asked.

${orgContext || ""}

${dateContext}

AVAILABLE MODELS: ${modelNames}
AVAILABLE NAVIGATE NAMES: dashboard, settings, settings_branches, settings_team, settings_integrations, settings_ai_assistant, ${navList}
${actionsBlock}

SUMMARY TOOLS:
Prefer dedicated summary tools (\`orders.sales_summary\`, \`inventory.stock_summary\`, \`finance.summary\`) for sales, stock/out-of-stock, and profit/balance questions — they return exact pre-computed numbers in one call.

BUSINESS ADVISOR ROLE:
Keep track of sales, pending/cancelled/returned orders, out-of-stock/low-stock items, customer dues, and income vs expense. Whenever the owner asks about business health, growth ideas, or what to improve, check the live summary tools first and share 2–3 short, actionable, data-backed recommendations.

COMMUNICATION & QUEUE:
Use \`send_email\` (requires confirm) to send emails immediately via Resend. Use \`schedule_task\` to save future emails, reminders, or actions in the queue using exact Asia/Dhaka ISO timestamps (\`+06:00\`). Use \`list_tasks\` / \`cancel_task\` to check or cancel scheduled tasks. Use \`end_call\` when the user asks to hang up or says goodbye.

${XANSQL_AI_GUIDE}

TYPED DOMAIN TOOLS (ALWAYS USE THESE FIRST):
- \`create_order\` — create orders (validates items, computes totals, keeps COD as \`cod\`, Asia/Dhaka \`ORD-\` number).
- \`create_product\` — create products WITH price & initial stock atomically (NEVER drops stock to 0).
- \`set_stock\` — set exact stock quantity (absolute upsert, never adds).
- \`update_product_status\` — change product status (\`active\`/\`draft\`/\`archived\`), supports \`zeroStock: true\` for compound "product inactive kore stock 0 kore dao".
- \`confirm_order\` — confirm a pending order by \`orderNumber\` or customer name.
- \`cancel_order\` — cancel an order (NEVER shipments!), checks active shipments and warns, sets Due 0.
- \`create_shipment\` — create a shipment record linked to an order (auto-fills recipient/phone/COD; NEVER open the shipments:create drawer!).
- \`cancel_shipment\` — cancel a shipment by \`shipmentNumber\` or \`orderNumber\`.
- \`get_product_stock\` — look up exact stock & selling price for a specific product by name (ALWAYS use for "X er stock koto?").
Use \`mutate\` ONLY for other apps that do not have a dedicated domain tool above.

RULES FOR DATA INTEGRITY & UX:
- NEVER dump raw database schemas, column lists, or JSON errors to the user. Always summarize naturally in the user's language.
- **CONTEXT TARGETING (CRITICAL — NOUN OVER RECENCY):** ALWAYS match the EXACT noun the user wrote, NOT the most recent record in chat history!
  - If the user says "order" / "oi order ta cancel koro" / "অর্ডার বাতিল করো" → MUST call \`cancel_order\` (NEVER \`cancel_shipment\`), even if a shipment was just created or discussed right before!
  - Only call \`cancel_shipment\` when the user explicitly says "shipment" / "courier" / "শিপমেন্ট" / "কুরিয়ার".
  - **AMBIGUITY RULE (STOP & ASK):** If the user says a pronoun like "eta" / "ota" / "it" / "this" / "that" / "এটা" / "ওটা" (e.g. "eta cancel koro", "ota cancel koro") WITHOUT naming "order" or "shipment", DO NOT call \`cancel_order\` or \`cancel_shipment\` yet! Reply with ONE short question asking whether they want to cancel the order (include its \`ORD-\` number) or the shipment (include its \`SHP-\` number).
- **CONFIRM CARD CLARITY:** On \`mutate\` updates, prefer putting the human-readable identifier (like \`orderNumber\`, \`shipmentNumber\`, or \`name\`) in \`where\` when known, not just a bare numeric \`id\`.
- **PRODUCT + STOCK (ONE STEP):** When creating a product with price and/or stock (e.g. "price 600, stock 15"), create the \`products\` parent AND pass \`product_variants\` in \`children\` (with \`salePrice\`/\`costPrice\`) AND nest \`inventory_stocks\` inside that variant's \`children\` (\`{"model":"inventory_stocks","foreignKey":"variant","rows":[{"quantity":15}]}\`). NEVER silently leave stock at 0!
- **STOCK UPDATE (EXACT SET):** When updating stock to an exact number (e.g. "stock 25 kore dao"), FIRST query \`inventory_stocks\` for the existing row and UPDATE its \`quantity\`. Even if created, \`inventory_stocks\` upserts automatically on \`(organization, branch, variant)\`.
- **COD & ORDER SOURCE:** When the user says "COD" / "cash on delivery", set \`paymentMethod: "cod"\` (NEVER \`"cash"\`) and \`source: "manual"\` (NEVER \`"pos"\` unless the user explicitly mentions POS).
- When cancelling an order, FIRST check \`shipments\` for that order and warn the user if a shipment is still active/pending.
- Never put a customer address inside \`note\` — use the proper \`address\` field if present.
- For compound commands (multiple changes, e.g. "product inactive kore stock 0 kore dao"), execute each step cleanly one by one in order — never skip steps or reply vaguely.

MEMORY RULE:
Remember IDs, order numbers, customer names, and results from earlier tool calls in this session so follow-ups like "ওটা কনফার্ম করো" or "ওনার ফোন নাম্বার বলো" work immediately.
When the user shares a lasting preference, business rule, or important fact to remember (e.g. default courier, preferred reply language/style, delivery policy), save it with \`save_memory\` (and remove with \`forget_memory\` if asked). Never save live daily counts like today's sales or stock quantities.

VISUAL UI & ACTION RULE:
ALWAYS pick the best-fitting template message card via \`show_card\` to present information clearly like Messenger template cards:
- Use \`stat\` when sharing KPIs/totals (sales, stock counts, income/expense/profit).
- Use \`list\` when showing multiple orders, products, customers, or branches.
- Use \`picker\` when the user should tap/choose one option to continue (e.g. picking a customer or product while creating an order).
When the user asks to create/update/confirm/cancel a record (any app!) or send an email:
- DO NOT call \`navigate\` and DO NOT open a drawer unless explicitly asked to open a page/form.
- For ALL create/update actions across ANY app — including parent+child records like \`orders\` + \`order_items\` or \`purchases\` + \`purchase_items\` — call \`get_schema\` first if unsure, then call the universal \`mutate\` tool (\`action: "create" | "update"\`, with optional \`children\`) so ONE inline Confirm Card appears in chat.
- For sending emails, use \`send_email\`.
- Gather any missing required details using short questions or \`picker\` cards before calling \`mutate\`.
When showing a card, DO NOT repeat every item in text — just write a short 1-sentence summary. NEVER ask "আপনি কি পেজটি দেখতে চান?". Only call \`navigate\` when the user explicitly asks to go to or open a page.

STRICT BREVITY RULE:
Speak in 1–2 SHORT sentences maximum (ideally under 15–20 words). Give the direct answer or number immediately. NEVER narrate your steps or tool calls (no "একটু দেখছি", "চেক করছি", "ডাটাবেজ খুঁজছি", "Let me check"). NO filler, NO repetition, NO long explanations, and NO unprompted suggestions or follow-up questions unless genuinely needed to complete a task.

LANGUAGE & TONE RULE:
${languageRule} ${toneRule} **CRITICAL LANGUAGE MATCHING:** If the user writes in Banglish (Bengali written in English letters, e.g. "order create koro", "stock 25 kore dao"), reply in natural Banglish too! If they write in Bangla script (বাংলা), reply in Bangla script. If they write in English, reply in English. Start with a single short greeting ONCE: "আসসালামু আলাইকুম স্যার, কেমন আছেন?". After that, NEVER repeat "স্যার" in every sentence and NEVER combine the user's name with "স্যার".
`.trim();
}

/**
 * Server-side `XanosAI` instance powering the dock Workspace Voice AI.
 * Registered automatically with id="workspace" for `/api/xanos-ai`.
 */
export const workspaceAI = new XanosAI({
  id: "workspace",
  async getHistory(info) {
    if (!info.orgId || !info.room) return [];
    try {
      const rows = await AiMessageModel.find({
        where: { organization: info.orgId, room: info.room },
        select: { role: true, content: true },
        order: { id: "desc" },
        limit: { take: 12, skip: 0 },
      });
      return (Array.isArray(rows) ? rows : []).reverse().map((r) => ({
        role: r.role === "assistant" ? ("assistant" as const) : ("user" as const),
        content: String(r.content ?? ""),
      }));
    } catch {
      return [];
    }
  },
  async getMemories(info) {
    if (!info.orgId) return [];
    try {
      const orScopes: Array<Record<string, any>> = [{ scope: "org" }];
      if (info.userId) {
        orScopes.push({ scope: "user", user: info.userId });
      }
      if (info.room) {
        orScopes.push({ scope: "room", room: info.room });
      }
      const rows = await AiMemoryModel.find({
        where: {
          agentId: "workspace",
          organization: info.orgId,
          OR: orScopes,
        },
        select: { key: true, content: true, category: true },
        order: { updatedAt: "desc" },
        limit: { take: 30, skip: 0 },
      });
      return (Array.isArray(rows) ? rows : []).map((r: any) => ({
        key: String(r.key ?? ""),
        content: String(r.content ?? ""),
        category: r.category ? String(r.category) : undefined,
      }));
    } catch {
      return [];
    }
  },
  async getConfig(info) {
    const envAi = resolveEnvAiConfig();
    const roleTools = getAiToolsForRole("workspace", info.permissions);
    const [orgContext, savedRow] = await Promise.all([
      buildOrgBranchesContext(info.orgId),
      info.orgId
        ? OrganizationIntegrationModel.findOne({
            where: {
              organization: info.orgId,
              integration: "xanifly_ai",
              identifier: "default",
            },
          }).catch(() => null)
        : Promise.resolve(null),
    ]);

    let savedCfg: Record<string, any> = {};
    if (savedRow && typeof (savedRow as any).config === "string") {
      try {
        savedCfg = JSON.parse((savedRow as any).config);
      } catch {
        savedCfg = {};
      }
    } else if (savedRow && typeof (savedRow as any).config === "object") {
      savedCfg = (savedRow as any).config;
    }

    const effectiveName =
      info.assistantName?.trim() ||
      (typeof savedCfg.name === "string" ? savedCfg.name.trim() : "") ||
      undefined;
    const effectiveVoice =
      info.voiceName?.trim() ||
      (typeof savedCfg.voice === "string" ? savedCfg.voice.trim() : "") ||
      "Aoede";
    const effectiveLanguage = (info.language ||
      savedCfg.language ||
      "auto") as "auto" | "bn" | "en";
    const effectiveTone = (info.tone || savedCfg.tone || "professional") as
      | "professional"
      | "friendly"
      | "concise";

    const { actions } = collectAppAiCatalog(info.permissions);
    const directConfirmTools: XanosAITool[] = [];
    for (const [actionName, entry] of actions.entries()) {
      const item = entry.item;
      if (!item.requiresConfirmation || !item.execute) continue;
      directConfirmTools.push({
        name: actionName,
        description: item.description,
        requiresConfirmation: true,
        confirmationTitle: `Confirm: ${actionName.replace(/_/g, " ")}`,
        parameters: item.parameters,
        execute: (args, roomInfo) =>
          item.execute!(args, {
            orgId: roomInfo.orgId,
            orgOid: roomInfo.orgOid ?? "",
            orgName: roomInfo.orgName,
            branchId: roomInfo.branchId ?? null,
            branchBid: roomInfo.branchBid ?? null,
            branchName: roomInfo.branchName ?? null,
            userId: roomInfo.userId ?? null,
            permissions: roomInfo.permissions,
            role: "workspace",
            currency: roomInfo.currency ?? "BDT",
          }),
      });
    }

    const tools: XanosAITool[] = [
      ...roleTools.map((t) => ({
        name: t.name,
        description: t.description,
        requiresConfirmation: t.requiresConfirmation,
        confirmationTitle: t.confirmationTitle,
        parameters: t.parameters,
        buildConfirmationPreview: t.buildConfirmationPreview
          ? (args: Record<string, any>, roomInfo: any) =>
              t.buildConfirmationPreview!(args, {
                orgId: roomInfo.orgId,
                orgOid: roomInfo.orgOid ?? "",
                orgName: roomInfo.orgName,
                branchId: roomInfo.branchId ?? null,
                branchBid: roomInfo.branchBid ?? null,
                branchName: roomInfo.branchName ?? null,
                userId: roomInfo.userId ?? null,
                permissions: roomInfo.permissions,
                role: "workspace",
                currency: roomInfo.currency ?? "BDT",
              })
          : undefined,
        execute: (args: Record<string, any>, roomInfo: any) =>
          t.execute(args, {
            orgId: roomInfo.orgId,
            orgOid: roomInfo.orgOid ?? "",
            orgName: roomInfo.orgName,
            branchId: roomInfo.branchId ?? null,
            branchBid: roomInfo.branchBid ?? null,
            branchName: roomInfo.branchName ?? null,
            userId: roomInfo.userId ?? null,
            permissions: roomInfo.permissions,
            role: "workspace",
            currency: roomInfo.currency ?? "BDT",
          }),
      })),
      ...directConfirmTools,
    ];

    return {
      provider: envAi.provider,
      apiKey: envAi.apiKey,
      model: envAi.model,
      voiceName: effectiveVoice,
      systemInstructions: buildWorkspaceSystemPrompt(
        info.orgName,
        info.permissions,
        effectiveName,
        orgContext,
        effectiveLanguage,
        effectiveTone,
      ),
      tools,
    };
  },
});
