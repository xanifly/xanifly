import { context } from "xanix";
import { Pathao, type PathaoShipmentStatus } from "../events";

function mapStatus(raw: string | undefined | null): PathaoShipmentStatus {
  const s = String(raw ?? "").toLowerCase();
  if (s.includes("partial")) return "partial_delivered";
  if (s.includes("delivered")) return "delivered";
  if (s.includes("cancel") || s.includes("failed")) return "cancelled";
  if (s.includes("return")) return "returned";
  if (s.includes("hold")) return "hold";
  if (s.includes("pending") || s.includes("created")) return "pending";
  if (
    s.includes("picked") ||
    s.includes("transit") ||
    s.includes("sorting") ||
    s.includes("assigned")
  )
    return "in_transit";
  return "unknown";
}

/**
 * POST /api/webhooks/pathao?org=<orgId>
 * Receives Pathao Courier webhook callbacks (including webhook_integration ping).
 */
export async function POST() {
  const ctx = context();
  const orgId = Number(ctx.query.get("org") ?? 0) || null;

  try {
    const body = (await ctx.body<Record<string, any>>()) ?? {};
    const eventName = String(body.event ?? body.order_status_slug ?? "");

    // Pathao sends an initial verification ping with event: "webhook_integration"
    if (eventName === "webhook_integration") {
      return Response.json(
        { ok: true, verified: true },
        { status: 202 },
      );
    }

    await Pathao.emit("status", {
      orgId,
      event: eventName,
      consignmentId: body.consignment_id ? String(body.consignment_id) : null,
      merchantOrderId: body.merchant_order_id
        ? String(body.merchant_order_id)
        : null,
      status: mapStatus(eventName || body.order_status),
      rawStatus: String(body.order_status ?? eventName),
      collectedAmount:
        body.collected_amount !== undefined
          ? Number(body.collected_amount)
          : null,
      deliveryFee:
        body.delivery_fee !== undefined ? Number(body.delivery_fee) : null,
      reason: body.reason ? String(body.reason) : null,
      raw: body,
    });

    return Response.json({ ok: true, received: true }, { status: 202 });
  } catch (err) {
    console.error("[pathao-webhook]", err);
    return Response.json(
      { ok: false, error: "Invalid Pathao webhook payload." },
      { status: 400 },
    );
  }
}
