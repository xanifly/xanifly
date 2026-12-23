import { OrganizationIntegrationModel } from "xanos";

const STRIPE_BASE_URL = "https://api.stripe.com/v1";

async function stripeFetch<T>(
  secretKey: string,
  path: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number }> {
  if (!secretKey.trim()) {
    return {
      ok: false,
      status: 400,
      error: "Stripe Secret Key is required.",
    };
  }
  try {
    const res = await fetch(`${STRIPE_BASE_URL}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${secretKey.trim()}`,
        Accept: "application/json",
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(12_000),
    });
    const json = (await res.json().catch(() => ({}))) as T & {
      error?: { message?: string };
    };
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error:
          json?.error?.message || `Stripe API error (${res.status}).`,
      };
    }
    return { ok: true, data: json };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error: err instanceof Error ? err.message : "Could not reach Stripe API.",
    };
  }
}

export async function stripeGetBalance(secretKey: string) {
  return stripeFetch<{
    livemode?: boolean;
    available?: Array<{ amount: number; currency: string }>;
  }>(secretKey, "/balance", { method: "GET" });
}

export async function stripeCreateCheckoutSession(
  secretKey: string,
  params: Record<string, string>,
) {
  return stripeFetch<{ id?: string; url?: string }>(
    secretKey,
    "/checkout/sessions",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(params).toString(),
    },
  );
}

export async function stripeGetPaymentIntent(
  secretKey: string,
  paymentIntentId: string,
) {
  return stripeFetch<Record<string, any>>(
    secretKey,
    `/payment_intents/${encodeURIComponent(paymentIntentId)}`,
    { method: "GET" },
  );
}

async function resolveStripeKey(orgId: number): Promise<
  { ok: true; secretKey: string } | { ok: false; error: string }
> {
  const conn: any = await OrganizationIntegrationModel.findOne({
    where: { organization: orgId, integration: "stripe", status: "active" },
  });
  if (!conn) {
    return {
      ok: false,
      error: "No active Stripe connection found for this organization.",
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
  const secretKey = String(parsed.secretKey ?? parsed.secret ?? "").trim();
  if (!secretKey) {
    return {
      ok: false,
      error: "Stripe Secret Key is missing. Please reconnect.",
    };
  }
  return { ok: true, secretKey };
}

export async function createStripeCheckout(
  orgId: number,
  params: Record<string, string>,
) {
  const s = await resolveStripeKey(orgId);
  if (!s.ok) return s;
  return stripeCreateCheckoutSession(s.secretKey, params);
}

export async function getStripeBalance(orgId: number) {
  const s = await resolveStripeKey(orgId);
  if (!s.ok) return s;
  return stripeGetBalance(s.secretKey);
}
