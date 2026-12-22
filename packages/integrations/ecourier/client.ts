import { OrganizationIntegrationModel } from "xanos";

export type EcourierEnv = "production" | "staging";

export function getEcourierBaseUrl(env: EcourierEnv = "production"): string {
  return env === "staging"
    ? "https://staging.ecourier.com.bd/api"
    : "https://backoffice.ecourier.com.bd/api";
}

export type EcourierCredentials = {
  apiKey: string;
  apiSecret: string;
  userId: string;
};

export type EcourierOrderInput = {
  recipient_name: string;
  recipient_mobile: string;
  recipient_city: string;
  recipient_area: string;
  recipient_thana: string;
  recipient_address: string;
  package_code: string;
  product_price: number;
  payment_method: "COD" | "MPOS" | "CCRD" | "CPOS";
  recipient_landmark?: string;
  parcel_type?: string;
  requested_delivery_time?: string;
  delivery_hour?: string;
  recipient_zip?: string;
  product_id?: string;
  pick_address?: string;
  comments?: string;
  number_of_item?: number;
  actual_product_price?: number;
  pgw_txnid?: string;
  is_fragile?: 0 | 1;
  sending_type?: 1 | 2;
};

async function ecourierFetch<T>(
  env: EcourierEnv,
  creds: EcourierCredentials,
  path: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number }> {
  if (!creds.apiKey.trim() || !creds.apiSecret.trim() || !creds.userId.trim()) {
    return {
      ok: false,
      status: 400,
      error: "eCourier API Key, API Secret, and User ID are required.",
    };
  }
  try {
    const res = await fetch(`${getEcourierBaseUrl(env)}${path}`, {
      ...init,
      headers: {
        "API-KEY": creds.apiKey.trim(),
        "API-SECRET": creds.apiSecret.trim(),
        "USER-ID": creds.userId.trim(),
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(12_000),
    });
    const json = (await res.json().catch(() => ({}))) as T & {
      message?: string;
      errors?: unknown;
    };
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: json?.message || `eCourier API error (${res.status}).`,
      };
    }
    return { ok: true, data: json };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error:
        err instanceof Error ? err.message : "Could not reach eCourier API.",
    };
  }
}

export async function ecourierGetCityList(
  env: EcourierEnv,
  creds: EcourierCredentials,
) {
  return ecourierFetch<Array<{ name?: string; value?: string }>>(
    env,
    creds,
    "/city-list",
    { method: "POST" },
  );
}

export async function ecourierGetAreaList(
  env: EcourierEnv,
  creds: EcourierCredentials,
  city: string,
) {
  return ecourierFetch<{ message?: unknown }>(env, creds, "/area-list", {
    method: "POST",
    body: JSON.stringify({ city }),
  });
}

export async function ecourierCreateOrder(
  env: EcourierEnv,
  creds: EcourierCredentials,
  input: EcourierOrderInput,
) {
  return ecourierFetch<{
    ID?: string;
    message?: string;
    response_code?: number;
  }>(env, creds, "/order-place", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function ecourierTrackOrder(
  env: EcourierEnv,
  creds: EcourierCredentials,
  ecr: string,
) {
  return ecourierFetch<{
    query_data?: Record<string, any>;
    response_code?: number;
  }>(env, creds, "/track", {
    method: "POST",
    body: JSON.stringify({ ecr }),
  });
}

export async function ecourierCancelOrder(
  env: EcourierEnv,
  creds: EcourierCredentials,
  tracking: string,
  comment: string,
) {
  return ecourierFetch<{ message?: string; response_code?: number }>(
    env,
    creds,
    "/cancel-order",
    {
      method: "POST",
      body: JSON.stringify({ tracking, comment }),
    },
  );
}

// ---------------------------------------------------------------------------
// Org-aware helpers (used by @xanos/orders & @xanos/shipments)
// ---------------------------------------------------------------------------

async function resolveEcourierSession(orgId: number): Promise<
  | { ok: true; env: EcourierEnv; creds: EcourierCredentials }
  | { ok: false; error: string }
> {
  const conn: any = await OrganizationIntegrationModel.findOne({
    where: { organization: orgId, integration: "ecourier", status: "active" },
  });
  if (!conn) {
    return {
      ok: false,
      error: "No active eCourier connection found for this organization.",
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
  const env: EcourierEnv = parsed.env === "staging" ? "staging" : "production";
  const apiKey = String(parsed.apiKey ?? "").trim();
  const apiSecret = String(parsed.apiSecret ?? parsed.secret ?? "").trim();
  const userId = String(parsed.userId ?? "").trim();
  if (!apiKey || !apiSecret || !userId) {
    return {
      ok: false,
      error: "eCourier credentials are incomplete. Please reconnect.",
    };
  }
  return { ok: true, env, creds: { apiKey, apiSecret, userId } };
}

export async function createEcourierOrder(
  orgId: number,
  input: EcourierOrderInput,
) {
  const s = await resolveEcourierSession(orgId);
  if (!s.ok) return s;
  return ecourierCreateOrder(s.env, s.creds, input);
}

export async function trackEcourierOrder(orgId: number, ecr: string) {
  const s = await resolveEcourierSession(orgId);
  if (!s.ok) return s;
  return ecourierTrackOrder(s.env, s.creds, ecr);
}
