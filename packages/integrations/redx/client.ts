import { OrganizationIntegrationModel } from "xanos";

export type RedxEnv = "production" | "sandbox";

export function getRedxBaseUrl(env: RedxEnv = "production"): string {
  return env === "sandbox"
    ? "https://sandbox.redx.com.bd/v1.0.0-beta"
    : "https://openapi.redx.com.bd/v1.0.0-beta";
}

export type RedxParcelInput = {
  customer_name: string;
  customer_phone: string;
  delivery_area: string;
  delivery_area_id: number;
  customer_address: string;
  merchant_invoice_id?: string;
  cash_collection_amount: number;
  parcel_weight: number; // grams
  instruction?: string;
  value: number;
  pickup_store_id?: number;
};

async function redxFetch<T>(
  env: RedxEnv,
  token: string,
  path: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number }> {
  if (!token.trim()) {
    return {
      ok: false,
      status: 400,
      error: "RedX API Access Token is required.",
    };
  }
  try {
    const res = await fetch(`${getRedxBaseUrl(env)}${path}`, {
      ...init,
      headers: {
        "API-ACCESS-TOKEN": `Bearer ${token.trim()}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(12_000),
    });
    const json = (await res.json().catch(() => ({}))) as T & {
      message?: string;
      validation_errors?: Array<{ message?: string }>;
    };
    if (!res.ok) {
      const valMsg = Array.isArray(json?.validation_errors)
        ? json.validation_errors[0]?.message
        : undefined;
      return {
        ok: false,
        status: res.status,
        error: valMsg || json?.message || `RedX API error (${res.status}).`,
      };
    }
    return { ok: true, data: json };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error:
        err instanceof Error ? err.message : "Could not reach RedX API.",
    };
  }
}

export async function redxGetPickupStores(env: RedxEnv, token: string) {
  return redxFetch<{
    pickup_stores?: Array<{
      id: number;
      name: string;
      address: string;
      phone: string;
      area_name: string;
    }>;
  }>(env, token, "/pickup/stores", { method: "GET" });
}

export async function redxGetAreas(
  env: RedxEnv,
  token: string,
  query?: { postCode?: string; districtName?: string },
) {
  const qs = new URLSearchParams();
  if (query?.postCode) qs.set("post_code", query.postCode);
  if (query?.districtName) qs.set("district_name", query.districtName);
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return redxFetch<{ areas?: Array<{ id: number; name: string; post_code?: number; district_name?: string }> }>(
    env,
    token,
    `/areas${suffix}`,
    { method: "GET" },
  );
}

export async function redxCreateParcel(
  env: RedxEnv,
  token: string,
  input: RedxParcelInput,
) {
  return redxFetch<{ tracking_id?: string }>(env, token, "/parcel", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function redxGetParcelInfo(
  env: RedxEnv,
  token: string,
  trackingId: string,
) {
  return redxFetch<{ parcel?: Record<string, any> }>(
    env,
    token,
    `/parcel/info/${encodeURIComponent(trackingId)}`,
    { method: "GET" },
  );
}

export async function redxTrackParcel(
  env: RedxEnv,
  token: string,
  trackingId: string,
) {
  return redxFetch<{ tracking?: Array<Record<string, any>> }>(
    env,
    token,
    `/parcel/track/${encodeURIComponent(trackingId)}`,
    { method: "GET" },
  );
}

// ---------------------------------------------------------------------------
// Org-aware helpers (used by @xanos/orders & @xanos/shipments)
// ---------------------------------------------------------------------------

async function resolveRedxSession(orgId: number): Promise<
  | { ok: true; env: RedxEnv; token: string }
  | { ok: false; error: string }
> {
  const conn: any = await OrganizationIntegrationModel.findOne({
    where: { organization: orgId, integration: "redx", status: "active" },
  });
  if (!conn) {
    return {
      ok: false,
      error: "No active RedX Logistics connection found for this organization.",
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
  const env: RedxEnv = parsed.env === "sandbox" ? "sandbox" : "production";
  const token = String(parsed.accessToken ?? parsed.secret ?? "").trim();
  if (!token) {
    return {
      ok: false,
      error: "RedX API Access Token is missing. Please reconnect.",
    };
  }
  return { ok: true, env, token };
}

export async function getRedxPickupStores(orgId: number) {
  const s = await resolveRedxSession(orgId);
  if (!s.ok) return s;
  return redxGetPickupStores(s.env, s.token);
}

export async function createRedxParcel(orgId: number, input: RedxParcelInput) {
  const s = await resolveRedxSession(orgId);
  if (!s.ok) return s;
  return redxCreateParcel(s.env, s.token, input);
}

export async function getRedxParcelInfo(orgId: number, trackingId: string) {
  const s = await resolveRedxSession(orgId);
  if (!s.ok) return s;
  return redxGetParcelInfo(s.env, s.token, trackingId);
}
