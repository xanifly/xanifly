import { OrganizationIntegrationModel } from "xanos";

const EASYPOST_BASE_URL = "https://api.easypost.com/v2";

async function easypostFetch<T>(
  apiKey: string,
  path: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number }> {
  if (!apiKey.trim()) {
    return {
      ok: false,
      status: 400,
      error: "EasyPost API Key is required.",
    };
  }
  const basic = Buffer.from(`${apiKey.trim()}:`).toString("base64");
  try {
    const res = await fetch(`${EASYPOST_BASE_URL}${path}`, {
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
      error?: { message?: string };
    };
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error:
          json?.error?.message || `EasyPost API error (${res.status}).`,
      };
    }
    return { ok: true, data: json };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error:
        err instanceof Error ? err.message : "Could not reach EasyPost API.",
    };
  }
}

export async function easypostListAddresses(apiKey: string) {
  return easypostFetch<{ addresses?: Array<Record<string, any>> }>(
    apiKey,
    "/addresses?page_size=5",
    { method: "GET" },
  );
}

export async function easypostCreateShipment(
  apiKey: string,
  shipment: Record<string, any>,
) {
  return easypostFetch<Record<string, any>>(apiKey, "/shipments", {
    method: "POST",
    body: JSON.stringify({ shipment }),
  });
}

export async function easypostBuyShipment(
  apiKey: string,
  shipmentId: string,
  rateId: string,
) {
  return easypostFetch<Record<string, any>>(
    apiKey,
    `/shipments/${encodeURIComponent(shipmentId)}/buy`,
    {
      method: "POST",
      body: JSON.stringify({ rate: { id: rateId } }),
    },
  );
}

export async function easypostCreateTracker(
  apiKey: string,
  trackingCode: string,
  carrier?: string,
) {
  return easypostFetch<Record<string, any>>(apiKey, "/trackers", {
    method: "POST",
    body: JSON.stringify({
      tracker: {
        tracking_code: trackingCode,
        ...(carrier ? { carrier } : {}),
      },
    }),
  });
}

async function resolveEasypostKey(orgId: number): Promise<
  { ok: true; apiKey: string } | { ok: false; error: string }
> {
  const conn: any = await OrganizationIntegrationModel.findOne({
    where: { organization: orgId, integration: "easypost", status: "active" },
  });
  if (!conn) {
    return {
      ok: false,
      error: "No active EasyPost connection found for this organization.",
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
  const apiKey = String(parsed.apiKey ?? parsed.secret ?? "").trim();
  if (!apiKey) {
    return {
      ok: false,
      error: "EasyPost API Key is missing. Please reconnect.",
    };
  }
  return { ok: true, apiKey };
}

export async function createEasypostShipment(
  orgId: number,
  shipment: Record<string, any>,
) {
  const s = await resolveEasypostKey(orgId);
  if (!s.ok) return s;
  return easypostCreateShipment(s.apiKey, shipment);
}

export async function trackEasypostParcel(
  orgId: number,
  trackingCode: string,
  carrier?: string,
) {
  const s = await resolveEasypostKey(orgId);
  if (!s.ok) return s;
  return easypostCreateTracker(s.apiKey, trackingCode, carrier);
}
