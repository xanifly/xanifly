import { OrganizationIntegrationModel } from "xanos";

export type SquareEnv = "production" | "sandbox";

export function getSquareBaseUrl(env: SquareEnv = "production"): string {
  return env === "sandbox"
    ? "https://connect.squareupsandbox.com"
    : "https://connect.squareup.com";
}

async function squareFetch<T>(
  env: SquareEnv,
  accessToken: string,
  path: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number }> {
  if (!accessToken.trim()) {
    return {
      ok: false,
      status: 400,
      error: "Square Access Token is required.",
    };
  }
  try {
    const res = await fetch(`${getSquareBaseUrl(env)}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${accessToken.trim()}`,
        "Square-Version": "2024-10-17",
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(12_000),
    });
    const json = (await res.json().catch(() => ({}))) as T & {
      errors?: Array<{ detail?: string }>;
    };
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error:
          json?.errors?.[0]?.detail || `Square API error (${res.status}).`,
      };
    }
    return { ok: true, data: json };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error: err instanceof Error ? err.message : "Could not reach Square API.",
    };
  }
}

export async function squareListLocations(
  env: SquareEnv,
  accessToken: string,
) {
  return squareFetch<{ locations?: Array<{ id: string; name: string }> }>(
    env,
    accessToken,
    "/v2/locations",
    { method: "GET" },
  );
}

export async function squareCreatePayment(
  env: SquareEnv,
  accessToken: string,
  payload: Record<string, any>,
) {
  return squareFetch<Record<string, any>>(env, accessToken, "/v2/payments", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

async function resolveSquareSession(orgId: number): Promise<
  | { ok: true; env: SquareEnv; accessToken: string; locationId?: string }
  | { ok: false; error: string }
> {
  const conn: any = await OrganizationIntegrationModel.findOne({
    where: { organization: orgId, integration: "square", status: "active" },
  });
  if (!conn) {
    return {
      ok: false,
      error: "No active Square connection found for this organization.",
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
  const env: SquareEnv = parsed.env === "sandbox" ? "sandbox" : "production";
  const accessToken = String(parsed.accessToken ?? parsed.secret ?? "").trim();
  const locationId = parsed.locationId
    ? String(parsed.locationId).trim()
    : undefined;
  if (!accessToken) {
    return {
      ok: false,
      error: "Square Access Token is missing. Please reconnect.",
    };
  }
  return { ok: true, env, accessToken, locationId };
}

export async function createSquarePayment(
  orgId: number,
  payload: Record<string, any>,
) {
  const s = await resolveSquareSession(orgId);
  if (!s.ok) return s;
  return squareCreatePayment(s.env, s.accessToken, payload);
}
