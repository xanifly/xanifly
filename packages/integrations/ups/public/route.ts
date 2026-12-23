import { context } from "xanix";
import { Ups } from "../events";

/** POST /api/webhooks/ups?org=<orgId> */
export async function POST() {
  const ctx = context();
  const orgId = Number(ctx.query.get("org") ?? 0) || null;
  try {
    const body = (await ctx.body<Record<string, any>>()) ?? {};
    await Ups.emit("status", {
      orgId,
      trackingNumber: body.trackingNumber
        ? String(body.trackingNumber)
        : body.inquiryNumber
          ? String(body.inquiryNumber)
          : null,
      status: String(body.activityStatus?.description ?? body.status ?? ""),
      raw: body,
    });
    return Response.json({ ok: true, received: true });
  } catch (err) {
    console.error("[ups-webhook]", err);
    return Response.json({ ok: false, error: "Invalid UPS webhook payload." }, { status: 400 });
  }
}
