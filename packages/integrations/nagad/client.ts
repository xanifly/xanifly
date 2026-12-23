import { OrganizationIntegrationModel } from "xanos";

export type NagadEnv = "production" | "sandbox";

export function getNagadBaseUrl(env: NagadEnv = "production"): string {
  return env === "sandbox"
    ? "http://sandbox.mynagad.com:10080/remote-payment-gateway-1.0/api/dfs"
    : "https://api.mynagad.com/api/dfs";
}

export type NagadCredentials = {
  merchantId: string;
  merchantNumber?: string;
  publicKey: string;
  privateKey: string;
};

export async function nagadVerifyPayment(
  env: NagadEnv,
  paymentRefId: string,
): Promise<{ ok: true; data: Record<string, any> } | { ok: false; error: string }> {
  if (!paymentRefId.trim()) {
    return { ok: false, error: "Payment Reference ID is required." };
  }
  try {
    const res = await fetch(
      `${getNagadBaseUrl(env)}/verify/payment/${encodeURIComponent(paymentRefId.trim())}`,
      {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(12_000),
      },
    );
    const json = (await res.json().catch(() => ({}))) as Record<string, any>;
    if (!res.ok) {
      return {
        ok: false,
        error: json.message || `Nagad verify failed (${res.status}).`,
      };
    }
    return { ok: true, data: json };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not reach Nagad API.",
    };
  }
}

export async function resolveNagadSession(orgId: number): Promise<
  | { ok: true; env: NagadEnv; creds: NagadCredentials }
  | { ok: false; error: string }
> {
  const conn: any = await OrganizationIntegrationModel.findOne({
    where: { organization: orgId, integration: "nagad", status: "active" },
  });
  if (!conn) {
    return {
      ok: false,
      error: "No active Nagad Merchant connection found for this organization.",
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
  const env: NagadEnv = parsed.env === "sandbox" ? "sandbox" : "production";
  const merchantId = String(parsed.merchantId ?? "").trim();
  const merchantNumber = parsed.merchantNumber
    ? String(parsed.merchantNumber).trim()
    : undefined;
  const publicKey = String(parsed.publicKey ?? "").trim();
  const privateKey = String(parsed.privateKey ?? parsed.secret ?? "").trim();
  if (!merchantId || !publicKey || !privateKey) {
    return {
      ok: false,
      error: "Nagad credentials are incomplete. Please reconnect.",
    };
  }
  return {
    ok: true,
    env,
    creds: { merchantId, merchantNumber, publicKey, privateKey },
  };
}
