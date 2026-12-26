import crypto from "node:crypto";

const GRAPH_VERSION = "v21.0";
const OAUTH_STATE_TTL_MS = 10 * 60_000;
const PENDING_PAGES_TTL_MS = 10 * 60_000;

export const FACEBOOK_OAUTH_SCOPES = [
  "pages_show_list",
  "pages_read_engagement",
  "pages_manage_metadata",
  "pages_manage_posts",
  "pages_manage_engagement",
  "pages_messaging",
  "business_management",
] as const;

export type FacebookOAuthState = {
  userId: number;
  orgId: number;
  orgOid: string;
  branchBid: string;
  nonce: string;
  exp: number;
};

export type FetchedFacebookPage = {
  id: string;
  name: string;
  category: string;
  pictureUrl: string | null;
  accessToken: string;
};

type PendingPagesEntry = {
  userId: number;
  orgId: number;
  orgOid: string;
  branchBid: string;
  pages: FetchedFacebookPage[];
  expiresAt: number;
};

const globalStore = globalThis as typeof globalThis & {
  __XF_FB_PENDING_PAGES__?: Map<string, PendingPagesEntry>;
};
const pendingPagesStore =
  globalStore.__XF_FB_PENDING_PAGES__ ??
  (globalStore.__XF_FB_PENDING_PAGES__ = new Map<string, PendingPagesEntry>());

function sweepExpiredPendingPages(now = Date.now()) {
  for (const [key, entry] of pendingPagesStore) {
    if (entry.expiresAt <= now) {
      pendingPagesStore.delete(key);
    }
  }
}

export function getMetaAppConfig() {
  const appId = process.env.META_APP_ID?.trim() ?? "";
  const appSecret = process.env.META_APP_SECRET?.trim() ?? "";
  const verifyToken = process.env.META_WEBHOOK_VERIFY_TOKEN?.trim() ?? "";
  const loginConfigId = process.env.META_LOGIN_CONFIG_ID?.trim() ?? "";

  return {
    appId,
    appSecret,
    verifyToken,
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

export function signOAuthState(
  payload: Omit<FacebookOAuthState, "exp">,
): string {
  const full: FacebookOAuthState = {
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

export function verifyOAuthState(stateToken: string): FacebookOAuthState | null {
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
    ) as FacebookOAuthState;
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

export function resolveRequestOrigin(request: Request): string {
  const url = new URL(request.url);
  const fwdHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const fwdProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();

  if (fwdHost) {
    const proto = fwdProto || (fwdHost.startsWith("localhost") ? "http" : "https");
    return `${proto}://${fwdHost}`;
  }
  return url.origin;
}

export function resolveFacebookCallbackUrl(request: Request): string {
  return `${resolveRequestOrigin(request)}/api/integrations/facebook/callback`;
}

export function storePendingFacebookPages(input: {
  userId: number;
  orgId: number;
  orgOid: string;
  branchBid: string;
  pages: FetchedFacebookPage[];
}): string {
  sweepExpiredPendingPages();
  const key = crypto.randomBytes(24).toString("base64url");
  pendingPagesStore.set(key, {
    ...input,
    expiresAt: Date.now() + PENDING_PAGES_TTL_MS,
  });
  return key;
}

export function getPendingFacebookPages(
  key: string,
  userId: number,
  orgOid: string,
): PendingPagesEntry | null {
  sweepExpiredPendingPages();
  const entry = pendingPagesStore.get(key);
  if (!entry) return null;
  if (entry.userId !== userId || entry.orgOid !== orgOid) {
    return null;
  }
  return entry;
}

export function clearPendingFacebookPages(key: string) {
  pendingPagesStore.delete(key);
}

async function fetchGraphJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const json = (await res.json().catch(() => ({}))) as T & {
    error?: { message?: string; code?: number };
  };
  if (!res.ok || json?.error) {
    throw new Error(
      json?.error?.message || `Meta Graph API request failed (${res.status}).`,
    );
  }
  return json;
}

export async function exchangeFacebookCodeForPages(params: {
  code: string;
  redirectUri: string;
}): Promise<{ pages: FetchedFacebookPage[]; grantedPermissions: string[] }> {
  const { appId, appSecret } = getMetaAppConfig();
  if (!appId || !appSecret) {
    throw new Error("META_APP_ID and META_APP_SECRET are not configured.");
  }

  // 1. Exchange authorization code for short-lived user token
  const tokenUrl = new URL(
    `https://graph.facebook.com/${GRAPH_VERSION}/oauth/access_token`,
  );
  tokenUrl.searchParams.set("client_id", appId);
  tokenUrl.searchParams.set("client_secret", appSecret);
  tokenUrl.searchParams.set("redirect_uri", params.redirectUri);
  tokenUrl.searchParams.set("code", params.code);

  const shortToken = await fetchGraphJson<{ access_token: string }>(
    tokenUrl.toString(),
  );

  // 2. Upgrade to long-lived user access token (yields never-expiring page tokens)
  const longUrl = new URL(
    `https://graph.facebook.com/${GRAPH_VERSION}/oauth/access_token`,
  );
  longUrl.searchParams.set("grant_type", "fb_exchange_token");
  longUrl.searchParams.set("client_id", appId);
  longUrl.searchParams.set("client_secret", appSecret);
  longUrl.searchParams.set("fb_exchange_token", shortToken.access_token);

  let userAccessToken = shortToken.access_token;
  try {
    const longToken = await fetchGraphJson<{ access_token?: string }>(
      longUrl.toString(),
    );
    if (longToken.access_token) {
      userAccessToken = longToken.access_token;
    }
  } catch {
    // Fall back to short-lived token if long-lived exchange isn't applicable
  }

  // 3. Fetch Pages managed by this user (paginated up to 100 per page)
  const pages: FetchedFacebookPage[] = [];
  let nextUrl: string | undefined = (() => {
    const accountsUrl = new URL(
      `https://graph.facebook.com/${GRAPH_VERSION}/me/accounts`,
    );
    accountsUrl.searchParams.set(
      "fields",
      "id,name,category,access_token,picture.type(large){url}",
    );
    accountsUrl.searchParams.set("limit", "100");
    accountsUrl.searchParams.set("access_token", userAccessToken);
    return accountsUrl.toString();
  })();

  type AccountsPageResponse = {
    data?: Array<{
      id?: string;
      name?: string;
      category?: string;
      access_token?: string;
      picture?: { data?: { url?: string } };
    }>;
    paging?: { next?: string };
  };

  while (nextUrl) {
    const res: AccountsPageResponse =
      await fetchGraphJson<AccountsPageResponse>(nextUrl);

    for (const item of res.data ?? []) {
      if (!item.id || !item.access_token) continue;
      pages.push({
        id: item.id,
        name: item.name?.trim() || `Page ${item.id}`,
        category: item.category?.trim() || "Facebook Page",
        pictureUrl: item.picture?.data?.url ?? null,
        accessToken: item.access_token,
      });
    }

    nextUrl = res.paging?.next;
  }

  // 4. Inspect granted permissions and check Business Manager owned pages as fallback
  let grantedPermissions: string[] = [];
  try {
    const permUrl = new URL(
      `https://graph.facebook.com/${GRAPH_VERSION}/me/permissions`,
    );
    permUrl.searchParams.set("access_token", userAccessToken);
    const permRes = await fetchGraphJson<{
      data?: Array<{ permission?: string; status?: string }>;
    }>(permUrl.toString());
    grantedPermissions = (permRes.data ?? [])
      .filter((p) => p.status === "granted" && p.permission)
      .map((p) => p.permission!);
  } catch {
    // Ignore permission lookup failure
  }

  if (pages.length === 0 && grantedPermissions.includes("business_management")) {
    try {
      const bizUrl = new URL(
        `https://graph.facebook.com/${GRAPH_VERSION}/me/businesses`,
      );
      bizUrl.searchParams.set(
        "fields",
        "owned_pages{id,name,category,access_token,picture.type(large){url}},client_pages{id,name,category,access_token,picture.type(large){url}}",
      );
      bizUrl.searchParams.set("access_token", userAccessToken);
      const bizRes = await fetchGraphJson<{
        data?: Array<{
          owned_pages?: { data?: AccountsPageResponse["data"] };
          client_pages?: { data?: AccountsPageResponse["data"] };
        }>;
      }>(bizUrl.toString());

      const seenIds = new Set<string>();
      for (const biz of bizRes.data ?? []) {
        const list = [
          ...(biz.owned_pages?.data ?? []),
          ...(biz.client_pages?.data ?? []),
        ];
        for (const item of list) {
          if (!item?.id || !item.access_token || seenIds.has(item.id)) continue;
          seenIds.add(item.id);
          pages.push({
            id: item.id,
            name: item.name?.trim() || `Page ${item.id}`,
            category: item.category?.trim() || "Facebook Page",
            pictureUrl: item.picture?.data?.url ?? null,
            accessToken: item.access_token,
          });
        }
      }
    } catch {
      // Ignore business fallback failure
    }
  }

  return { pages, grantedPermissions };
}

export async function subscribePageWebhook(
  pageId: string,
  pageAccessToken: string,
): Promise<{ subscribed: boolean; fields: string[]; warning?: string }> {
  const trySubscribe = async (fields: string[]) => {
    const url = new URL(
      `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(pageId)}/subscribed_apps`,
    );
    url.searchParams.set("subscribed_fields", fields.join(","));
    url.searchParams.set("access_token", pageAccessToken);
    await fetchGraphJson<{ success?: boolean }>(url.toString(), {
      method: "POST",
    });
    return fields;
  };

  const primaryFields = [
    "messages",
    "messaging_postbacks",
    "message_reads",
    "feed",
  ];

  try {
    const fields = await trySubscribe(primaryFields);
    return { subscribed: true, fields };
  } catch (err) {
    try {
      const fallback = await trySubscribe(["messages", "messaging_postbacks"]);
      return { subscribed: true, fields: fallback };
    } catch {
      return {
        subscribed: false,
        fields: [],
        warning:
          err instanceof Error
            ? err.message
            : "Connected page, but automatic webhook subscription could not complete yet.",
      };
    }
  }
}

const ALLOWED_LOGO_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};
const MAX_LOGO_BYTES = 2 * 1024 * 1024;

export async function downloadFacebookPageLogoFile(
  pictureUrl: string | null,
  pageId: string,
): Promise<File | undefined> {
  if (!pictureUrl || typeof File === "undefined") return undefined;
  try {
    const res = await fetch(pictureUrl, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return undefined;

    const rawMime = (res.headers.get("content-type") ?? "")
      .split(";")[0]
      ?.trim()
      .toLowerCase();
    const mimeType = rawMime && ALLOWED_LOGO_MIME[rawMime] ? rawMime : "image/jpeg";
    const ext = ALLOWED_LOGO_MIME[mimeType] ?? "jpg";

    const buf = await res.arrayBuffer();
    if (buf.byteLength === 0 || buf.byteLength > MAX_LOGO_BYTES) {
      return undefined;
    }

    return new File([buf], `fb-page-${pageId}.${ext}`, { type: mimeType });
  } catch {
    return undefined;
  }
}

export type FacebookQuickReplyButton = {
  title: string;
  payload: string;
};

export type FacebookTemplateCardButton = {
  title: string;
  payload?: string;
  url?: string;
};

export type FacebookTemplateCard = {
  title: string;
  subtitle?: string;
  imageUrl?: string;
  buttons?: FacebookTemplateCardButton[];
};

export type FacebookReceiptElement = {
  title: string;
  subtitle?: string;
  quantity?: number;
  price: number;
  currency?: string;
  imageUrl?: string;
};

export type FacebookReceiptTemplate = {
  recipientName: string;
  orderNumber: string;
  currency: string;
  paymentMethod: string;
  orderUrl?: string;
  timestamp?: string;
  elements: FacebookReceiptElement[];
  address?: {
    street1: string;
    city?: string;
    postalCode?: string;
    state?: string;
    country?: string;
  };
  summary: {
    subtotal?: number;
    shippingCost?: number;
    totalTax?: number;
    totalCost: number;
  };
};

export async function sendFacebookGraphMessage(params: {
  pageId: string;
  accessToken: string;
  recipientId: string;
  text: string;
  quickReplies?: FacebookQuickReplyButton[];
  cards?: FacebookTemplateCard[];
  buttons?: FacebookTemplateCardButton[];
  receipt?: FacebookReceiptTemplate;
  attachmentUrl?: string | null;
  attachmentType?: "image" | "audio" | "video" | "file" | null;
}): Promise<{ ok: true; messageId?: string } | { ok: false; error: string }> {
  const {
    pageId,
    accessToken,
    recipientId,
    text,
    quickReplies,
    cards,
    buttons,
    receipt,
    attachmentUrl,
    attachmentType,
  } = params;
  const hasCards = Array.isArray(cards) && cards.length > 0;
  const hasButtons = Array.isArray(buttons) && buttons.length > 0;
  const hasReceipt = Boolean(receipt && Array.isArray(receipt.elements) && receipt.elements.length > 0);
  const hasQuickReplies = Array.isArray(quickReplies) && quickReplies.length > 0;
  const hasAttachment = Boolean(attachmentUrl && /^https?:\/\//i.test(attachmentUrl));
  if (!accessToken || !recipientId || (!text.trim() && !hasCards && !hasReceipt && !hasAttachment)) {
    return { ok: false, error: "Missing accessToken, recipientId, or message content." };
  }

  const mapButton = (b: FacebookTemplateCardButton) =>
    b.url && /^https?:\/\//i.test(b.url)
      ? {
          type: "web_url",
          title: String(b.title).slice(0, 20),
          url: b.url,
        }
      : {
          type: "postback",
          title: String(b.title).slice(0, 20),
          payload: String(b.payload || b.title).slice(0, 1000),
        };

  const messagePayload: Record<string, any> = hasReceipt
    ? {
        attachment: {
          type: "template",
          payload: {
            template_type: "receipt",
            recipient_name: String(receipt!.recipientName || "Customer").slice(0, 80),
            order_number: String(receipt!.orderNumber).slice(0, 60),
            currency: String(receipt!.currency || "BDT").toUpperCase(),
            payment_method: String(receipt!.paymentMethod || "COD").slice(0, 40),
            ...(receipt!.orderUrl && /^https?:\/\//i.test(receipt!.orderUrl)
              ? { order_url: receipt!.orderUrl }
              : {}),
            timestamp: receipt!.timestamp || String(Math.floor(Date.now() / 1000)),
            elements: receipt!.elements.slice(0, 20).map((el) => ({
              title: String(el.title).slice(0, 80),
              ...(el.subtitle ? { subtitle: String(el.subtitle).slice(0, 80) } : {}),
              quantity: Math.max(1, Number(el.quantity ?? 1) || 1),
              price: Number(el.price ?? 0),
              currency: String(el.currency || receipt!.currency || "BDT").toUpperCase(),
              ...(el.imageUrl && /^https?:\/\//i.test(el.imageUrl)
                ? { image_url: el.imageUrl }
                : {}),
            })),
            ...(receipt!.address?.street1
              ? {
                  address: {
                    street_1: String(receipt!.address.street1).slice(0, 120),
                    city: String(receipt!.address.city || "Dhaka").slice(0, 60),
                    postal_code: String(receipt!.address.postalCode || "1000").slice(0, 20),
                    state: String(receipt!.address.state || "Dhaka").slice(0, 60),
                    country: String(receipt!.address.country || "BD").slice(0, 2).toUpperCase(),
                  },
                }
              : {}),
            summary: {
              ...(receipt!.summary.subtotal !== undefined
                ? { subtotal: Number(receipt!.summary.subtotal) }
                : {}),
              ...(receipt!.summary.shippingCost !== undefined
                ? { shipping_cost: Number(receipt!.summary.shippingCost) }
                : {}),
              ...(receipt!.summary.totalTax !== undefined
                ? { total_tax: Number(receipt!.summary.totalTax) }
                : {}),
              total_cost: Number(receipt!.summary.totalCost ?? 0),
            },
          },
        },
      }
    : hasCards
      ? {
          attachment: {
            type: "template",
            payload: {
              template_type: "generic",
              elements: cards!.slice(0, 10).map((c) => ({
                title: String(c.title).slice(0, 80),
                ...(c.subtitle ? { subtitle: String(c.subtitle).slice(0, 80) } : {}),
                ...(c.imageUrl && /^https?:\/\//i.test(c.imageUrl)
                  ? { image_url: c.imageUrl }
                  : {}),
                ...(Array.isArray(c.buttons) && c.buttons.length > 0
                  ? { buttons: c.buttons.slice(0, 3).map(mapButton) }
                  : {}),
              })),
            },
          },
        }
      : hasButtons
        ? {
            attachment: {
              type: "template",
              payload: {
                template_type: "button",
                text: text.trim().slice(0, 640),
                buttons: buttons!.slice(0, 3).map(mapButton),
              },
            },
          }
        : hasAttachment
          ? {
              attachment: {
                type: attachmentType || "file",
                payload: {
                  url: attachmentUrl,
                  is_reusable: true,
                },
              },
            }
          : { text: text.trim() };

  if (hasQuickReplies) {
    messagePayload.quick_replies = quickReplies!.slice(0, 13).map((qr) => ({
      content_type: "text",
      title: String(qr.title).slice(0, 20),
      payload: String(qr.payload || qr.title).slice(0, 1000),
    }));
  }

  try {
    const url = `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(pageId || "me")}/messages`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        messaging_type: "RESPONSE",
        recipient: { id: recipientId },
        message: messagePayload,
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
        error: data?.error?.message || `Facebook API error (${res.status})`,
      };
    }

    return { ok: true, messageId: data.message_id };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to call Facebook API",
    };
  }
}

export async function fetchFacebookUserProfile(params: {
  senderId: string;
  accessToken: string;
}): Promise<
  | { ok: true; name: string | null; firstName: string | null; lastName: string | null; avatarUrl: string | null }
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
    url.searchParams.set("fields", "first_name,last_name,name,profile_pic");
    url.searchParams.set("access_token", accessToken);

    const res = await fetch(url.toString(), {
      signal: AbortSignal.timeout(6_000),
    });
    const data = (await res.json().catch(() => ({}))) as {
      name?: string;
      first_name?: string;
      last_name?: string;
      profile_pic?: string;
      error?: { message?: string };
    };
    if (!res.ok || data?.error) {
      return {
        ok: false,
        error: data?.error?.message || `Facebook API error (${res.status})`,
      };
    }

    const firstName = data.first_name?.trim() || null;
    const lastName = data.last_name?.trim() || null;
    const fullName =
      data.name?.trim() ||
      [firstName, lastName].filter(Boolean).join(" ").trim() ||
      null;
    const avatarUrl = data.profile_pic?.trim() || null;

    return {
      ok: true,
      name: fullName,
      firstName,
      lastName,
      avatarUrl,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Failed to fetch Facebook user profile",
    };
  }
}

export async function sendFacebookSenderAction(params: {
  pageId: string;
  accessToken: string;
  recipientId: string;
  action: "typing_on" | "typing_off" | "mark_seen";
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { pageId, accessToken, recipientId, action } = params;
  if (!accessToken || !recipientId) {
    return { ok: false, error: "Missing accessToken or recipientId." };
  }
  try {
    const url = `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(pageId || "me")}/messages`;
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
        error: data?.error?.message || `Facebook API error (${res.status})`,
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

export async function publishFacebookGraphPost(params: {
  pageId: string;
  accessToken: string;
  message: string;
  link?: string | null;
  imageUrl?: string | null;
  scheduledPublishTime?: number | null;
}): Promise<{ ok: true; postId: string } | { ok: false; error: string }> {
  const { pageId, accessToken, message, link, imageUrl, scheduledPublishTime } = params;
  if (!accessToken || (!message.trim() && !imageUrl && !link)) {
    return { ok: false, error: "Post message, link, or image is required." };
  }
  try {
    const isPhoto = Boolean(imageUrl && /^https?:\/\//i.test(imageUrl));
    const endpoint = isPhoto ? "photos" : "feed";
    const url = `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(pageId || "me")}/${endpoint}`;
    const body: Record<string, any> = isPhoto
      ? {
          url: imageUrl,
          caption: message.trim() || undefined,
        }
      : {
          message: message.trim() || undefined,
          ...(link && /^https?:\/\//i.test(link) ? { link } : {}),
        };
    if (scheduledPublishTime && scheduledPublishTime > Math.floor(Date.now() / 1000) + 600) {
      body.published = false;
      body.scheduled_publish_time = scheduledPublishTime;
    }
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    const data = (await res.json().catch(() => ({}))) as {
      id?: string;
      post_id?: string;
      error?: { message?: string };
    };
    if (!res.ok) {
      return {
        ok: false,
        error: data?.error?.message || `Facebook API error (${res.status})`,
      };
    }
    return { ok: true, postId: String(data.post_id || data.id || "") };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to publish post",
    };
  }
}

export async function replyFacebookGraphComment(params: {
  commentId: string;
  accessToken: string;
  message: string;
}): Promise<{ ok: true; replyId: string } | { ok: false; error: string }> {
  const { commentId, accessToken, message } = params;
  if (!accessToken || !commentId || !message.trim()) {
    return { ok: false, error: "commentId, accessToken, and message are required." };
  }
  try {
    const url = `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(commentId)}/comments`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ message: message.trim() }),
      signal: AbortSignal.timeout(10_000),
    });
    const data = (await res.json().catch(() => ({}))) as {
      id?: string;
      error?: { message?: string };
    };
    if (!res.ok) {
      return {
        ok: false,
        error: data?.error?.message || `Facebook API error (${res.status})`,
      };
    }
    return { ok: true, replyId: String(data.id || "") };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to reply to comment",
    };
  }
}

export async function setFacebookGraphCommentHidden(params: {
  commentId: string;
  accessToken: string;
  isHidden: boolean;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { commentId, accessToken, isHidden } = params;
  if (!accessToken || !commentId) {
    return { ok: false, error: "commentId and accessToken are required." };
  }
  try {
    const url = `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(commentId)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ is_hidden: Boolean(isHidden) }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      return {
        ok: false,
        error: data?.error?.message || `Facebook API error (${res.status})`,
      };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to update comment visibility",
    };
  }
}

export async function deleteFacebookGraphPost(params: {
  postId: string;
  accessToken: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { postId, accessToken } = params;
  if (!accessToken || !postId) {
    return { ok: false, error: "postId and accessToken are required." };
  }
  try {
    const url = `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(postId)}`;
    const res = await fetch(url, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      return {
        ok: false,
        error: data?.error?.message || `Facebook API error (${res.status})`,
      };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to delete post",
    };
  }
}

export interface FacebookMessengerProfileItem {
  title: string;
  payload: string;
}

export async function setFacebookGraphMessengerProfile(params: {
  pageId: string;
  accessToken: string;
  greeting?: string | null;
  iceBreakers?: FacebookMessengerProfileItem[];
  persistentMenu?: FacebookMessengerProfileItem[];
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { pageId, accessToken, greeting, iceBreakers, persistentMenu } = params;
  if (!accessToken) {
    return { ok: false, error: "Page access token is required." };
  }

  const body: Record<string, any> = {
    get_started: { payload: "GET_STARTED" },
  };
  const cleanGreeting = String(greeting ?? "").trim();
  if (cleanGreeting) {
    body.greeting = [{ locale: "default", text: cleanGreeting.slice(0, 160) }];
  }
  const cleanIce = (iceBreakers ?? [])
    .map((item) => ({
      question: String(item.title ?? "").trim().slice(0, 80),
      payload: String(item.payload ?? item.title ?? "").trim().slice(0, 1000),
    }))
    .filter((i) => i.question)
    .slice(0, 4);
  if (cleanIce.length > 0) {
    body.ice_breakers = [{ locale: "default", call_to_actions: cleanIce }];
  }
  const cleanMenu = (persistentMenu ?? [])
    .map((item) => ({
      type: "postback" as const,
      title: String(item.title ?? "").trim().slice(0, 30),
      payload: String(item.payload ?? item.title ?? "").trim().slice(0, 1000),
    }))
    .filter((i) => i.title)
    .slice(0, 5);
  if (cleanMenu.length > 0) {
    body.persistent_menu = [
      {
        locale: "default",
        composer_input_disabled: false,
        call_to_actions: cleanMenu,
      },
    ];
  }

  try {
    const url = `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(pageId || "me")}/messenger_profile`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      return {
        ok: false,
        error: data?.error?.message || `Facebook API error (${res.status})`,
      };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Failed to update Messenger profile",
    };
  }
}
