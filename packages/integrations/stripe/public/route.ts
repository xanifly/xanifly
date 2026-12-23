import crypto from "node:crypto";
import { context } from "xanix";
import { OrganizationIntegrationModel } from "xanos";
import { Stripe } from "../events";

function verifyStripeSignature(
  rawBody: string,
  sigHeader: string,
  secret: string,
): boolean {
  const parts = Object.fromEntries(
    sigHeader.split(",").map((kv) => {
      const idx = kv.indexOf("=");
      return idx > 0 ? [kv.slice(0, idx).trim(), kv.slice(idx + 1).trim()] : ["", ""];
    }),
  );
  const timestamp = parts.t;
  const v1 = parts.v1;
  if (!timestamp || !v1) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");
  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected, "hex"),
      Buffer.from(v1, "hex"),
    );
  } catch {
    return false;
  }
}

async function resolveWebhookSecret(orgId: number): Promise<string | null> {
  const conn: any = await OrganizationIntegrationModel.findOne({
    where: { organization: orgId, integration: "stripe", status: "active" },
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
 * POST /api/webhooks/stripe?org=<orgId>
 * Verifies Stripe-Signature HMAC-SHA256 when org's webhookSecret is configured.
 */
export async function POST() {
  const ctx = context();
  const orgId = Number(ctx.query.get("org") ?? 0) || null;
  const req = ctx.request;
  const sigHeader = req.headers.get("stripe-signature") ?? "";

  try {
    const rawBody = await req.text();
    let verified = false;

    if (orgId) {
      const secret = await resolveWebhookSecret(orgId);
      if (secret) {
        if (!sigHeader || !verifyStripeSignature(rawBody, sigHeader, secret)) {
          return Response.json(
            { ok: false, error: "Invalid Stripe webhook signature." },
            { status: 400 },
          );
        }
        verified = true;
      }
    }

    const event = JSON.parse(rawBody) as Record<string, any>;
    const obj = (event?.data?.object ?? {}) as Record<string, any>;
    const rawAmount = obj.amount_total ?? obj.amount_received ?? obj.amount;

    await Stripe.emit("event", {
      orgId,
      eventId: String(event.id ?? ""),
      eventType: String(event.type ?? ""),
      objectId: obj.id ? String(obj.id) : null,
      amount: rawAmount !== undefined ? Number(rawAmount) / 100 : null,
      currency: obj.currency ? String(obj.currency).toUpperCase() : null,
      status: String(obj.payment_status ?? obj.status ?? event.type ?? ""),
      verified,
      raw: event,
    });

    return Response.json({ ok: true, received: true, verified });
  } catch (err) {
    console.error("[stripe-webhook]", err);
    return Response.json(
      { ok: false, error: "Invalid Stripe webhook payload." },
      { status: 400 },
    );
  }
}
