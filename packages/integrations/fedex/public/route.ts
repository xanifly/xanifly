import { context } from "xanix";
import { Fedex } from "../events";

/** POST /api/webhooks/fedex?org=<orgId> */
export async function POST() {
  const ctx = context();
  const orgId = Number(ctx.query.get("org") ?? 0) || null;
  try {
    const body = (await ctx.body<Record<string, any>>()) ?? {};
    await Fedex.emit("status", {
      orgId,
      trackingNumber: body.trackingNumber
        ? String(body.trackingNumber)
        : body.trackingInfo?.trackingNumber
          ? String(body.trackingInfo.trackingNumber)
          : null,
      status: String(body.eventType ?? body.status ?? ""),
      raw: body,
    });
    return Response.json({ ok: true, received: true });
  } catch (err) {
    console.error("[fedex-webhook]", err);
    return Response.json({ ok: false, error: "Invalid FedEx webhook payload." }, { status: 400 });
  }
}
