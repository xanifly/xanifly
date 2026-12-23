import { context } from "xanix";
import { Ecourier, type EcourierShipmentStatus } from "../events";

function mapStatus(raw: string | undefined | null): EcourierShipmentStatus {
  const s = String(raw ?? "").toLowerCase();
  if (s.includes("delivered")) return "delivered";
  if (s.includes("cancel")) return "cancelled";
  if (s.includes("return")) return "returned";
  if (s.includes("hold")) return "hold";
  if (s.includes("pending") || s.includes("place")) return "pending";
  if (s.includes("transit") || s.includes("pick") || s.includes("hub"))
    return "in_transit";
  return "unknown";
}

/**
 * POST /api/webhooks/ecourier?org=<orgId>
 * Receives eCourier tracking status callbacks.
 */
export async function POST() {
  const ctx = context();
  const orgId = Number(ctx.query.get("org") ?? 0) || null;

  try {
    const body = (await ctx.body<Record<string, any>>()) ?? {};
    const rawStatus = String(body.status ?? body.parcel_status ?? "");

    await Ecourier.emit("status", {
      orgId,
      ecr: body.ecr ? String(body.ecr) : body.tracking_no ? String(body.tracking_no) : null,
      productId: body.product_id ? String(body.product_id) : null,
      status: mapStatus(rawStatus),
      rawStatus,
      comment: body.comment ? String(body.comment) : null,
      raw: body,
    });

    return Response.json({ ok: true, received: true });
  } catch (err) {
    console.error("[ecourier-webhook]", err);
    return Response.json(
      { ok: false, error: "Invalid eCourier webhook payload." },
      { status: 400 },
    );
  }
}
