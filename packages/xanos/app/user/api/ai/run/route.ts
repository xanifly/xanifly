import { context } from "xanix";
import { Auth } from "@/auth/session";
import { runAiAgent } from "@/ai/engine";
import { getOrgAiSettings, resolveEnvAiConfig } from "@/ai/settings";
import type { AiRole } from "@/ai/types";

export async function POST() {
  const user = Auth.data();
  if (!user) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await context().body<{
      orgId?: number;
      orgOid?: string;
      orgName?: string;
      branchId?: number | null;
      branchBid?: string | null;
      branchName?: string | null;
      currency?: string;
      role?: AiRole;
      prompt?: string;
      confirmedTool?: { name: string; args: Record<string, any> } | null;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const prompt = String(body?.prompt ?? "").trim();
    const role: AiRole = body?.role === "customer" ? "customer" : "workspace";

    if (!orgId || (!prompt && !body?.confirmedTool)) {
      return Response.json(
        { ok: false, error: "orgId and prompt are required." },
        { status: 400 },
      );
    }

    const settings = await getOrgAiSettings(orgId, body?.orgName || "Xanifly");
    if (!settings.enabled) {
      return Response.json({
        ok: false,
        reply: "AI Assistant এখন বন্ধ আছে। Settings → AI Assistant থেকে চালু করুন।",
        error: "AI is disabled.",
      });
    }

    const envAi = resolveEnvAiConfig();
    if (!envAi.apiKey && !body?.confirmedTool) {
      return Response.json(
        {
          ok: false,
          reply:
            "সার্ভারে AI API Key সেট করা নেই। .env ফাইলে GEMINI_API_KEY অথবা OPENAI_API_KEY যোগ করুন।",
          error: "Missing platform AI API key in .env.",
        },
        { status: 503 },
      );
    }

    const res = await runAiAgent({
      provider: envAi.provider,
      apiKey: envAi.apiKey,
      model: envAi.model,
      role,
      prompt,
      language: settings.language,
      systemInstructions:
        role === "customer" ? settings.instructions : undefined,
      context: {
        orgId,
        orgOid: String(body?.orgOid ?? ""),
        orgName: String(body?.orgName ?? "Xanifly"),
        branchId: body?.branchId ?? null,
        branchBid: body?.branchBid ?? null,
        branchName: body?.branchName ?? null,
        userId: user.id,
        role,
        currency: body?.currency ?? "BDT",
      },
      confirmedTool: body?.confirmedTool ?? null,
    });

    return Response.json(res, { status: res.ok ? 200 : 400 });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        reply:
          err instanceof Error ? err.message : "Could not process AI request.",
        error:
          err instanceof Error ? err.message : "Could not process AI request.",
      },
      { status: 500 },
    );
  }
}
