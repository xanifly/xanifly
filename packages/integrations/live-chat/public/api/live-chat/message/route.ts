import { context } from "xanix";
import { OrganizationIntegrationModel, extractRelationId } from "xanos";
import { LiveChat, corsHeaders, getLiveChatReplies } from "../../../../events";

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders() });
}

export async function GET() {
  const ctx = context();
  const widgetId = ctx.query.get("widget")?.trim() ?? "";
  const visitorId = ctx.query.get("visitor")?.trim() ?? "";
  if (!widgetId || !visitorId) {
    return Response.json(
      { ok: true, messages: [] },
      { headers: corsHeaders() },
    );
  }
  return Response.json(
    { ok: true, messages: getLiveChatReplies(widgetId, visitorId) },
    { headers: corsHeaders() },
  );
}

export async function POST() {
  const ctx = context();
  try {
    const body = await ctx.body<{
      widgetId?: string;
      visitorId?: string;
      visitorName?: string;
      visitorEmail?: string;
      text?: string;
    }>();

    const widgetId = String(body?.widgetId ?? "").trim();
    const visitorId = String(body?.visitorId ?? "").trim();
    const text = String(body?.text ?? "").trim();
    if (!widgetId || !visitorId || !text) {
      return Response.json(
        { ok: false, error: "widgetId, visitorId, and text are required." },
        { status: 400, headers: corsHeaders() },
      );
    }

    const matched: any = await OrganizationIntegrationModel.findOne({
      where: {
        integration: "live_chat",
        identifier: widgetId,
        status: "active",
      },
    });
    if (!matched) {
      return Response.json(
        { ok: false, error: "Live Chat widget is inactive or not found." },
        { status: 404, headers: corsHeaders() },
      );
    }

    const orgId = extractRelationId(matched.organization);
    const rawBranchId = extractRelationId(matched.branch);
    const branchId = rawBranchId > 0 ? rawBranchId : null;
    const integrationId = Number(matched.id);
    const widgetName =
      (typeof matched.label === "string" && matched.label.trim()) || "Web Chat";
    const visitorName =
      String(body?.visitorName ?? "").trim() ||
      `Visitor ${visitorId.slice(-4).toUpperCase()}`;

    await LiveChat.emit("message", {
      orgId,
      branchId,
      integrationId,
      widgetId,
      widgetName,
      visitorId,
      visitorName,
      visitorEmail: body?.visitorEmail ? String(body.visitorEmail).trim() : null,
      text,
      timestamp: Date.now(),
    });

    return Response.json({ ok: true }, { headers: corsHeaders() });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to send message.",
      },
      { status: 400, headers: corsHeaders() },
    );
  }
}
