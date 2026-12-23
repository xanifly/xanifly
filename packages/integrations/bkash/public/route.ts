import { context } from "xanix";
import { executeBkashCheckout, queryBkashCheckout } from "../client";
import { Bkash, type BkashPaymentStatus } from "../events";

function mapBkashStatus(raw: string | undefined | null): BkashPaymentStatus {
  const s = String(raw ?? "").toLowerCase();
  if (s === "completed" || s === "success") return "completed";
  if (s === "cancel" || s === "cancelled" || s === "canceled")
    return "cancelled";
  if (s === "failure" || s === "failed" || s === "declined") return "failed";
  if (s === "initiated" || s === "pending") return "pending";
  return "unknown";
}

function isSafeSnsSubscribeUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    return (
      u.protocol === "https:" &&
      /^sns\.[a-z0-9-]+\.amazonaws\.com$/i.test(u.hostname)
    );
  } catch {
    return false;
  }
}

/**
 * GET /api/webhooks/bkash?org=<orgId>&paymentID=<id>&status=success|cancel|failure
 *
 * Browser/redirect callback after bKash checkout.
 * Executes the payment server-side and falls back to Query Payment if execution
 * is ambiguous or already completed (e.g. user lost internet or refreshed).
 */
export async function GET() {
  const ctx = context();
  const orgId = Number(ctx.query.get("org") ?? 0) || null;
  const paymentID = String(ctx.query.get("paymentID") ?? "").trim();
  const statusParam = String(ctx.query.get("status") ?? "").trim();

  if (!paymentID) {
    return Response.json(
      { ok: false, error: "paymentID is required." },
      { status: 400 },
    );
  }

  let status: BkashPaymentStatus = mapBkashStatus(statusParam);
  let verified = false;
  let trxID: string | null = null;
  let merchantInvoiceNumber: string | null = null;
  let amount: number | null = null;
  let currency = "BDT";
  let raw: Record<string, any> = { paymentID, status: statusParam };

  if (orgId && status === "completed") {
    const execRes = await executeBkashCheckout(orgId, paymentID);
    const data = execRes.ok ? execRes.data : null;

    if (data && String(data.transactionStatus ?? "").toLowerCase() === "completed") {
      verified = true;
      trxID = data.trxID ? String(data.trxID) : null;
      merchantInvoiceNumber = data.merchantInvoiceNumber
        ? String(data.merchantInvoiceNumber)
        : null;
      amount = data.amount !== undefined ? Number(data.amount) : null;
      currency = data.currency ? String(data.currency) : "BDT";
      raw = data;
    } else {
      // Fallback: always query payment status server-side before trusting failure
      const queryRes = await queryBkashCheckout(orgId, paymentID);
      if (queryRes.ok) {
        const qData = queryRes.data;
        status = mapBkashStatus(qData.transactionStatus);
        verified = status === "completed";
        trxID = qData.trxID ? String(qData.trxID) : null;
        merchantInvoiceNumber = qData.merchantInvoiceNumber
          ? String(qData.merchantInvoiceNumber)
          : null;
        amount = qData.amount !== undefined ? Number(qData.amount) : null;
        currency = qData.currency ? String(qData.currency) : "BDT";
        raw = qData;
      } else {
        status = "failed";
      }
    }
  }

  await Bkash.emit("payment", {
    orgId,
    source: "callback",
    paymentID,
    trxID,
    merchantInvoiceNumber,
    amount,
    currency,
    status,
    verified,
    raw,
  });

  return Response.json({
    ok: status === "completed" && verified,
    paymentID,
    trxID,
    status,
    verified,
    merchantInvoiceNumber,
  });
}

/**
 * POST /api/webhooks/bkash?org=<orgId>
 *
 * Server-to-server bKash IPN listener (AWS SNS).
 * Ensures payments are still captured/reconciled even if the customer closes
 * the browser or loses internet immediately after paying.
 */
export async function POST() {
  const ctx = context();
  const orgId = Number(ctx.query.get("org") ?? 0) || null;
  const req = ctx.request;
  const snsType =
    req?.headers?.get?.("x-amz-sns-message-type") ?? "";

  try {
    const rawBody = await ctx.body<Record<string, any>>();
    const body =
      typeof rawBody === "string"
        ? (JSON.parse(rawBody) as Record<string, any>)
        : rawBody ?? {};

    // 1. Auto-confirm AWS SNS SubscriptionConfirmation from bKash
    if (
      snsType === "SubscriptionConfirmation" ||
      body.Type === "SubscriptionConfirmation"
    ) {
      const subscribeUrl = String(body.SubscribeURL ?? "").trim();
      if (subscribeUrl && isSafeSnsSubscribeUrl(subscribeUrl)) {
        await fetch(subscribeUrl, {
          method: "GET",
          signal: AbortSignal.timeout(10_000),
        });
        return Response.json({ ok: true, confirmed: true });
      }
      return Response.json(
        { ok: false, error: "Invalid SNS SubscribeURL." },
        { status: 400 },
      );
    }

    // 2. Parse SNS Notification envelope (or direct JSON IPN payload)
    let payload: Record<string, any> = body;
    if (body.Type === "Notification" && typeof body.Message === "string") {
      try {
        payload = JSON.parse(body.Message) as Record<string, any>;
      } catch {
        payload = { rawMessage: body.Message };
      }
    }

    const paymentID = String(
      payload.paymentID ?? payload.paymentId ?? payload.trxID ?? "",
    ).trim();
    if (!paymentID) {
      return Response.json({ ok: true, ignored: true });
    }

    let status: BkashPaymentStatus = mapBkashStatus(
      payload.transactionStatus ?? payload.status,
    );
    let trxID: string | null = payload.trxID ? String(payload.trxID) : null;
    let merchantInvoiceNumber: string | null = payload.merchantInvoiceNumber
      ? String(payload.merchantInvoiceNumber)
      : payload.debitMSISDN
        ? null
        : null;
    let amount: number | null =
      payload.amount !== undefined ? Number(payload.amount) : null;
    let currency = payload.currency ? String(payload.currency) : "BDT";
    let verified = false;
    let finalRaw = payload;

    // 3. Never blindly trust incoming IPN status — verify against bKash API when orgId is known
    if (orgId && (payload.paymentID || payload.paymentId)) {
      const pid = String(payload.paymentID ?? payload.paymentId).trim();
      const queryRes = await queryBkashCheckout(orgId, pid);
      if (queryRes.ok) {
        const qData = queryRes.data;
        status = mapBkashStatus(qData.transactionStatus);
        verified = status === "completed";
        trxID = qData.trxID ? String(qData.trxID) : trxID;
        merchantInvoiceNumber = qData.merchantInvoiceNumber
          ? String(qData.merchantInvoiceNumber)
          : merchantInvoiceNumber;
        amount = qData.amount !== undefined ? Number(qData.amount) : amount;
        currency = qData.currency ? String(qData.currency) : currency;
        finalRaw = qData;
      }
    }

    await Bkash.emit("payment", {
      orgId,
      source: "ipn",
      paymentID,
      trxID,
      merchantInvoiceNumber,
      amount,
      currency,
      status,
      verified,
      raw: finalRaw,
    });

    return Response.json({ ok: true, status, verified });
  } catch (err) {
    console.error("[bkash-webhook]", err);
    return Response.json(
      { ok: false, error: "Invalid bKash IPN payload." },
      { status: 400 },
    );
  }
}
