import { context } from "xanix";
import { Dhl } from "../events";

/** POST /api/webhooks/dhl?org=<orgId> */
export async function POST() {
  const ctx = context();
  const orgId = Number(ctx.query.get("org") ?? 0) || null;
  try {
    const body = (await ctx.body<Record<string, any>>()) ?? {};
    const shipment = body.shipments?.[0] ?? body;
    await Dhl.emit("status", {
      orgId,
      trackingNumber: shipment.shipmentTrackingNumber
        ? String(shipment.shipmentTrackingNumber)
        : body.trackingNumber
          ? String(body.trackingNumber)
          : null,
      status: String(shipment.status ?? body.status ?? ""),
      description: shipment.description ? String(shipment.description) : null,
      raw: body,
    });
    return Response.json({ ok: true, received: true });
  } catch (err) {
    console.error("[dhl-webhook]", err);
    return Response.json({ ok: false, error: "Invalid DHL webhook payload." }, { status: 400 });
  }
}
