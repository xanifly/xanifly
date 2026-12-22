import { OrganizationIntegrationModel } from "xanos";

export type DhlEnv = "production" | "sandbox";

export function getDhlBaseUrl(env: DhlEnv = "production"): string {
  return env === "sandbox"
    ? "https://express.api.dhl.com/mydhlapi/test"
    : "https://express.api.dhl.com/mydhlapi";
}

export type DhlCredentials = {
  apiKey: string;
  apiSecret: string;
  accountNumber?: string;
};

async function dhlFetch<T>(
  env: DhlEnv,
  creds: DhlCredentials,
  path: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number }> {
  if (!creds.apiKey.trim() || !creds.apiSecret.trim()) {
    return {
      ok: false,
      status: 400,
      error: "DHL API Key and API Secret are required.",
    };
  }
  const basic = Buffer.from(
    `${creds.apiKey.trim()}:${creds.apiSecret.trim()}`,
  ).toString("base64");
  try {
    const res = await fetch(`${getDhlBaseUrl(env)}${path}`, {
      ...init,
      headers: {
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => ({}))) as T & {
      detail?: string;
      title?: string;
      message?: string;
    };
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error:
          json?.detail ||
          json?.message ||
          json?.title ||
          `DHL Express API error (${res.status}).`,
      };
    }
    return { ok: true, data: json };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error:
        err instanceof Error ? err.message : "Could not reach DHL Express API.",
    };
  }
}

export async function dhlGetRates(
  env: DhlEnv,
  creds: DhlCredentials,
  query: Record<string, string>,
) {
  const qs = new URLSearchParams(query).toString();
  return dhlFetch<{ products?: Array<Record<string, any>> }>(
    env,
    creds,
    `/rates?${qs}`,
    { method: "GET" },
  );
}

export async function dhlCreateShipment(
  env: DhlEnv,
  creds: DhlCredentials,
  payload: Record<string, any>,
) {
  return dhlFetch<{
    shipmentTrackingNumber?: string;
    documents?: Array<Record<string, any>>;
  }>(env, creds, "/shipments", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function dhlTrackShipment(
  env: DhlEnv,
  creds: DhlCredentials,
  trackingNumber: string,
) {
  return dhlFetch<{ shipments?: Array<Record<string, any>> }>(
    env,
    creds,
    `/shipments/${encodeURIComponent(trackingNumber)}/tracking`,
    { method: "GET" },
  );
}

async function resolveDhlSession(orgId: number): Promise<
  | { ok: true; env: DhlEnv; creds: DhlCredentials }
  | { ok: false; error: string }
> {
  const conn: any = await OrganizationIntegrationModel.findOne({
    where: { organization: orgId, integration: "dhl", status: "active" },
  });
  if (!conn) {
    return {
      ok: false,
      error: "No active DHL Express connection found for this organization.",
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
  const env: DhlEnv = parsed.env === "sandbox" ? "sandbox" : "production";
  const apiKey = String(parsed.apiKey ?? "").trim();
  const apiSecret = String(parsed.apiSecret ?? parsed.secret ?? "").trim();
  const accountNumber = parsed.accountNumber
    ? String(parsed.accountNumber).trim()
    : undefined;
  if (!apiKey || !apiSecret) {
    return {
      ok: false,
      error: "DHL Express credentials are incomplete. Please reconnect.",
    };
  }
  return { ok: true, env, creds: { apiKey, apiSecret, accountNumber } };
}

export async function createDhlShipment(
  orgId: number,
  payload: Record<string, any>,
) {
  const s = await resolveDhlSession(orgId);
  if (!s.ok) return s;
  return dhlCreateShipment(s.env, s.creds, payload);
}

export async function trackDhlShipment(orgId: number, trackingNumber: string) {
  const s = await resolveDhlSession(orgId);
  if (!s.ok) return s;
  return dhlTrackShipment(s.env, s.creds, trackingNumber);
}
