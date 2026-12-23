import { context } from "xanix";
import { Easypost } from "../events";

/** POST /api/webhooks/easypost?org=<orgId> */
export async function POST() {
  const ctx = context();
  const orgId = Number(ctx.query.get("org") ?? 0) || null;
  try {
    const body = (await ctx.body<Record<string, any>>()) ?? {};
    const result = body.result ?? {};
    await Easypost.emit("status", {
      orgId,
      eventId: String(body.id ?? ""),
      description: String(body.description ?? ""),
      carrier: result.carrier ? String(result.carrier) : null,
      trackingCode: result.tracking_code ? String(result.tracking_code) : null,
      status: String(result.status ?? body.description ?? ""),
      raw: body,
    });
    return Response.json({ ok: true, received: true });
  } catch (err) {
    console.error("[easypost-webhook]", err);
    return Response.json({ ok: false, error: "Invalid EasyPost webhook payload." }, { status: 400 });
  }
}
