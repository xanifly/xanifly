import { OrganizationIntegrationModel } from "xanos";

export type SslcommerzEnv = "production" | "sandbox";

export function getSslcommerzBaseUrl(
  env: SslcommerzEnv = "production",
): string {
  return env === "sandbox"
    ? "https://sandbox.sslcommerz.com"
    : "https://securepay.sslcommerz.com";
}

export type SslcommerzCredentials = {
  storeId: string;
  storePassword: string;
};

export async function sslcommerzInitSession(
  env: SslcommerzEnv,
  creds: SslcommerzCredentials,
  input: Record<string, string | number>,
) {
  try {
    const form = new URLSearchParams();
    form.set("store_id", creds.storeId.trim());
    form.set("store_passwd", creds.storePassword.trim());
    for (const [k, v] of Object.entries(input)) {
      form.set(k, String(v));
    }
    const res = await fetch(`${getSslcommerzBaseUrl(env)}/gwprocess/v4/api.php`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, any>;
    if (!res.ok || json.status !== "SUCCESS") {
      return {
        ok: false as const,
        error:
          json.failedreason ||
          `SSLCommerz session init failed (${res.status}).`,
      };
    }
    return { ok: true as const, data: json };
  } catch (err) {
    return {
      ok: false as const,
      error:
        err instanceof Error ? err.message : "Could not reach SSLCommerz API.",
    };
  }
}

export async function sslcommerzValidateOrder(
  env: SslcommerzEnv,
  creds: SslcommerzCredentials,
  valId: string,
) {
  const qs = new URLSearchParams({
    val_id: valId,
    store_id: creds.storeId.trim(),
    store_passwd: creds.storePassword.trim(),
    format: "json",
  });
  try {
    const res = await fetch(
      `${getSslcommerzBaseUrl(env)}/validator/api/validationserverAPI.php?${qs.toString()}`,
      { method: "GET", signal: AbortSignal.timeout(12_000) },
    );
    const json = (await res.json().catch(() => ({}))) as Record<string, any>;
    if (!res.ok) {
      return {
        ok: false as const,
        error: `SSLCommerz validation failed (${res.status}).`,
      };
    }
    return { ok: true as const, data: json };
  } catch (err) {
    return {
      ok: false as const,
      error:
        err instanceof Error ? err.message : "Could not reach SSLCommerz API.",
    };
  }
}

async function resolveSslcommerzSession(orgId: number): Promise<
  | { ok: true; env: SslcommerzEnv; creds: SslcommerzCredentials }
  | { ok: false; error: string }
> {
  const conn: any = await OrganizationIntegrationModel.findOne({
    where: {
      organization: orgId,
      integration: "sslcommerz",
      status: "active",
    },
  });
  if (!conn) {
    return {
      ok: false,
      error: "No active SSLCommerz connection found for this organization.",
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
  const env: SslcommerzEnv =
    parsed.env === "sandbox" ? "sandbox" : "production";
  const storeId = String(parsed.storeId ?? "").trim();
  const storePassword = String(
    parsed.storePassword ?? parsed.secret ?? "",
  ).trim();
  if (!storeId || !storePassword) {
    return {
      ok: false,
      error: "SSLCommerz credentials are incomplete. Please reconnect.",
    };
  }
  return { ok: true, env, creds: { storeId, storePassword } };
}

export async function createSslcommerzSession(
  orgId: number,
  input: Record<string, string | number>,
) {
  const s = await resolveSslcommerzSession(orgId);
  if (!s.ok) return s;
  return sslcommerzInitSession(s.env, s.creds, input);
}

export async function validateSslcommerzPayment(orgId: number, valId: string) {
  const s = await resolveSslcommerzSession(orgId);
  if (!s.ok) return s;
  return sslcommerzValidateOrder(s.env, s.creds, valId);
}
