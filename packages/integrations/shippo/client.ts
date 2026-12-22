import { OrganizationIntegrationModel } from "xanos";

const SHIPPO_BASE_URL = "https://api.goshippo.com";

async function shippoFetch<T>(
  apiToken: string,
  path: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number }> {
  if (!apiToken.trim()) {
    return {
      ok: false,
      status: 400,
      error: "Shippo API Token is required.",
    };
  }
  try {
    const res = await fetch(`${SHIPPO_BASE_URL}${path}`, {
      ...init,
      headers: {
        Authorization: `ShippoToken ${apiToken.trim()}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(12_000),
    });
    const json = (await res.json().catch(() => ({}))) as T & {
      detail?: string;
      message?: string;
    };
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error:
          json?.detail || json?.message || `Shippo API error (${res.status}).`,
      };
    }
    return { ok: true, data: json };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error: err instanceof Error ? err.message : "Could not reach Shippo API.",
    };
  }
}

export async function shippoListCarriers(apiToken: string) {
  return shippoFetch<{ results?: Array<Record<string, any>> }>(
    apiToken,
    "/carrier_accounts/?results=25",
    { method: "GET" },
  );
}

export async function shippoCreateShipment(
  apiToken: string,
  payload: Record<string, any>,
) {
  return shippoFetch<Record<string, any>>(apiToken, "/shipments/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function shippoBuyLabel(
  apiToken: string,
  payload: Record<string, any>,
) {
  return shippoFetch<Record<string, any>>(apiToken, "/transactions/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function shippoTrack(
  apiToken: string,
  carrier: string,
  trackingNumber: string,
) {
  return shippoFetch<Record<string, any>>(
    apiToken,
    `/tracks/${encodeURIComponent(carrier)}/${encodeURIComponent(trackingNumber)}`,
    { method: "GET" },
  );
}

async function resolveShippoToken(orgId: number): Promise<
  { ok: true; apiToken: string } | { ok: false; error: string }
> {
  const conn: any = await OrganizationIntegrationModel.findOne({
    where: { organization: orgId, integration: "shippo", status: "active" },
  });
  if (!conn) {
    return {
      ok: false,
      error: "No active Shippo connection found for this organization.",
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
  const apiToken = String(parsed.apiToken ?? parsed.secret ?? "").trim();
  if (!apiToken) {
    return {
      ok: false,
      error: "Shippo API Token is missing. Please reconnect.",
    };
  }
  return { ok: true, apiToken };
}

export async function createShippoShipment(
  orgId: number,
  payload: Record<string, any>,
) {
  const s = await resolveShippoToken(orgId);
  if (!s.ok) return s;
  return shippoCreateShipment(s.apiToken, payload);
}

export async function trackShippoParcel(
  orgId: number,
  carrier: string,
  trackingNumber: string,
) {
  const s = await resolveShippoToken(orgId);
  if (!s.ok) return s;
  return shippoTrack(s.apiToken, carrier, trackingNumber);
}
