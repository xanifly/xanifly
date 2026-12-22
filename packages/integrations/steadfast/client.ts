import { OrganizationIntegrationModel } from "xanos";

const STEADFAST_BASE_URL = "https://portal.packzy.com/api/v1";

export type SteadfastCredentials = {
  apiKey: string;
  secretKey: string;
};

export type SteadfastOrderInput = {
  invoice: string;
  recipient_name: string;
  recipient_phone: string;
  recipient_address: string;
  cod_amount: number;
  note?: string;
  item_description?: string;
  item_quantity?: number;
};

export type SteadfastConsignment = {
  consignment_id: number;
  invoice: string;
  tracking_code: string;
  recipient_name: string;
  recipient_phone: string;
  recipient_address: string;
  cod_amount: number;
  status: string;
  note?: string | null;
};

function makeHeaders(creds: SteadfastCredentials): HeadersInit {
  return {
    "Api-Key": creds.apiKey.trim(),
    "Secret-Key": creds.secretKey.trim(),
    "Content-Type": "application/json",
    Accept: "application/json",
  };
}

async function steadfastFetch<T>(
  path: string,
  creds: SteadfastCredentials,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number }> {
  if (!creds.apiKey.trim() || !creds.secretKey.trim()) {
    return {
      ok: false,
      status: 400,
      error: "Steadfast Api-Key and Secret-Key are required.",
    };
  }
  try {
    const res = await fetch(`${STEADFAST_BASE_URL}${path}`, {
      ...init,
      headers: {
        ...makeHeaders(creds),
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(12_000),
    });

    const json = (await res.json().catch(() => ({}))) as T & {
      status?: number;
      message?: string;
      errors?: Record<string, string[]>;
    };

    if (!res.ok) {
      const firstErr = json?.errors
        ? Object.values(json.errors).flat()[0]
        : undefined;
      return {
        ok: false,
        status: res.status,
        error:
          firstErr ||
          json?.message ||
          `Steadfast API error (${res.status}).`,
      };
    }

    return { ok: true, data: json };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error:
        err instanceof Error
          ? err.message
          : "Could not reach Steadfast API.",
    };
  }
}

export async function steadfastGetBalance(
  creds: SteadfastCredentials,
): Promise<
  { ok: true; balance: number } | { ok: false; error: string; status: number }
> {
  const res = await steadfastFetch<{
    status?: number;
    current_balance?: number;
  }>("/get_balance", creds, { method: "GET" });
  if (!res.ok) return res;
  if (typeof res.data?.current_balance !== "number") {
    return {
      ok: false,
      status: 401,
      error: "Invalid Steadfast API credentials (no balance returned).",
    };
  }
  return { ok: true, balance: res.data.current_balance };
}

export async function steadfastCreateOrder(
  creds: SteadfastCredentials,
  input: SteadfastOrderInput,
): Promise<
  | { ok: true; consignment: SteadfastConsignment }
  | { ok: false; error: string; status: number }
> {
  const res = await steadfastFetch<{
    status?: number;
    message?: string;
    consignment?: SteadfastConsignment;
  }>("/create_order", creds, {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (!res.ok) return res;
  if (!res.data?.consignment) {
    return {
      ok: false,
      status: 400,
      error: res.data?.message || "Steadfast did not return a consignment.",
    };
  }
  return { ok: true, consignment: res.data.consignment };
}

export async function steadfastCreateBulkOrders(
  creds: SteadfastCredentials,
  items: SteadfastOrderInput[],
): Promise<
  { ok: true; data: unknown } | { ok: false; error: string; status: number }
> {
  return steadfastFetch("/create_order/bulk-order", creds, {
    method: "POST",
    body: JSON.stringify({ data: items }),
  });
}

export async function steadfastStatusByInvoice(
  creds: SteadfastCredentials,
  invoice: string,
) {
  return steadfastFetch<{ status?: number; delivery_status?: string }>(
    `/status_by_invoice/${encodeURIComponent(invoice)}`,
    creds,
    { method: "GET" },
  );
}

export async function steadfastStatusByCid(
  creds: SteadfastCredentials,
  cid: string | number,
) {
  return steadfastFetch<{ status?: number; delivery_status?: string }>(
    `/status_by_cid/${encodeURIComponent(String(cid))}`,
    creds,
    { method: "GET" },
  );
}

export async function steadfastStatusByTrackingCode(
  creds: SteadfastCredentials,
  trackingCode: string,
) {
  return steadfastFetch<{ status?: number; delivery_status?: string }>(
    `/status_by_trackingcode/${encodeURIComponent(trackingCode)}`,
    creds,
    { method: "GET" },
  );
}

// ---------------------------------------------------------------------------
// Org-aware helpers (used by @xanos/orders & @xanos/shipments)
// ---------------------------------------------------------------------------

export async function resolveSteadfastCredentials(
  orgId: number,
  connectionId?: number,
): Promise<
  | { ok: true; creds: SteadfastCredentials; connectionId: number }
  | { ok: false; error: string }
> {
  const where: Record<string, any> = {
    organization: orgId,
    integration: "steadfast",
    status: "active",
  };
  if (connectionId) where.id = connectionId;

  const conn: any = await OrganizationIntegrationModel.findOne({ where });
  if (!conn) {
    return {
      ok: false,
      error: "No active Steadfast Courier connection found for this organization.",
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

  const apiKey = String(parsed.apiKey ?? conn.identifier ?? "").trim();
  const secretKey = String(parsed.secretKey ?? parsed.secret ?? "").trim();
  if (!apiKey || !secretKey) {
    return {
      ok: false,
      error: "Steadfast Api-Key or Secret-Key is missing. Please reconnect.",
    };
  }

  return {
    ok: true,
    creds: { apiKey, secretKey },
    connectionId: Number(conn.id),
  };
}

export async function getSteadfastBalance(orgId: number) {
  const resolved = await resolveSteadfastCredentials(orgId);
  if (!resolved.ok) return resolved;
  return steadfastGetBalance(resolved.creds);
}

export async function createSteadfastOrder(
  orgId: number,
  input: SteadfastOrderInput,
) {
  const resolved = await resolveSteadfastCredentials(orgId);
  if (!resolved.ok) return resolved;
  return steadfastCreateOrder(resolved.creds, input);
}

export async function getSteadfastStatusByInvoice(
  orgId: number,
  invoice: string,
) {
  const resolved = await resolveSteadfastCredentials(orgId);
  if (!resolved.ok) return resolved;
  return steadfastStatusByInvoice(resolved.creds, invoice);
}
