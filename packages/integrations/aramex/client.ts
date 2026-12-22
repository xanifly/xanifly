import { OrganizationIntegrationModel } from "xanos";

export type AramexEnv = "production" | "sandbox";

export function getAramexBaseUrl(env: AramexEnv = "production"): string {
  return env === "sandbox"
    ? "https://ws.dev.aramex.net/ShippingAPI.V2"
    : "https://ws.aramex.net/ShippingAPI.V2";
}

export type AramexCredentials = {
  userName: string;
  password: string;
  accountNumber: string;
  accountPin: string;
  accountEntity: string;
  accountCountryCode: string;
  version?: string;
};

function buildClientInfo(creds: AramexCredentials) {
  return {
    UserName: creds.userName.trim(),
    Password: creds.password.trim(),
    Version: creds.version?.trim() || "v1.0",
    AccountNumber: creds.accountNumber.trim(),
    AccountPin: creds.accountPin.trim(),
    AccountEntity: creds.accountEntity.trim(),
    AccountCountryCode: creds.accountCountryCode.trim().toUpperCase(),
  };
}

async function aramexPost<T>(
  env: AramexEnv,
  path: string,
  payload: Record<string, any>,
): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number }> {
  try {
    const res = await fetch(`${getAramexBaseUrl(env)}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => ({}))) as T & {
      HasErrors?: boolean;
      Notifications?: Array<{ Message?: string }>;
    };
    if (!res.ok || json?.HasErrors) {
      const msg = json?.Notifications?.[0]?.Message;
      return {
        ok: false,
        status: res.ok ? 400 : res.status,
        error: msg || `Aramex API error (${res.status}).`,
      };
    }
    return { ok: true, data: json };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error: err instanceof Error ? err.message : "Could not reach Aramex API.",
    };
  }
}

export async function aramexCreateShipments(
  env: AramexEnv,
  creds: AramexCredentials,
  shipments: Array<Record<string, any>>,
  labelInfo?: Record<string, any>,
) {
  return aramexPost<{ Shipments?: Array<Record<string, any>> }>(
    env,
    "/Shipping/Service_1_0.svc/json/CreateShipments",
    {
      ClientInfo: buildClientInfo(creds),
      Shipments: shipments,
      LabelInfo: labelInfo,
    },
  );
}

export async function aramexTrackShipments(
  env: AramexEnv,
  creds: AramexCredentials,
  shipmentNumbers: string[],
) {
  return aramexPost<{ TrackingResults?: Array<Record<string, any>> }>(
    env,
    "/Tracking/Service_1_0.svc/json/TrackShipments",
    {
      ClientInfo: buildClientInfo(creds),
      Shipments: shipmentNumbers,
      GetLastTrackingUpdateOnly: false,
    },
  );
}

async function resolveAramexSession(orgId: number): Promise<
  | { ok: true; env: AramexEnv; creds: AramexCredentials }
  | { ok: false; error: string }
> {
  const conn: any = await OrganizationIntegrationModel.findOne({
    where: { organization: orgId, integration: "aramex", status: "active" },
  });
  if (!conn) {
    return {
      ok: false,
      error: "No active Aramex connection found for this organization.",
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
  const env: AramexEnv = parsed.env === "sandbox" ? "sandbox" : "production";
  const userName = String(parsed.userName ?? "").trim();
  const password = String(parsed.password ?? parsed.secret ?? "").trim();
  const accountNumber = String(parsed.accountNumber ?? "").trim();
  const accountPin = String(parsed.accountPin ?? "").trim();
  const accountEntity = String(parsed.accountEntity ?? "").trim();
  const accountCountryCode = String(parsed.accountCountryCode ?? "").trim();
  if (
    !userName ||
    !password ||
    !accountNumber ||
    !accountPin ||
    !accountEntity ||
    !accountCountryCode
  ) {
    return {
      ok: false,
      error: "Aramex credentials are incomplete. Please reconnect.",
    };
  }
  return {
    ok: true,
    env,
    creds: {
      userName,
      password,
      accountNumber,
      accountPin,
      accountEntity,
      accountCountryCode,
    },
  };
}

export async function createAramexShipments(
  orgId: number,
  shipments: Array<Record<string, any>>,
  labelInfo?: Record<string, any>,
) {
  const s = await resolveAramexSession(orgId);
  if (!s.ok) return s;
  return aramexCreateShipments(s.env, s.creds, shipments, labelInfo);
}

export async function trackAramexShipments(
  orgId: number,
  shipmentNumbers: string[],
) {
  const s = await resolveAramexSession(orgId);
  if (!s.ok) return s;
  return aramexTrackShipments(s.env, s.creds, shipmentNumbers);
}
