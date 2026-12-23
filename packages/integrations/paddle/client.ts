import { OrganizationIntegrationModel } from "xanos";

export type PaddleEnv = "production" | "sandbox";

export function getPaddleBaseUrl(env: PaddleEnv = "production"): string {
  return env === "sandbox"
    ? "https://sandbox-api.paddle.com"
    : "https://api.paddle.com";
}

async function paddleFetch<T>(
  env: PaddleEnv,
  apiKey: string,
  path: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number }> {
  if (!apiKey.trim()) {
    return {
      ok: false,
      status: 400,
      error: "Paddle API Key is required.",
    };
  }
  try {
    const res = await fetch(`${getPaddleBaseUrl(env)}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${apiKey.trim()}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(12_000),
    });
    const json = (await res.json().catch(() => ({}))) as T & {
      error?: { detail?: string };
    };
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: json?.error?.detail || `Paddle API error (${res.status}).`,
      };
    }
    return { ok: true, data: json };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error: err instanceof Error ? err.message : "Could not reach Paddle API.",
    };
  }
}

export async function paddleListProducts(env: PaddleEnv, apiKey: string) {
  return paddleFetch<{ data?: Array<Record<string, any>> }>(
    env,
    apiKey,
    "/products?per_page=5",
    { method: "GET" },
  );
}

export async function paddleCreateTransaction(
  env: PaddleEnv,
  apiKey: string,
  payload: Record<string, any>,
) {
  return paddleFetch<Record<string, any>>(env, apiKey, "/transactions", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

async function resolvePaddleSession(orgId: number): Promise<
  | { ok: true; env: PaddleEnv; apiKey: string }
  | { ok: false; error: string }
> {
  const conn: any = await OrganizationIntegrationModel.findOne({
    where: { organization: orgId, integration: "paddle", status: "active" },
  });
  if (!conn) {
    return {
      ok: false,
      error: "No active Paddle connection found for this organization.",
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
  const env: PaddleEnv = parsed.env === "sandbox" ? "sandbox" : "production";
  const apiKey = String(parsed.apiKey ?? parsed.secret ?? "").trim();
  if (!apiKey) {
    return {
      ok: false,
      error: "Paddle API Key is missing. Please reconnect.",
    };
  }
  return { ok: true, env, apiKey };
}

export async function createPaddleTransaction(
  orgId: number,
  payload: Record<string, any>,
) {
  const s = await resolvePaddleSession(orgId);
  if (!s.ok) return s;
  return paddleCreateTransaction(s.env, s.apiKey, payload);
}
