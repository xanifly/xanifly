import { context } from "xanix";
import { Paypal } from "../events";

/**
 * POST /api/webhooks/paypal?org=<orgId>
 * Receives PayPal Checkout webhook events (CHECKOUT.ORDER.APPROVED,
 * PAYMENT.CAPTURE.COMPLETED, PAYMENT.CAPTURE.DENIED, etc.).
 */
export async function POST() {
  const ctx = context();
  const orgId = Number(ctx.query.get("org") ?? 0) || null;

  try {
    const body = (await ctx.body<Record<string, any>>()) ?? {};
    const resource = (body.resource ?? {}) as Record<string, any>;
    const amtObj = resource.amount ?? resource.purchase_units?.[0]?.amount;

    await Paypal.emit("event", {
      orgId,
      eventId: String(body.id ?? ""),
      eventType: String(body.event_type ?? ""),
      resourceId: resource.id ? String(resource.id) : null,
      amount: amtObj?.value !== undefined ? Number(amtObj.value) : null,
      currency: amtObj?.currency_code ? String(amtObj.currency_code) : null,
      status: String(resource.status ?? body.event_type ?? ""),
      raw: body,
    });

    return Response.json({ ok: true, received: true });
  } catch (err) {
    console.error("[paypal-webhook]", err);
    return Response.json(
      { ok: false, error: "Invalid PayPal webhook payload." },
      { status: 400 },
    );
  }
}
