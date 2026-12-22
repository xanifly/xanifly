import { OrganizationIntegrationModel } from "xanos";

export type PaperflyEnv = "production" | "sandbox";

export function getPaperflyBaseUrl(env: PaperflyEnv = "production"): string {
  return env === "sandbox"
    ? "https://sandbox.paperfly-bd.com"
    : "https://api.paperfly.com.bd";
}

export type PaperflyCredentials = {
  username: string;
  password: string;
  paperflyKey: string;
};

export type PaperflyOrderInput = {
  merOrderRef: string;
  pickMerchantName: string;
  pickMerchantAddress: string;
  pickMerchantThana: string;
  pickMerchantDistrict: string;
  pickupMerchantPhone: string;
  productSizeWeight: string;
  productBrief: string;
  packagePrice: string;
  deliveryOption: "regular" | "express";
  custname: string;
  custaddress: string;
  customerThana: string;
  customerDistrict: string;
  custPhone: string;
  max_weight?: string;
};

function buildPaperflyHeaders(creds: PaperflyCredentials): Record<string, string> {
  const basic = Buffer.from(`${creds.username}:${creds.password}`).toString(
    "base64",
  );
  return {
    Authorization: `Basic ${basic}`,
    paperflykey: creds.paperflyKey.trim(),
    "Content-Type": "application/json",
    Accept: "application/json",
  };
}

async function paperflyFetch<T>(
  env: PaperflyEnv,
  creds: PaperflyCredentials,
  path: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number }> {
  if (
    !creds.username.trim() ||
    !creds.password.trim() ||
    !creds.paperflyKey.trim()
  ) {
    return {
      ok: false,
      status: 400,
      error: "Paperfly Username, Password, and PaperflyKey are required.",
    };
  }
  try {
    const res = await fetch(`${getPaperflyBaseUrl(env)}${path}`, {
      ...init,
      headers: {
        ...buildPaperflyHeaders(creds),
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(12_000),
    });
    const json = (await res.json().catch(() => ({}))) as T & {
      error?: { message?: string };
      message?: string;
    };
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error:
          json?.error?.message ||
          json?.message ||
          `Paperfly API error (${res.status}).`,
      };
    }
    return { ok: true, data: json };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error:
        err instanceof Error ? err.message : "Could not reach Paperfly API.",
    };
  }
}

export async function paperflyCreateOrder(
  env: PaperflyEnv,
  creds: PaperflyCredentials,
  input: PaperflyOrderInput,
) {
  return paperflyFetch<{
    response_code?: number;
    success?: { message?: string; tracking_number?: string };
  }>(env, creds, "/merchant/api/service/new_order.php", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function paperflyTrackOrder(
  env: PaperflyEnv,
  creds: PaperflyCredentials,
  referenceNumber: string,
) {
  return paperflyFetch<{
    response_code?: number;
    success?: { trackingStatus?: Array<Record<string, any>> };
  }>(env, creds, "/API-Order-Tracking", {
    method: "POST",
    body: JSON.stringify({ ReferenceNumber: referenceNumber }),
  });
}

export async function paperflyCancelOrder(
  env: PaperflyEnv,
  creds: PaperflyCredentials,
  orderId: string,
) {
  return paperflyFetch<{ response_code?: number; message?: string }>(
    env,
    creds,
    "/api/v1/cancel-order/",
    {
      method: "POST",
      body: JSON.stringify({ order_id: orderId }),
    },
  );
}

// ---------------------------------------------------------------------------
// Org-aware helpers (used by @xanos/orders & @xanos/shipments)
// ---------------------------------------------------------------------------

async function resolvePaperflySession(orgId: number): Promise<
  | { ok: true; env: PaperflyEnv; creds: PaperflyCredentials }
  | { ok: false; error: string }
> {
  const conn: any = await OrganizationIntegrationModel.findOne({
    where: { organization: orgId, integration: "paperfly", status: "active" },
  });
  if (!conn) {
    return {
      ok: false,
      error: "No active Paperfly connection found for this organization.",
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
  const env: PaperflyEnv = parsed.env === "sandbox" ? "sandbox" : "production";
  const username = String(parsed.username ?? "").trim();
  const password = String(parsed.password ?? parsed.secret ?? "").trim();
  const paperflyKey = String(parsed.paperflyKey ?? "").trim();
  if (!username || !password || !paperflyKey) {
    return {
      ok: false,
      error: "Paperfly credentials are incomplete. Please reconnect.",
    };
  }
  return { ok: true, env, creds: { username, password, paperflyKey } };
}

export async function createPaperflyOrder(
  orgId: number,
  input: PaperflyOrderInput,
) {
  const s = await resolvePaperflySession(orgId);
  if (!s.ok) return s;
  return paperflyCreateOrder(s.env, s.creds, input);
}

export async function trackPaperflyOrder(
  orgId: number,
  referenceNumber: string,
) {
  const s = await resolvePaperflySession(orgId);
  if (!s.ok) return s;
  return paperflyTrackOrder(s.env, s.creds, referenceNumber);
}
