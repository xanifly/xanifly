import crypto from "node:crypto";
import { context } from "xanix";
import { OrganizationIntegrationModel } from "xanos";
import { Razorpay } from "../events";

async function resolveWebhookSecret(orgId: number): Promise<string | null> {
  const conn: any = await OrganizationIntegrationModel.findOne({
    where: { organization: orgId, integration: "razorpay", status: "active" },
  });
  if (!conn) return null;
  let parsed: Record<string, any> = {};
  if (typeof conn.config === "string" && conn.config.trim()) {
    try {
      parsed = JSON.parse(conn.config) as Record<string, any>;
    } catch {
      return null;
    }
  } else if (conn.config && typeof conn.config === "object") {
    parsed = conn.config as Record<string, any>;
  }
  const secret = String(parsed.webhookSecret ?? "").trim();
  return secret || null;
}

/**
 * POST /api/webhooks/razorpay?org=<orgId>
 * Verifies X-Razorpay-Signature HMAC-SHA256 when org's webhookSecret is set.
 */
export async function POST() {
  const ctx = context();
  const orgId = Number(ctx.query.get("org") ?? 0) || null;
  const req = ctx.request;
  const signature = req.headers.get("x-razorpay-signature") ?? "";

  try {
    const rawBody = await req.text();
    let verified = false;

    if (orgId) {
      const secret = await resolveWebhookSecret(orgId);
      if (secret) {
        const expected = crypto
          .createHmac("sha256", secret)
          .update(rawBody)
          .digest("hex");
        const ok =
          Boolean(signature) &&
          signature.length === expected.length &&
          crypto.timingSafeEqual(
            Buffer.from(expected, "hex"),
            Buffer.from(signature, "hex"),
          );
        if (!ok) {
          return Response.json(
            { ok: false, error: "Invalid Razorpay webhook signature." },
            { status: 400 },
          );
        }
        verified = true;
      }
    }

    const body = JSON.parse(rawBody) as Record<string, any>;
    const entity =
      body?.payload?.payment?.entity ?? body?.payload?.order?.entity ?? {};

    await Razorpay.emit("event", {
      orgId,
      eventType: String(body.event ?? ""),
      paymentId: entity.id ? String(entity.id) : null,
      orderId: entity.order_id ? String(entity.order_id) : null,
      amount: entity.amount !== undefined ? Number(entity.amount) / 100 : null,
      currency: entity.currency ? String(entity.currency) : null,
      status: String(entity.status ?? body.event ?? ""),
      verified,
      raw: body,
    });

    return Response.json({ ok: true, received: true, verified });
  } catch (err) {
    console.error("[razorpay-webhook]", err);
    return Response.json(
      { ok: false, error: "Invalid Razorpay webhook payload." },
      { status: 400 },
    );
  }
}
