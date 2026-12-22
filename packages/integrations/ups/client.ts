import { OrganizationIntegrationModel } from "xanos";

export type UpsEnv = "production" | "sandbox";

export function getUpsBaseUrl(env: UpsEnv = "production"): string {
  return env === "sandbox"
    ? "https://wwwcie.ups.com"
    : "https://onlinetools.ups.com";
}

export type UpsCredentials = {
  clientId: string;
  clientSecret: string;
  accountNumber?: string;
};

export async function upsIssueToken(
  env: UpsEnv,
  creds: UpsCredentials,
): Promise<
  | { ok: true; accessToken: string; expiresIn: number }
  | { ok: false; error: string }
> {
  if (!creds.clientId.trim() || !creds.clientSecret.trim()) {
    return {
      ok: false,
      error: "UPS Client ID and Client Secret are required.",
    };
  }
  const basic = Buffer.from(
    `${creds.clientId.trim()}:${creds.clientSecret.trim()}`,
  ).toString("base64");
  try {
    const res = await fetch(`${getUpsBaseUrl(env)}/security/v1/oauth/token`, {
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
      expires_in?: string | number;
      response?: { errors?: Array<{ message?: string }> };
    };
    if (!res.ok || !json.access_token) {
      return {
        ok: false,
        error:
          json?.response?.errors?.[0]?.message ||
          `UPS OAuth error (${res.status}).`,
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
        err instanceof Error ? err.message : "Could not reach UPS OAuth API.",
    };
  }
}

async function upsFetch<T>(
  env: UpsEnv,
  accessToken: string,
  path: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number }> {
  try {
    const res = await fetch(`${getUpsBaseUrl(env)}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        transId: `xanifly-${Date.now()}`,
        transactionSrc: "Xanifly",
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => ({}))) as T & {
      response?: { errors?: Array<{ message?: string }> };
    };
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error:
          json?.response?.errors?.[0]?.message ||
          `UPS API error (${res.status}).`,
      };
    }
    return { ok: true, data: json };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error: err instanceof Error ? err.message : "Could not reach UPS API.",
    };
  }
}

export async function upsCreateShipment(
  env: UpsEnv,
  creds: UpsCredentials,
  payload: Record<string, any>,
) {
  const tok = await upsIssueToken(env, creds);
  if (!tok.ok) return { ok: false as const, status: 401, error: tok.error };
  return upsFetch<Record<string, any>>(
    env,
    tok.accessToken,
    "/api/shipments/v2403/ship",
    { method: "POST", body: JSON.stringify(payload) },
  );
}

export async function upsTrackShipment(
  env: UpsEnv,
  creds: UpsCredentials,
  inquiryNumber: string,
) {
  const tok = await upsIssueToken(env, creds);
  if (!tok.ok) return { ok: false as const, status: 401, error: tok.error };
  return upsFetch<Record<string, any>>(
    env,
    tok.accessToken,
    `/api/track/v1/details/${encodeURIComponent(inquiryNumber)}`,
    { method: "GET" },
  );
}

async function resolveUpsSession(orgId: number): Promise<
  | { ok: true; env: UpsEnv; creds: UpsCredentials }
  | { ok: false; error: string }
> {
  const conn: any = await OrganizationIntegrationModel.findOne({
    where: { organization: orgId, integration: "ups", status: "active" },
  });
  if (!conn) {
    return {
      ok: false,
      error: "No active UPS connection found for this organization.",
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
  const env: UpsEnv = parsed.env === "sandbox" ? "sandbox" : "production";
  const clientId = String(parsed.clientId ?? "").trim();
  const clientSecret = String(parsed.clientSecret ?? parsed.secret ?? "").trim();
  const accountNumber = parsed.accountNumber
    ? String(parsed.accountNumber).trim()
    : undefined;
  if (!clientId || !clientSecret) {
    return {
      ok: false,
      error: "UPS credentials are incomplete. Please reconnect.",
    };
  }
  return { ok: true, env, creds: { clientId, clientSecret, accountNumber } };
}

export async function createUpsShipment(
  orgId: number,
  payload: Record<string, any>,
) {
  const s = await resolveUpsSession(orgId);
  if (!s.ok) return s;
  return upsCreateShipment(s.env, s.creds, payload);
}

export async function trackUpsShipment(orgId: number, inquiryNumber: string) {
  const s = await resolveUpsSession(orgId);
  if (!s.ok) return s;
  return upsTrackShipment(s.env, s.creds, inquiryNumber);
}
