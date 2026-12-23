import { OrganizationIntegrationModel } from "xanos";

export type AamarpayEnv = "production" | "sandbox";

export function getAamarpayBaseUrl(env: AamarpayEnv = "production"): string {
  return env === "sandbox"
    ? "https://sandbox.aamarpay.com"
    : "https://secure.aamarpay.com";
}

export type AamarpayCredentials = {
  storeId: string;
  signatureKey: string;
};

export async function aamarpayCreatePayment(
  env: AamarpayEnv,
  creds: AamarpayCredentials,
  input: Record<string, string | number>,
) {
  try {
    const res = await fetch(`${getAamarpayBaseUrl(env)}/jsonpost.php`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        store_id: creds.storeId.trim(),
        signature_key: creds.signatureKey.trim(),
        type: "json",
        ...input,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, any>;
    if (!res.ok || !json.payment_url) {
      return {
        ok: false as const,
        error: json.result || `aamarPay payment init failed (${res.status}).`,
      };
    }
    return { ok: true as const, data: json };
  } catch (err) {
    return {
      ok: false as const,
      error:
        err instanceof Error ? err.message : "Could not reach aamarPay API.",
    };
  }
}

export async function aamarpayVerifyTransaction(
  env: AamarpayEnv,
  creds: AamarpayCredentials,
  requestId: string,
) {
  const qs = new URLSearchParams({
    request_id: requestId,
    store_id: creds.storeId.trim(),
    signature_key: creds.signatureKey.trim(),
    type: "json",
  });
  try {
    const res = await fetch(
      `${getAamarpayBaseUrl(env)}/api/v1/trxcheck/request.php?${qs.toString()}`,
      { method: "GET", signal: AbortSignal.timeout(12_000) },
    );
    const json = (await res.json().catch(() => ({}))) as Record<string, any>;
    if (!res.ok) {
      return {
        ok: false as const,
        error: `aamarPay verification failed (${res.status}).`,
      };
    }
    return { ok: true as const, data: json };
  } catch (err) {
    return {
      ok: false as const,
      error:
        err instanceof Error ? err.message : "Could not reach aamarPay API.",
    };
  }
}

async function resolveAamarpaySession(orgId: number): Promise<
  | { ok: true; env: AamarpayEnv; creds: AamarpayCredentials }
  | { ok: false; error: string }
> {
  const conn: any = await OrganizationIntegrationModel.findOne({
    where: {
      organization: orgId,
      integration: "aamarpay",
      status: "active",
    },
  });
  if (!conn) {
    return {
      ok: false,
      error: "No active aamarPay connection found for this organization.",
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
  const env: AamarpayEnv =
    parsed.env === "sandbox" ? "sandbox" : "production";
  const storeId = String(parsed.storeId ?? "").trim();
  const signatureKey = String(
    parsed.signatureKey ?? parsed.secret ?? "",
  ).trim();
  if (!storeId || !signatureKey) {
    return {
      ok: false,
      error: "aamarPay credentials are incomplete. Please reconnect.",
    };
  }
  return { ok: true, env, creds: { storeId, signatureKey } };
}

export async function createAamarpayLink(
  orgId: number,
  input: Record<string, string | number>,
) {
  const s = await resolveAamarpaySession(orgId);
  if (!s.ok) return s;
  return aamarpayCreatePayment(s.env, s.creds, input);
}

export async function verifyAamarpayPayment(orgId: number, requestId: string) {
  const s = await resolveAamarpaySession(orgId);
  if (!s.ok) return s;
  return aamarpayVerifyTransaction(s.env, s.creds, requestId);
}
