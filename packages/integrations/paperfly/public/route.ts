import { context } from "xanix";
import { Paperfly, type PaperflyShipmentStatus } from "../events";

function mapStatus(raw: string | undefined | null): PaperflyShipmentStatus {
  const s = String(raw ?? "").toLowerCase();
  if (s.includes("delivered")) return "delivered";
  if (s.includes("cancel")) return "cancelled";
  if (s.includes("return")) return "returned";
  if (s.includes("hold")) return "hold";
  if (s.includes("pending") || s.includes("new")) return "pending";
  if (s.includes("transit") || s.includes("pick") || s.includes("dispatch"))
    return "in_transit";
  return "unknown";
}

/**
 * POST /api/webhooks/paperfly?org=<orgId>
 * Receives Paperfly tracking status callbacks.
 */
export async function POST() {
  const ctx = context();
  const orgId = Number(ctx.query.get("org") ?? 0) || null;

  try {
    const body = (await ctx.body<Record<string, any>>()) ?? {};
    const rawStatus = String(
      body.status ?? body.tracking_status ?? body.order_status ?? "",
    );

    await Paperfly.emit("status", {
      orgId,
      referenceNumber: body.merOrderRef
        ? String(body.merOrderRef)
        : body.reference_number
          ? String(body.reference_number)
          : null,
      trackingNumber: body.tracking_number
        ? String(body.tracking_number)
        : body.ReferenceNumber
          ? String(body.ReferenceNumber)
          : null,
      status: mapStatus(rawStatus),
      rawStatus,
      raw: body,
    });

    return Response.json({ ok: true, received: true });
  } catch (err) {
    console.error("[paperfly-webhook]", err);
    return Response.json(
      { ok: false, error: "Invalid Paperfly webhook payload." },
      { status: 400 },
    );
  }
}
