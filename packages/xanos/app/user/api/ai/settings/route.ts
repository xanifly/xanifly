import { context } from "xanix";
import { Auth } from "@/auth/session";
import { getOrgAiSettings, saveOrgAiSettings } from "@/ai/settings";
import type { OrgAiSettings } from "@/ai/types";

export async function GET() {
  const user = Auth.data();
  if (!user) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const orgId = Number(context().query.get("orgId") ?? 0);
  if (!orgId) {
    return Response.json(
      { ok: false, error: "orgId is required." },
      { status: 400 },
    );
  }
  const settings = await getOrgAiSettings(orgId);
  const { apiKey: _ignore, ...safeSettings } = settings;
  return Response.json({ ok: true, settings: safeSettings });
}

export async function POST() {
  const user = Auth.data();
  if (!user) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = await context().body<
      Partial<OrgAiSettings> & { orgId?: number }
    >();
    const orgId = Number(body?.orgId ?? 0);
    if (!orgId) {
      return Response.json(
        { ok: false, error: "orgId is required." },
        { status: 400 },
      );
    }
    // Strip any platform-level keys if ever passed from client
    const {
      apiKey: _a,
      provider: _p,
      model: _m,
      ...orgAllowed
    } = body ?? {};
    const saved = await saveOrgAiSettings(orgId, orgAllowed, user.id);
    const { apiKey: _ignore, ...safeSettings } = saved;
    return Response.json({ ok: true, settings: safeSettings });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error:
          err instanceof Error ? err.message : "Failed to save AI settings.",
      },
      { status: 400 },
    );
  }
}
