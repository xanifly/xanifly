import { context } from "xanix";
import { Redx, type RedxShipmentStatus } from "../events";

function mapStatus(raw: string | undefined | null): RedxShipmentStatus {
  const s = String(raw ?? "").toLowerCase();
  if (s.includes("partial")) return "partial_delivered";
  if (s.includes("delivered")) return "delivered";
  if (s.includes("cancel")) return "cancelled";
  if (s.includes("return")) return "returned";
  if (s.includes("hold")) return "hold";
  if (s.includes("ready") || s.includes("pending") || s.includes("requested"))
    return "pending";
  if (s.includes("transit") || s.includes("picked") || s.includes("dispatch"))
    return "in_transit";
  return "unknown";
}

/**
 * POST /api/webhooks/redx?org=<orgId>
 * Receives RedX Logistics parcel tracking webhook updates.
 */
export async function POST() {
  const ctx = context();
  const orgId = Number(ctx.query.get("org") ?? 0) || null;

  try {
    const body = (await ctx.body<Record<string, any>>()) ?? {};
    const rawStatus = String(body.status ?? "");

    await Redx.emit("status", {
      orgId,
      trackingNumber: body.tracking_number
        ? String(body.tracking_number)
        : null,
      invoiceNumber: body.invoice_number ? String(body.invoice_number) : null,
      status: mapStatus(rawStatus),
      rawStatus,
      messageEn: body.message_en ? String(body.message_en) : null,
      messageBn: body.message_bn ? String(body.message_bn) : null,
      raw: body,
    });

    return Response.json({ ok: true, received: true });
  } catch (err) {
    console.error("[redx-webhook]", err);
    return Response.json(
      { ok: false, error: "Invalid RedX webhook payload." },
      { status: 400 },
    );
  }
}
