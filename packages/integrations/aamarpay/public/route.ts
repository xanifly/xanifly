import { context } from "xanix";
import { verifyAamarpayPayment } from "../client";
import { Aamarpay, type AamarpayPaymentStatus } from "../events";

function mapStatus(raw: string | undefined | null): AamarpayPaymentStatus {
  const s = String(raw ?? "").toLowerCase();
  if (s === "successful" || s === "success" || s === "completed")
    return "successful";
  if (s === "failed" || s === "failure") return "failed";
  if (s === "cancel" || s === "cancelled" || s === "canceled")
    return "cancelled";
  if (s === "pending" || s === "processing") return "pending";
  return "unknown";
}

/**
 * POST /api/webhooks/aamarpay?org=<orgId>
 * Server-to-server aamarPay IPN / callback. Always re-verifies via trxcheck.
 */
export async function POST() {
  const ctx = context();
  const orgId = Number(ctx.query.get("org") ?? 0) || null;

  try {
    const req = ctx.request;
    const contentType = req.headers.get("content-type") ?? "";
    let body: Record<string, any> = {};

    if (contentType.includes("application/x-www-form-urlencoded")) {
      const text = await req.text();
      body = Object.fromEntries(new URLSearchParams(text).entries());
    } else {
      body = (await ctx.body<Record<string, any>>().catch(() => ({}))) ?? {};
    }

    const merTxnid = String(body.mer_txnid ?? body.request_id ?? "").trim();
    if (!merTxnid) {
      return Response.json(
        { ok: false, error: "mer_txnid is required." },
        { status: 400 },
      );
    }

    let status = mapStatus(body.pay_status ?? body.status);
    let pgTxnid = body.pg_txnid ? String(body.pg_txnid) : null;
    let amount = body.amount !== undefined ? Number(body.amount) : null;
    let currency = body.currency ? String(body.currency) : "BDT";
    let verified = false;
    let finalRaw = body;

    if (orgId) {
      const verifyRes = await verifyAamarpayPayment(orgId, merTxnid);
      if (verifyRes.ok) {
        const vData = verifyRes.data;
        status = mapStatus(vData.pay_status ?? vData.status_title);
        verified = status === "successful";
        pgTxnid = vData.pg_txnid ? String(vData.pg_txnid) : pgTxnid;
        amount = vData.amount !== undefined ? Number(vData.amount) : amount;
        currency = vData.currency ? String(vData.currency) : currency;
        finalRaw = vData;
      }
    }

    await Aamarpay.emit("payment", {
      orgId,
      merTxnid,
      pgTxnid,
      amount,
      currency,
      status,
      verified,
      raw: finalRaw,
    });

    return Response.json({ ok: true, merTxnid, status, verified });
  } catch (err) {
    console.error("[aamarpay-webhook]", err);
    return Response.json(
      { ok: false, error: "Invalid aamarPay IPN payload." },
      { status: 400 },
    );
  }
}
