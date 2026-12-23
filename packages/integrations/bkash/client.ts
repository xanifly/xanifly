import { OrganizationIntegrationModel } from "xanos";

export type BkashEnv = "production" | "sandbox";

export function getBkashBaseUrl(env: BkashEnv = "production"): string {
  return env === "sandbox"
    ? "https://tokenized.sandbox.bka.sh/v1.2.0-beta"
    : "https://tokenized.pay.bka.sh/v1.2.0-beta";
}

export type BkashCredentials = {
  username: string;
  password: string;
  appKey: string;
  appSecret: string;
};

export async function bkashGrantToken(
  env: BkashEnv,
  creds: BkashCredentials,
): Promise<
  | { ok: true; idToken: string; refreshToken?: string; expiresIn?: number }
  | { ok: false; error: string }
> {
  if (
    !creds.username.trim() ||
    !creds.password.trim() ||
    !creds.appKey.trim() ||
    !creds.appSecret.trim()
  ) {
    return {
      ok: false,
      error: "bKash Username, Password, App Key, and App Secret are required.",
    };
  }
  try {
    const res = await fetch(
      `${getBkashBaseUrl(env)}/tokenized/checkout/token/grant`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          username: creds.username.trim(),
          password: creds.password.trim(),
        },
        body: JSON.stringify({
          app_key: creds.appKey.trim(),
          app_secret: creds.appSecret.trim(),
        }),
        signal: AbortSignal.timeout(12_000),
      },
    );
    const rawText = await res.text().catch(() => "");
    let json: {
      id_token?: string;
      refresh_token?: string;
      expires_in?: number;
      statusMessage?: string;
      msg?: string;
    } = {};
    try {
      json = JSON.parse(rawText);
    } catch {
      const m = rawText.match(/"statusMessage"\s*:\s*"([^"]*)"/s);
      if (m?.[1]) json.statusMessage = m[1].trim();
    }
    if (!res.ok || !json.id_token) {
      return {
        ok: false,
        error:
          json.statusMessage ||
          json.msg ||
          `bKash token grant failed (${res.status}).`,
      };
    }
    return {
      ok: true,
      idToken: json.id_token,
      refreshToken: json.refresh_token,
      expiresIn: json.expires_in,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not reach bKash API.",
    };
  }
}

export async function bkashCreatePayment(
  env: BkashEnv,
  creds: BkashCredentials,
  input: {
    amount: string | number;
    callbackURL: string;
    merchantInvoiceNumber: string;
    payerReference?: string;
    currency?: string;
  },
) {
  const tok = await bkashGrantToken(env, creds);
  if (!tok.ok) return { ok: false as const, error: tok.error };
  try {
    const res = await fetch(
      `${getBkashBaseUrl(env)}/tokenized/checkout/create`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: tok.idToken,
          "X-APP-Key": creds.appKey.trim(),
        },
        body: JSON.stringify({
          mode: "0011",
          payerReference: input.payerReference || input.merchantInvoiceNumber,
          callbackURL: input.callbackURL,
          amount: String(input.amount),
          currency: input.currency || "BDT",
          intent: "sale",
          merchantInvoiceNumber: input.merchantInvoiceNumber,
        }),
        signal: AbortSignal.timeout(15_000),
      },
    );
    const json = (await res.json().catch(() => ({}))) as Record<string, any>;
    if (!res.ok || !json.paymentID) {
      return {
        ok: false as const,
        error: json.statusMessage || `bKash create payment failed (${res.status}).`,
      };
    }
    return { ok: true as const, data: json };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Could not reach bKash API.",
    };
  }
}

export async function bkashExecutePayment(
  env: BkashEnv,
  creds: BkashCredentials,
  paymentID: string,
) {
  const tok = await bkashGrantToken(env, creds);
  if (!tok.ok) return { ok: false as const, error: tok.error };
  try {
    const res = await fetch(
      `${getBkashBaseUrl(env)}/tokenized/checkout/execute`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: tok.idToken,
          "X-APP-Key": creds.appKey.trim(),
        },
        body: JSON.stringify({ paymentID }),
        signal: AbortSignal.timeout(15_000),
      },
    );
    const json = (await res.json().catch(() => ({}))) as Record<string, any>;
    if (!res.ok) {
      return {
        ok: false as const,
        error: json.statusMessage || `bKash execute failed (${res.status}).`,
      };
    }
    return { ok: true as const, data: json };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Could not reach bKash API.",
    };
  }
}

async function resolveBkashSession(orgId: number): Promise<
  | { ok: true; env: BkashEnv; creds: BkashCredentials }
  | { ok: false; error: string }
> {
  const conn: any = await OrganizationIntegrationModel.findOne({
    where: { organization: orgId, integration: "bkash", status: "active" },
  });
  if (!conn) {
    return {
      ok: false,
      error: "No active bKash Merchant connection found for this organization.",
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
  const env: BkashEnv = parsed.env === "sandbox" ? "sandbox" : "production";
  const username = String(parsed.username ?? "").trim();
  const password = String(parsed.password ?? "").trim();
  const appKey = String(parsed.appKey ?? "").trim();
  const appSecret = String(parsed.appSecret ?? parsed.secret ?? "").trim();
  if (!username || !password || !appKey || !appSecret) {
    return {
      ok: false,
      error: "bKash credentials are incomplete. Please reconnect.",
    };
  }
  return { ok: true, env, creds: { username, password, appKey, appSecret } };
}

export async function bkashQueryPayment(
  env: BkashEnv,
  creds: BkashCredentials,
  paymentID: string,
) {
  const tok = await bkashGrantToken(env, creds);
  if (!tok.ok) return { ok: false as const, error: tok.error };
  try {
    const res = await fetch(
      `${getBkashBaseUrl(env)}/tokenized/checkout/payment/status`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: tok.idToken,
          "X-APP-Key": creds.appKey.trim(),
        },
        body: JSON.stringify({ paymentID }),
        signal: AbortSignal.timeout(15_000),
      },
    );
    const rawText = await res.text().catch(() => "");
    let json: Record<string, any> = {};
    try {
      json = JSON.parse(rawText);
    } catch {
      const m = rawText.match(/"statusMessage"\s*:\s*"([^"]*)"/s);
      if (m?.[1]) json.statusMessage = m[1].trim();
    }
    if (!res.ok) {
      return {
        ok: false as const,
        error: json.statusMessage || `bKash query failed (${res.status}).`,
      };
    }
    return { ok: true as const, data: json };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Could not reach bKash API.",
    };
  }
}

export async function createBkashCheckout(
  orgId: number,
  input: Parameters<typeof bkashCreatePayment>[2],
) {
  const s = await resolveBkashSession(orgId);
  if (!s.ok) return s;
  return bkashCreatePayment(s.env, s.creds, input);
}

export async function executeBkashCheckout(orgId: number, paymentID: string) {
  const s = await resolveBkashSession(orgId);
  if (!s.ok) return s;
  return bkashExecutePayment(s.env, s.creds, paymentID);
}

export async function queryBkashCheckout(orgId: number, paymentID: string) {
  const s = await resolveBkashSession(orgId);
  if (!s.ok) return s;
  return bkashQueryPayment(s.env, s.creds, paymentID);
}
