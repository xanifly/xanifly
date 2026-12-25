import { context } from "xanix";
import { OrganizationIntegrationModel } from "xanos";
import { corsHeaders } from "../../../../events";

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders() });
}

export async function GET() {
  const ctx = context();
  const widgetId = ctx.query.get("widget")?.trim() ?? "";
  if (!widgetId) {
    return Response.json(
      { ok: false, error: "Missing widget parameter." },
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
      { ok: false, error: "Widget not found." },
      { status: 404, headers: corsHeaders() },
    );
  }

  let cfg: Record<string, any> = {};
  if (typeof matched.config === "string" && matched.config.trim()) {
    try {
      cfg = JSON.parse(matched.config) as Record<string, any>;
    } catch {
      cfg = {};
    }
  } else if (matched.config && typeof matched.config === "object") {
    cfg = matched.config as Record<string, any>;
  }

  return Response.json(
    {
      ok: true,
      widget: {
        id: widgetId,
        name:
          (typeof matched.label === "string" && matched.label.trim()) ||
          String(cfg.name ?? "Live Chat"),
        color: String(cfg.color ?? "#0084FF"),
        welcomeMessage: String(
          cfg.welcomeMessage ?? "Hi! How can we help you today?",
        ),
      },
    },
    { headers: corsHeaders() },
  );
}
