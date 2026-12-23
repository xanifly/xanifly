import crypto from "node:crypto";
import { context } from "xanix";
import { OrganizationIntegrationModel } from "xanos";
import { Paddle } from "../events";

function verifyPaddleSignature(
  rawBody: string,
  sigHeader: string,
  secret: string,
): boolean {
  const parts = Object.fromEntries(
    sigHeader.split(";").map((kv) => {
      const idx = kv.indexOf("=");
      return idx > 0 ? [kv.slice(0, idx).trim(), kv.slice(idx + 1).trim()] : ["", ""];
    }),
  );
  const ts = parts.ts;
  const h1 = parts.h1;
  if (!ts || !h1) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${ts}:${rawBody}`)
    .digest("hex");
  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected, "hex"),
      Buffer.from(h1, "hex"),
    );
  } catch {
    return false;
  }
}

async function resolveWebhookSecret(orgId: number): Promise<string | null> {
  const conn: any = await OrganizationIntegrationModel.findOne({
    where: { organization: orgId, integration: "paddle", status: "active" },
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
 * POST /api/webhooks/paddle?org=<orgId>
 * Verifies Paddle-Signature HMAC-SHA256 when org's webhookSecret is set.
 */
export async function POST() {
  const ctx = context();
  const orgId = Number(ctx.query.get("org") ?? 0) || null;
  const req = ctx.request;
  const sigHeader = req.headers.get("paddle-signature") ?? "";

  try {
    const rawBody = await req.text();
    let verified = false;

    if (orgId) {
      const secret = await resolveWebhookSecret(orgId);
      if (secret) {
        if (!sigHeader || !verifyPaddleSignature(rawBody, sigHeader, secret)) {
          return Response.json(
            { ok: false, error: "Invalid Paddle webhook signature." },
            { status: 400 },
          );
        }
        verified = true;
      }
    }

    const body = JSON.parse(rawBody) as Record<string, any>;
    const data = (body.data ?? {}) as Record<string, any>;
    const total = data?.details?.totals?.total;

    await Paddle.emit("event", {
      orgId,
      eventId: String(body.event_id ?? ""),
      eventType: String(body.event_type ?? ""),
      transactionId: data.id ? String(data.id) : null,
      amount: total !== undefined ? Number(total) / 100 : null,
      currency: data.currency_code ? String(data.currency_code) : null,
      status: String(data.status ?? body.event_type ?? ""),
      verified,
      raw: body,
    });

    return Response.json({ ok: true, received: true, verified });
  } catch (err) {
    console.error("[paddle-webhook]", err);
    return Response.json(
      { ok: false, error: "Invalid Paddle webhook payload." },
      { status: 400 },
    );
  }
}
