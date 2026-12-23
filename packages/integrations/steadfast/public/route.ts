import { context } from "xanix";
import { Steadfast, type CourierShipmentStatus } from "../events";

function mapStatus(raw: string | undefined | null): CourierShipmentStatus {
  const s = String(raw ?? "").toLowerCase();
  if (s.includes("partial")) return "partial_delivered";
  if (s.includes("delivered")) return "delivered";
  if (s.includes("cancel")) return "cancelled";
  if (s.includes("return")) return "returned";
  if (s.includes("hold")) return "hold";
  if (s.includes("pending") || s.includes("review")) return "pending";
  if (s.includes("transit") || s.includes("picked") || s.includes("dispatched"))
    return "in_transit";
  return "unknown";
}

/**
 * POST /api/webhooks/steadfast?org=<orgId>
 * Receives Steadfast Courier delivery_status & tracking_update webhooks.
 */
export async function POST() {
  const ctx = context();
  const orgId = Number(ctx.query.get("org") ?? 0) || null;

  try {
    const body = (await ctx.body<Record<string, any>>()) ?? {};
    const rawStatus = String(body.status ?? body.notification_type ?? "");

    await Steadfast.emit("status", {
      orgId,
      notificationType: String(body.notification_type ?? "delivery_status"),
      consignmentId: body.consignment_id ? String(body.consignment_id) : null,
      invoice: body.invoice ? String(body.invoice) : null,
      trackingCode: body.tracking_code ? String(body.tracking_code) : null,
      status: mapStatus(rawStatus),
      rawStatus,
      codAmount:
        body.cod_amount !== undefined ? Number(body.cod_amount) : null,
      deliveryCharge:
        body.delivery_charge !== undefined
          ? Number(body.delivery_charge)
          : null,
      message: body.tracking_message ? String(body.tracking_message) : null,
      raw: body,
    });

    return Response.json({
      status: "success",
      message: "Webhook received successfully.",
    });
  } catch (err) {
    console.error("[steadfast-webhook]", err);
    return Response.json(
      { status: "error", message: "Invalid Steadfast webhook payload." },
      { status: 400 },
    );
  }
}
