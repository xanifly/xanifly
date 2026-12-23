import { context } from "xanix";
import { Shippo } from "../events";

/** POST /api/webhooks/shippo?org=<orgId> */
export async function POST() {
  const ctx = context();
  const orgId = Number(ctx.query.get("org") ?? 0) || null;
  try {
    const body = (await ctx.body<Record<string, any>>()) ?? {};
    const data = body.data ?? {};
    await Shippo.emit("status", {
      orgId,
      event: String(body.event ?? ""),
      carrier: data.carrier ? String(data.carrier) : null,
      trackingNumber: data.tracking_number
        ? String(data.tracking_number)
        : null,
      status: String(data.tracking_status?.status ?? body.event ?? ""),
      raw: body,
    });
    return Response.json({ ok: true, received: true });
  } catch (err) {
    console.error("[shippo-webhook]", err);
    return Response.json({ ok: false, error: "Invalid Shippo webhook payload." }, { status: 400 });
  }
}
