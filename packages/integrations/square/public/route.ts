import { context } from "xanix";
import { Square } from "../events";

/**
 * POST /api/webhooks/square?org=<orgId>
 * Receives Square webhook events (payment.completed, payment.updated, etc.).
 */
export async function POST() {
  const ctx = context();
  const orgId = Number(ctx.query.get("org") ?? 0) || null;

  try {
    const body = (await ctx.body<Record<string, any>>()) ?? {};
    const payment = body?.data?.object?.payment ?? {};
    const money = payment.amount_money ?? payment.total_money;

    await Square.emit("event", {
      orgId,
      eventId: String(body.event_id ?? ""),
      eventType: String(body.type ?? ""),
      paymentId: payment.id ? String(payment.id) : null,
      amount: money?.amount !== undefined ? Number(money.amount) / 100 : null,
      currency: money?.currency ? String(money.currency) : null,
      status: String(payment.status ?? body.type ?? ""),
      raw: body,
    });

    return Response.json({ ok: true, received: true });
  } catch (err) {
    console.error("[square-webhook]", err);
    return Response.json(
      { ok: false, error: "Invalid Square webhook payload." },
      { status: 400 },
    );
  }
}
