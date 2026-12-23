import { context } from "xanix";
import { nagadVerifyPayment, resolveNagadSession } from "../client";
import { Nagad, type NagadPaymentStatus } from "../events";

function mapStatus(raw: string | undefined | null): NagadPaymentStatus {
  const s = String(raw ?? "").toLowerCase();
  if (s === "success" || s === "completed") return "success";
  if (s === "failed" || s === "failure" || s === "aborted") return "failed";
  if (s === "cancelled" || s === "canceled") return "cancelled";
  if (s === "pending" || s === "initiated") return "pending";
  return "unknown";
}

async function handleNagadEvent(
  orgId: number | null,
  paymentRefId: string,
  orderIdHint: string | null,
  statusHint: string | null,
  rawBody: Record<string, any>,
) {
  let status = mapStatus(statusHint);
  let orderId = orderIdHint;
  let issuerPaymentRefNo: string | null = null;
  let amount: number | null =
    rawBody.amount !== undefined ? Number(rawBody.amount) : null;
  let verified = false;
  let finalRaw = rawBody;

  if (orgId) {
    const session = await resolveNagadSession(orgId);
    if (session.ok) {
      const verifyRes = await nagadVerifyPayment(session.env, paymentRefId);
      if (verifyRes.ok) {
        const vData = verifyRes.data;
        status = mapStatus(vData.status);
        verified =
          status === "success" &&
          String(vData.statusCode ?? "") === "000";
        orderId = vData.orderId ? String(vData.orderId) : orderId;
        issuerPaymentRefNo = vData.issuerPaymentRefNo
          ? String(vData.issuerPaymentRefNo)
          : null;
        amount = vData.amount !== undefined ? Number(vData.amount) : amount;
        finalRaw = vData;
      }
    }
  }

  await Nagad.emit("payment", {
    orgId,
    paymentRefId,
    orderId,
    issuerPaymentRefNo,
    amount,
    currency: "BDT",
    status,
    verified,
    raw: finalRaw,
  });

  return { ok: true, paymentRefId, orderId, status, verified };
}

/**
 * GET /api/webhooks/nagad?org=<orgId>&payment_ref_id=<id>&order_id=<id>&status=...
 */
export async function GET() {
  const ctx = context();
  const orgId = Number(ctx.query.get("org") ?? 0) || null;
  const paymentRefId = String(ctx.query.get("payment_ref_id") ?? "").trim();
  const orderId = ctx.query.get("order_id");
  const status = ctx.query.get("status");

  if (!paymentRefId) {
    return Response.json(
      { ok: false, error: "payment_ref_id is required." },
      { status: 400 },
    );
  }

  const result = await handleNagadEvent(orgId, paymentRefId, orderId, status, {
    payment_ref_id: paymentRefId,
    order_id: orderId,
    status,
  });
  return Response.json(result);
}

/**
 * POST /api/webhooks/nagad?org=<orgId>
 */
export async function POST() {
  const ctx = context();
  const orgId = Number(ctx.query.get("org") ?? 0) || null;
  try {
    const body: Record<string, any> =
      (await ctx.body<Record<string, any>>().catch(() => ({}))) ?? {};
    const paymentRefId = String(
      body.payment_ref_id ?? body.paymentRefId ?? "",
    ).trim();
    if (!paymentRefId) {
      return Response.json(
        { ok: false, error: "payment_ref_id is required." },
        { status: 400 },
      );
    }
    const result = await handleNagadEvent(
      orgId,
      paymentRefId,
      body.order_id ? String(body.order_id) : null,
      body.status ? String(body.status) : null,
      body,
    );
    return Response.json(result);
  } catch (err) {
    console.error("[nagad-webhook]", err);
    return Response.json(
      { ok: false, error: "Invalid Nagad webhook payload." },
      { status: 400 },
    );
  }
}
