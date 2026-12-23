import { OrganizationIntegrationModel } from "xanos";

const RAZORPAY_BASE_URL = "https://api.razorpay.com/v1";

export type RazorpayCredentials = {
  keyId: string;
  keySecret: string;
};

async function razorpayFetch<T>(
  creds: RazorpayCredentials,
  path: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number }> {
  if (!creds.keyId.trim() || !creds.keySecret.trim()) {
    return {
      ok: false,
      status: 400,
      error: "Razorpay Key ID and Key Secret are required.",
    };
  }
  const basic = Buffer.from(
    `${creds.keyId.trim()}:${creds.keySecret.trim()}`,
  ).toString("base64");
  try {
    const res = await fetch(`${RAZORPAY_BASE_URL}${path}`, {
      ...init,
      headers: {
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(12_000),
    });
    const json = (await res.json().catch(() => ({}))) as T & {
      error?: { description?: string };
    };
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error:
          json?.error?.description ||
          `Razorpay API error (${res.status}).`,
      };
    }
    return { ok: true, data: json };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error:
        err instanceof Error ? err.message : "Could not reach Razorpay API.",
    };
  }
}

export async function razorpayListOrders(creds: RazorpayCredentials) {
  return razorpayFetch<{ items?: Array<Record<string, any>> }>(
    creds,
    "/orders?count=1",
    { method: "GET" },
  );
}

export async function razorpayCreateOrder(
  creds: RazorpayCredentials,
  payload: Record<string, any>,
) {
  return razorpayFetch<Record<string, any>>(creds, "/orders", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function razorpayGetPayment(
  creds: RazorpayCredentials,
  paymentId: string,
) {
  return razorpayFetch<Record<string, any>>(
    creds,
    `/payments/${encodeURIComponent(paymentId)}`,
    { method: "GET" },
  );
}

async function resolveRazorpayCreds(orgId: number): Promise<
  { ok: true; creds: RazorpayCredentials } | { ok: false; error: string }
> {
  const conn: any = await OrganizationIntegrationModel.findOne({
    where: { organization: orgId, integration: "razorpay", status: "active" },
  });
  if (!conn) {
    return {
      ok: false,
      error: "No active Razorpay connection found for this organization.",
    };
  }
  let parsed: Record<string, any> = {};
  if (typeof conn.config === "string" && conn.config.trim()) {
    try {
      parsed = JSON.parse(conn.config) as Record<string, any>;
    } catch {
      parsed = {};
    }
  } else if (conn.config && typeof conn.config === "object") {
    parsed = conn.config as Record<string, any>;
  }
  const keyId = String(parsed.keyId ?? "").trim();
  const keySecret = String(parsed.keySecret ?? parsed.secret ?? "").trim();
  if (!keyId || !keySecret) {
    return {
      ok: false,
      error: "Razorpay credentials are incomplete. Please reconnect.",
    };
  }
  return { ok: true, creds: { keyId, keySecret } };
}

export async function createRazorpayOrder(
  orgId: number,
  payload: Record<string, any>,
) {
  const s = await resolveRazorpayCreds(orgId);
  if (!s.ok) return s;
  return razorpayCreateOrder(s.creds, payload);
}
