import crypto from "node:crypto";

const GRAPH_VERSION = "v21.0";
const OAUTH_STATE_TTL_MS = 10 * 60_000;

export const INSTAGRAM_OAUTH_SCOPES = [
  "pages_show_list",
  "pages_read_engagement",
  "pages_manage_metadata",
  "pages_messaging",
  "instagram_basic",
  "instagram_manage_messages",
  "business_management",
] as const;

export type InstagramOAuthState = {
  userId: number;
  orgId: number;
  orgOid: string;
  branchBid: string;
  nonce: string;
  exp: number;
};

export type DiscoveredInstagramAccount = {
  id: string;
  username: string;
  name: string;
  profilePictureUrl: string | null;
  pageId: string;
  pageName: string;
  accessToken: string;
};

export function getMetaOAuthConfig() {
  const appId = process.env.META_APP_ID?.trim() ?? "";
  const appSecret = process.env.META_APP_SECRET?.trim() ?? "";
  const loginConfigId = process.env.META_LOGIN_CONFIG_ID?.trim() ?? "";
  return {
    appId,
    appSecret,
    loginConfigId,
    isConfigured: Boolean(appId && appSecret),
  };
}

function getSigningSecret(): string {
  const secret =
    process.env.SESSION_SECRET?.trim() || process.env.META_APP_SECRET?.trim();
  if (!secret) {
    throw new Error("SESSION_SECRET or META_APP_SECRET is required.");
  }
  return secret;
}

export function signInstagramOAuthState(
  payload: Omit<InstagramOAuthState, "exp">,
): string {
  const full: InstagramOAuthState = {
    ...payload,
    exp: Date.now() + OAUTH_STATE_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(full), "utf8").toString(
    "base64url",
  );
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyInstagramOAuthState(
  stateToken: string,
): InstagramOAuthState | null {
  const parts = stateToken.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as InstagramOAuthState;
    if (!parsed || typeof parsed.exp !== "number" || parsed.exp < Date.now()) {
      return null;
    }
    if (!parsed.userId || !parsed.orgId || !parsed.orgOid || !parsed.nonce) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function resolveInstagramCallbackUrl(request: Request): string {
  const url = new URL(request.url);
  const fwdHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const fwdProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();
  const origin = fwdHost
    ? `${fwdProto || (fwdHost.startsWith("localhost") ? "http" : "https")}://${fwdHost}`
    : url.origin;
  return `${origin}/api/integrations/instagram/callback`;
}

export async function exchangeCodeForInstagramAccounts(params: {
  code: string;
  redirectUri: string;
}): Promise<DiscoveredInstagramAccount[]> {
  const { appId, appSecret } = getMetaOAuthConfig();
  if (!appId || !appSecret) {
    throw new Error("META_APP_ID and META_APP_SECRET are not configured.");
  }

  // 1. Exchange code for short-lived user token
  const tokenUrl = new URL(
    `https://graph.facebook.com/${GRAPH_VERSION}/oauth/access_token`,
  );
  tokenUrl.searchParams.set("client_id", appId);
  tokenUrl.searchParams.set("client_secret", appSecret);
  tokenUrl.searchParams.set("redirect_uri", params.redirectUri);
  tokenUrl.searchParams.set("code", params.code);

  const shortRes = await fetch(tokenUrl.toString());
  const shortJson = (await shortRes.json().catch(() => ({}))) as {
    access_token?: string;
    error?: { message?: string };
  };
  if (!shortRes.ok || !shortJson.access_token) {
    throw new Error(
      shortJson?.error?.message || "Failed to exchange Instagram OAuth code.",
    );
  }

  // 2. Upgrade to long-lived user token (yields never-expiring Page tokens)
  let userToken = shortJson.access_token;
  try {
    const longUrl = new URL(
      `https://graph.facebook.com/${GRAPH_VERSION}/oauth/access_token`,
    );
    longUrl.searchParams.set("grant_type", "fb_exchange_token");
    longUrl.searchParams.set("client_id", appId);
    longUrl.searchParams.set("client_secret", appSecret);
    longUrl.searchParams.set("fb_exchange_token", shortJson.access_token);
    const longRes = await fetch(longUrl.toString());
    const longJson = (await longRes.json().catch(() => ({}))) as {
      access_token?: string;
    };
    if (longRes.ok && longJson.access_token) {
      userToken = longJson.access_token;
    }
  } catch {
    // keep short token
  }

  // 3. Fetch Pages and their linked Instagram Business Accounts
  const accountsUrl = new URL(
    `https://graph.facebook.com/${GRAPH_VERSION}/me/accounts`,
  );
  accountsUrl.searchParams.set(
    "fields",
    "id,name,access_token,instagram_business_account{id,username,name,profile_picture_url}",
  );
  accountsUrl.searchParams.set("limit", "100");
  accountsUrl.searchParams.set("access_token", userToken);

  const res = await fetch(accountsUrl.toString());
  const json = (await res.json().catch(() => ({}))) as {
    data?: Array<{
      id?: string;
      name?: string;
      access_token?: string;
      instagram_business_account?: {
        id?: string;
        username?: string;
        name?: string;
        profile_picture_url?: string;
      };
    }>;
    error?: { message?: string };
  };
  if (!res.ok || json?.error) {
    throw new Error(
      json?.error?.message || "Failed to list linked Instagram accounts.",
    );
  }

  const results: DiscoveredInstagramAccount[] = [];
  for (const page of json.data ?? []) {
    const ig = page.instagram_business_account;
    if (!ig?.id || !page.id || !page.access_token) continue;
    const username = ig.username?.trim() || ig.id;
    results.push({
      id: ig.id,
      username,
      name: ig.name?.trim() || `@${username}`,
      profilePictureUrl: ig.profile_picture_url?.trim() || null,
      pageId: page.id,
      pageName: page.name?.trim() || `Page ${page.id}`,
      accessToken: page.access_token,
    });
  }

  return results;
}

export function getInstagramWebhookConfig() {
  const appSecret =
    process.env.INSTAGRAM_APP_SECRET?.trim() ||
    process.env.META_APP_SECRET?.trim() ||
    "";
  const verifyToken =
    process.env.INSTAGRAM_WEBHOOK_VERIFY_TOKEN?.trim() ||
    process.env.META_WEBHOOK_VERIFY_TOKEN?.trim() ||
    "";
  return { appSecret, verifyToken };
}

export async function sendInstagramGraphMessage(params: {
  igAccountId: string;
  accessToken: string;
  recipientId: string;
  text: string;
}): Promise<{ ok: true; messageId?: string } | { ok: false; error: string }> {
  const { igAccountId, accessToken, recipientId, text } = params;
  if (!accessToken || !recipientId || !text.trim()) {
    return { ok: false, error: "Missing accessToken, recipientId, or text." };
  }

  try {
    const url = `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(igAccountId || "me")}/messages`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        recipient: { id: recipientId },
        message: { text: text.trim() },
      }),
      signal: AbortSignal.timeout(10_000),
    });

    const data = (await res.json().catch(() => ({}))) as {
      message_id?: string;
      error?: { message?: string };
    };

    if (!res.ok) {
      return {
        ok: false,
        error: data?.error?.message || `Instagram API error (${res.status})`,
      };
    }

    return { ok: true, messageId: data.message_id };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to call Instagram API",
    };
  }
}

export async function sendInstagramSenderAction(params: {
  igAccountId: string;
  accessToken: string;
  recipientId: string;
  action: "typing_on" | "typing_off" | "mark_seen";
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { igAccountId, accessToken, recipientId, action } = params;
  if (!accessToken || !recipientId) {
    return { ok: false, error: "Missing accessToken or recipientId." };
  }

  try {
    const url = `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(igAccountId || "me")}/messages`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        recipient: { id: recipientId },
        sender_action: action,
      }),
      signal: AbortSignal.timeout(8_000),
    });

    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      return {
        ok: false,
        error: data?.error?.message || `Instagram API error (${res.status})`,
      };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to send sender action",
    };
  }
}

export async function fetchInstagramUserProfile(params: {
  senderId: string;
  accessToken: string;
}): Promise<
  | { ok: true; name: string | null; username: string | null; avatarUrl: string | null }
  | { ok: false; error: string }
> {
  const { senderId, accessToken } = params;
  if (!senderId || !accessToken) {
    return { ok: false, error: "Missing senderId or accessToken." };
  }

  try {
    const url = new URL(
      `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(senderId)}`,
    );
    url.searchParams.set("fields", "name,username,profile_pic");
    url.searchParams.set("access_token", accessToken);

    const res = await fetch(url.toString(), {
      signal: AbortSignal.timeout(6_000),
    });
    const data = (await res.json().catch(() => ({}))) as {
      name?: string;
      username?: string;
      profile_pic?: string;
      error?: { message?: string };
    };
    if (!res.ok || data?.error) {
      return {
        ok: false,
        error: data?.error?.message || `Instagram API error (${res.status})`,
      };
    }

    const name = data.name?.trim() || (data.username ? `@${data.username.trim()}` : null);
    const username = data.username?.trim() || null;
    const avatarUrl = data.profile_pic?.trim() || null;

    return { ok: true, name, username, avatarUrl };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Failed to fetch Instagram user profile",
    };
  }
}
