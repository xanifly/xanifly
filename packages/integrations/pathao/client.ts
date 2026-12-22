import { OrganizationIntegrationModel } from "xanos";

export type PathaoEnv = "production" | "sandbox";

export function getPathaoBaseUrl(env: PathaoEnv = "production"): string {
  return env === "sandbox"
    ? "https://courier-api-sandbox.pathao.com"
    : "https://api-hermes.pathao.com";
}

export type PathaoCredentials = {
  env: PathaoEnv;
  clientId: string;
  clientSecret: string;
  username: string;
  password: string;
};

export type PathaoStore = {
  store_id: number;
  store_name: string;
  store_address: string;
  is_active: number;
  city_id: number;
  zone_id: number;
  hub_id: number;
  is_default_store?: boolean;
};

export type PathaoOrderInput = {
  store_id: number;
  merchant_order_id?: string;
  recipient_name: string;
  recipient_phone: string;
  recipient_address: string;
  recipient_city?: number;
  recipient_zone?: number;
  recipient_area?: number;
  delivery_type: 48 | 12; // 48 = Normal, 12 = On Demand
  item_type: 1 | 2; // 1 = Document, 2 = Parcel
  special_instruction?: string;
  item_quantity: number;
  item_weight: number; // kg
  item_description?: string;
  amount_to_collect: number;
};

export async function pathaoIssueToken(
  creds: PathaoCredentials,
): Promise<
  | {
      ok: true;
      accessToken: string;
      refreshToken: string | null;
      expiresIn: number;
    }
  | { ok: false; error: string }
> {
  const baseUrl = getPathaoBaseUrl(creds.env);
  try {
    const res = await fetch(`${baseUrl}/aladdin/api/v1/issue-token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        client_id: creds.clientId.trim(),
        client_secret: creds.clientSecret.trim(),
        username: creds.username.trim(),
        password: creds.password,
        grant_type: "password",
      }),
      signal: AbortSignal.timeout(12_000),
    });

    const data = (await res.json().catch(() => ({}))) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      message?: string;
    };
    if (!res.ok || !data.access_token) {
      return {
        ok: false,
        error: data?.message || `Pathao authentication failed (${res.status}).`,
      };
    }

    return {
      ok: true,
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? null,
      expiresIn: Number(data.expires_in ?? 0),
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Could not reach Pathao API.",
    };
  }
}

async function pathaoAuthedFetch<T>(
  env: PathaoEnv,
  accessToken: string,
  path: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  const baseUrl = getPathaoBaseUrl(env);
  try {
    const res = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(12_000),
    });
    const json = (await res.json().catch(() => ({}))) as {
      data?: T;
      message?: string;
      errors?: Record<string, string[]>;
    };
    if (!res.ok) {
      const firstErr = json?.errors
        ? Object.values(json.errors).flat()[0]
        : undefined;
      return {
        ok: false,
        error: firstErr || json?.message || `Pathao API error (${res.status}).`,
      };
    }
    return { ok: true, data: (json.data ?? json) as T };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Could not reach Pathao API.",
    };
  }
}

export async function pathaoGetStores(env: PathaoEnv, accessToken: string) {
  const res = await pathaoAuthedFetch<{ data?: PathaoStore[] } | PathaoStore[]>(
    env,
    accessToken,
    "/aladdin/api/v1/stores",
  );
  if (!res.ok) return res;
  const list = Array.isArray(res.data)
    ? res.data
    : Array.isArray(res.data?.data)
      ? res.data.data
      : [];
  return { ok: true as const, stores: list };
}

export async function pathaoGetCities(env: PathaoEnv, accessToken: string) {
  return pathaoAuthedFetch(env, accessToken, "/aladdin/api/v1/city-list");
}

export async function pathaoGetZones(
  env: PathaoEnv,
  accessToken: string,
  cityId: number,
) {
  return pathaoAuthedFetch(
    env,
    accessToken,
    `/aladdin/api/v1/cities/${encodeURIComponent(String(cityId))}/zone-list`,
  );
}

export async function pathaoGetAreas(
  env: PathaoEnv,
  accessToken: string,
  zoneId: number,
) {
  return pathaoAuthedFetch(
    env,
    accessToken,
    `/aladdin/api/v1/zones/${encodeURIComponent(String(zoneId))}/area-list`,
  );
}

export async function pathaoCreateOrder(
  env: PathaoEnv,
  accessToken: string,
  input: PathaoOrderInput,
) {
  return pathaoAuthedFetch<{
    consignment_id?: string;
    merchant_order_id?: string;
    order_status?: string;
    delivery_fee?: number;
  }>(env, accessToken, "/aladdin/api/v1/orders", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function pathaoGetOrderInfo(
  env: PathaoEnv,
  accessToken: string,
  consignmentId: string,
) {
  return pathaoAuthedFetch(
    env,
    accessToken,
    `/aladdin/api/v1/orders/${encodeURIComponent(consignmentId)}/info`,
  );
}

// ---------------------------------------------------------------------------
// Org-aware helpers (used by @xanos/orders & @xanos/shipments)
// ---------------------------------------------------------------------------

async function resolvePathaoSession(orgId: number): Promise<
  | { ok: true; env: PathaoEnv; accessToken: string; storeId: number | null }
  | { ok: false; error: string }
> {
  const conn: any = await OrganizationIntegrationModel.findOne({
    where: { organization: orgId, integration: "pathao", status: "active" },
  });
  if (!conn) {
    return {
      ok: false,
      error: "No active Pathao Courier connection found for this organization.",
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

  const env: PathaoEnv = parsed.env === "sandbox" ? "sandbox" : "production";
  const clientId = String(parsed.clientId ?? conn.identifier ?? "").trim();
  const clientSecret = String(parsed.clientSecret ?? "").trim();
  const username = String(parsed.username ?? "").trim();
  const password = String(parsed.password ?? "");

  if (parsed.accessToken) {
    return {
      ok: true,
      env,
      accessToken: String(parsed.accessToken),
      storeId: parsed.defaultStoreId ? Number(parsed.defaultStoreId) : null,
    };
  }

  if (!clientId || !clientSecret || !username || !password) {
    return {
      ok: false,
      error: "Pathao credentials are incomplete. Please reconnect.",
    };
  }

  const issued = await pathaoIssueToken({
    env,
    clientId,
    clientSecret,
    username,
    password,
  });
  if (!issued.ok) return issued;

  return {
    ok: true,
    env,
    accessToken: issued.accessToken,
    storeId: parsed.defaultStoreId ? Number(parsed.defaultStoreId) : null,
  };
}

export async function getPathaoStores(orgId: number) {
  const s = await resolvePathaoSession(orgId);
  if (!s.ok) return s;
  return pathaoGetStores(s.env, s.accessToken);
}

export async function createPathaoOrder(orgId: number, input: PathaoOrderInput) {
  const s = await resolvePathaoSession(orgId);
  if (!s.ok) return s;
  return pathaoCreateOrder(s.env, s.accessToken, input);
}

export async function getPathaoOrderInfo(orgId: number, consignmentId: string) {
  const s = await resolvePathaoSession(orgId);
  if (!s.ok) return s;
  return pathaoGetOrderInfo(s.env, s.accessToken, consignmentId);
}
