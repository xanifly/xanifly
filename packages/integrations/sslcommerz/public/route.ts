import { context } from "xanix";
import { validateSslcommerzPayment } from "../client";
import {
  SslCommerz,
  type SslCommerzPaymentStatus,
} from "../events";

function mapStatus(raw: string | undefined | null): SslCommerzPaymentStatus {
  const s = String(raw ?? "").toLowerCase();
  if (s === "valid") return "valid";
  if (s === "validated") return "validated";
  if (s === "failed") return "failed";
  if (s === "cancelled" || s === "canceled") return "cancelled";
  if (s === "unattempted") return "unattempted";
  return "unknown";
}

/**
 * POST /api/webhooks/sslcommerz?org=<orgId>
 *
 * Server-to-server SSLCommerz IPN listener.
 * Always re-validates `val_id` against SSLCommerz's validation API before
 * marking a payment verified.
 */
export async function POST() {
  const ctx = context();
  const orgId = Number(ctx.query.get("org") ?? 0) || null;

  try {
    const req = ctx.request;
    const contentType = req?.headers?.get?.("content-type") ?? "";
    let body: Record<string, any> = {};

    if (contentType.includes("application/x-www-form-urlencoded")) {
      const text = await req.text();
      body = Object.fromEntries(new URLSearchParams(text).entries());
    } else {
      body = (await ctx.body<Record<string, any>>().catch(() => ({}))) ?? {};
    }

    const tranId = String(body.tran_id ?? "").trim();
    const valId = body.val_id ? String(body.val_id).trim() : null;
    if (!tranId && !valId) {
      return Response.json(
        { ok: false, error: "tran_id or val_id is required." },
        { status: 400 },
      );
    }

    let status = mapStatus(body.status);
    let amount = body.amount !== undefined ? Number(body.amount) : null;
    let currency = body.currency ? String(body.currency) : "BDT";
    let verified = false;
    let finalRaw = body;

    if (orgId && valId) {
      const valRes = await validateSslcommerzPayment(orgId, valId);
      if (valRes.ok) {
        const vData = valRes.data;
        status = mapStatus(vData.status);
        verified =
          (status === "valid" || status === "validated") &&
          String(vData.APIConnect ?? "").toUpperCase() === "DONE";
        amount = vData.amount !== undefined ? Number(vData.amount) : amount;
        currency = vData.currency ? String(vData.currency) : currency;
        finalRaw = vData;
      }
    }

    await SslCommerz.emit("payment", {
      orgId,
      tranId,
      valId,
      amount,
      currency,
      status,
      verified,
      raw: finalRaw,
    });

    return Response.json({ ok: true, tranId, valId, status, verified });
  } catch (err) {
    console.error("[sslcommerz-webhook]", err);
    return Response.json(
      { ok: false, error: "Invalid SSLCommerz IPN payload." },
      { status: 400 },
    );
  }
}
