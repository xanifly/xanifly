import { OrganizationIntegrationModel } from "xanos";

export type PaypalEnv = "production" | "sandbox";

export function getPaypalBaseUrl(env: PaypalEnv = "production"): string {
  return env === "sandbox"
    ? "https://api-m.sandbox.paypal.com"
    : "https://api-m.paypal.com";
}

export type PaypalCredentials = {
  clientId: string;
  clientSecret: string;
};

export async function paypalIssueToken(
  env: PaypalEnv,
  creds: PaypalCredentials,
): Promise<
  | { ok: true; accessToken: string; expiresIn: number }
  | { ok: false; error: string }
> {
  if (!creds.clientId.trim() || !creds.clientSecret.trim()) {
    return {
      ok: false,
      error: "PayPal Client ID and Client Secret are required.",
    };
  }
  const basic = Buffer.from(
    `${creds.clientId.trim()}:${creds.clientSecret.trim()}`,
  ).toString("base64");
  try {
    const res = await fetch(`${getPaypalBaseUrl(env)}/v1/oauth2/token`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: new URLSearchParams({ grant_type: "client_credentials" }).toString(),
      signal: AbortSignal.timeout(12_000),
    });
    const json = (await res.json().catch(() => ({}))) as {
      access_token?: string;
      expires_in?: number;
      error_description?: string;
      error?: string;
    };
    if (!res.ok || !json.access_token) {
      return {
        ok: false,
        error:
          json.error_description ||
          json.error ||
          `PayPal OAuth failed (${res.status}).`,
      };
    }
    return {
      ok: true,
      accessToken: json.access_token,
      expiresIn: Number(json.expires_in ?? 3600),
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Could not reach PayPal OAuth API.",
    };
  }
}

export async function paypalCreateOrder(
  env: PaypalEnv,
  creds: PaypalCredentials,
  payload: Record<string, any>,
) {
  const tok = await paypalIssueToken(env, creds);
  if (!tok.ok) return { ok: false as const, error: tok.error };
  try {
    const res = await fetch(`${getPaypalBaseUrl(env)}/v2/checkout/orders`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tok.accessToken}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, any>;
    if (!res.ok) {
      return {
        ok: false as const,
        error: json.message || `PayPal create order failed (${res.status}).`,
      };
    }
    return { ok: true as const, data: json };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Could not reach PayPal API.",
    };
  }
}

export async function paypalCaptureOrder(
  env: PaypalEnv,
  creds: PaypalCredentials,
  orderId: string,
) {
  const tok = await paypalIssueToken(env, creds);
  if (!tok.ok) return { ok: false as const, error: tok.error };
  try {
    const res = await fetch(
      `${getPaypalBaseUrl(env)}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tok.accessToken}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(15_000),
      },
    );
    const json = (await res.json().catch(() => ({}))) as Record<string, any>;
    if (!res.ok) {
      return {
        ok: false as const,
        error: json.message || `PayPal capture failed (${res.status}).`,
      };
    }
    return { ok: true as const, data: json };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Could not reach PayPal API.",
    };
  }
}

async function resolvePaypalSession(orgId: number): Promise<
  | { ok: true; env: PaypalEnv; creds: PaypalCredentials }
  | { ok: false; error: string }
> {
  const conn: any = await OrganizationIntegrationModel.findOne({
    where: { organization: orgId, integration: "paypal", status: "active" },
  });
  if (!conn) {
    return {
      ok: false,
      error: "No active PayPal Checkout connection found for this organization.",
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
  const env: PaypalEnv = parsed.env === "sandbox" ? "sandbox" : "production";
  const clientId = String(parsed.clientId ?? "").trim();
  const clientSecret = String(parsed.clientSecret ?? parsed.secret ?? "").trim();
  if (!clientId || !clientSecret) {
    return {
      ok: false,
      error: "PayPal credentials are incomplete. Please reconnect.",
    };
  }
  return { ok: true, env, creds: { clientId, clientSecret } };
}

export async function createPaypalOrder(
  orgId: number,
  payload: Record<string, any>,
) {
  const s = await resolvePaypalSession(orgId);
  if (!s.ok) return s;
  return paypalCreateOrder(s.env, s.creds, payload);
}

export async function capturePaypalOrder(orgId: number, orderId: string) {
  const s = await resolvePaypalSession(orgId);
  if (!s.ok) return s;
  return paypalCaptureOrder(s.env, s.creds, orderId);
}
