import { OrganizationIntegrationModel } from "xanos";

export type FedexEnv = "production" | "sandbox";

export function getFedexBaseUrl(env: FedexEnv = "production"): string {
  return env === "sandbox"
    ? "https://apis-sandbox.fedex.com"
    : "https://apis.fedex.com";
}

export type FedexCredentials = {
  clientId: string;
  clientSecret: string;
  accountNumber?: string;
};

export async function fedexIssueToken(
  env: FedexEnv,
  creds: FedexCredentials,
): Promise<
  | { ok: true; accessToken: string; expiresIn: number }
  | { ok: false; error: string }
> {
  if (!creds.clientId.trim() || !creds.clientSecret.trim()) {
    return {
      ok: false,
      error: "FedEx Client ID and Client Secret are required.",
    };
  }
  try {
    const body = new URLSearchParams({
      grant_type: "client_credentials",
      client_id: creds.clientId.trim(),
      client_secret: creds.clientSecret.trim(),
    });
    const res = await fetch(`${getFedexBaseUrl(env)}/oauth/token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: body.toString(),
      signal: AbortSignal.timeout(12_000),
    });
    const json = (await res.json().catch(() => ({}))) as {
      access_token?: string;
      expires_in?: number;
      errors?: Array<{ message?: string }>;
    };
    if (!res.ok || !json.access_token) {
      return {
        ok: false,
        error:
          json?.errors?.[0]?.message ||
          `FedEx OAuth error (${res.status}).`,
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
        err instanceof Error ? err.message : "Could not reach FedEx OAuth API.",
    };
  }
}

async function fedexFetch<T>(
  env: FedexEnv,
  accessToken: string,
  path: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number }> {
  try {
    const res = await fetch(`${getFedexBaseUrl(env)}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => ({}))) as T & {
      errors?: Array<{ message?: string }>;
    };
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error:
          json?.errors?.[0]?.message || `FedEx API error (${res.status}).`,
      };
    }
    return { ok: true, data: json };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error: err instanceof Error ? err.message : "Could not reach FedEx API.",
    };
  }
}

export async function fedexGetRates(
  env: FedexEnv,
  creds: FedexCredentials,
  payload: Record<string, any>,
) {
  const tok = await fedexIssueToken(env, creds);
  if (!tok.ok) return { ok: false as const, status: 401, error: tok.error };
  return fedexFetch<Record<string, any>>(
    env,
    tok.accessToken,
    "/rate/v1/rates/quotes",
    { method: "POST", body: JSON.stringify(payload) },
  );
}

export async function fedexCreateShipment(
  env: FedexEnv,
  creds: FedexCredentials,
  payload: Record<string, any>,
) {
  const tok = await fedexIssueToken(env, creds);
  if (!tok.ok) return { ok: false as const, status: 401, error: tok.error };
  return fedexFetch<Record<string, any>>(
    env,
    tok.accessToken,
    "/ship/v1/shipments",
    { method: "POST", body: JSON.stringify(payload) },
  );
}

export async function fedexTrackShipment(
  env: FedexEnv,
  creds: FedexCredentials,
  trackingNumber: string,
) {
  const tok = await fedexIssueToken(env, creds);
  if (!tok.ok) return { ok: false as const, status: 401, error: tok.error };
  return fedexFetch<Record<string, any>>(
    env,
    tok.accessToken,
    "/track/v1/trackingnumbers",
    {
      method: "POST",
      body: JSON.stringify({
        includeDetailedScans: true,
        trackingInfo: [{ trackingNumberInfo: { trackingNumber } }],
      }),
    },
  );
}

async function resolveFedexSession(orgId: number): Promise<
  | { ok: true; env: FedexEnv; creds: FedexCredentials }
  | { ok: false; error: string }
> {
  const conn: any = await OrganizationIntegrationModel.findOne({
    where: { organization: orgId, integration: "fedex", status: "active" },
  });
  if (!conn) {
    return {
      ok: false,
      error: "No active FedEx connection found for this organization.",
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
  const env: FedexEnv = parsed.env === "sandbox" ? "sandbox" : "production";
  const clientId = String(parsed.clientId ?? "").trim();
  const clientSecret = String(parsed.clientSecret ?? parsed.secret ?? "").trim();
  const accountNumber = parsed.accountNumber
    ? String(parsed.accountNumber).trim()
    : undefined;
  if (!clientId || !clientSecret) {
    return {
      ok: false,
      error: "FedEx credentials are incomplete. Please reconnect.",
    };
  }
  return { ok: true, env, creds: { clientId, clientSecret, accountNumber } };
}

export async function createFedexShipment(
  orgId: number,
  payload: Record<string, any>,
) {
  const s = await resolveFedexSession(orgId);
  if (!s.ok) return s;
  return fedexCreateShipment(s.env, s.creds, payload);
}

export async function trackFedexShipment(
  orgId: number,
  trackingNumber: string,
) {
  const s = await resolveFedexSession(orgId);
  if (!s.ok) return s;
  return fedexTrackShipment(s.env, s.creds, trackingNumber);
}
