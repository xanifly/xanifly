import crypto from "node:crypto";
import { OrganizationIntegrationModel, extractRelationId } from "xanos";
import { Facebook } from "./events";
import { getMetaAppConfig } from "./meta";

const SEEN_MID_TTL_MS = 2 * 60_000;
const g = globalThis as typeof globalThis & {
  __XANOS_FB_SEEN_MIDS__?: Map<string, number>;
};
function isDuplicateMid(mid: string): boolean {
  if (!mid) return false;
  const store = g.__XANOS_FB_SEEN_MIDS__ ?? (g.__XANOS_FB_SEEN_MIDS__ = new Map());
  const now = Date.now();
  if (store.size > 500) {
    for (const [k, exp] of store) {
      if (exp <= now) store.delete(k);
    }
  }
  const existing = store.get(mid);
  if (existing && existing > now) return true;
  store.set(mid, now + SEEN_MID_TTL_MS);
  return false;
}

function verifyMetaSignature(
  rawBody: string,
  signatureHeader: string | null,
  appSecret: string,
): boolean {
  if (!appSecret) return true;
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) {
    return false;
  }

  const received = signatureHeader.slice("sha256=".length).trim();
  const expected = crypto
    .createHmac("sha256", appSecret)
    .update(rawBody, "utf8")
    .digest("hex");

  const a = Buffer.from(received, "hex");
  const b = Buffer.from(expected, "hex");
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function handleMetaWebhookRequest(
  request: Request,
): Promise<Response> {
  const { verifyToken, appSecret } = getMetaAppConfig();
  const url = new URL(request.url);

  if (request.method === "GET") {
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token");
    const challenge = url.searchParams.get("hub.challenge") ?? "";

    if (mode === "subscribe" && verifyToken && token === verifyToken) {
      return new Response(challenge, {
        status: 200,
        headers: { "Content-Type": "text/plain" },
      });
    }

    return new Response("Forbidden", { status: 403 });
  }

  if (request.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const rawBody = await request.text();
  if (
    !verifyMetaSignature(
      rawBody,
      request.headers.get("x-hub-signature-256"),
      appSecret,
    )
  ) {
    return new Response("Invalid signature", { status: 401 });
  }

  let payload: {
    object?: string;
    entry?: Array<{
      id?: string;
      time?: number;
      messaging?: unknown[];
      changes?: unknown[];
    }>;
  };

  try {
    payload = JSON.parse(rawBody);
  } catch {
    return new Response("Bad Request", { status: 400 });
  }

  if (payload.object === "page" && Array.isArray(payload.entry)) {
    for (const entry of payload.entry) {
      const pageId = entry.id ? String(entry.id) : "";
      if (!pageId) continue;

      const matched = await OrganizationIntegrationModel.findOne({
        where: {
          integration: "facebook",
          identifier: pageId,
          status: "active",
        },
      });

      if (!matched) continue;

      const orgId = extractRelationId(matched.organization);
      const rawBranchId = extractRelationId(matched.branch);
      const branchId = rawBranchId > 0 ? rawBranchId : null;
      const integrationId = Number(matched.id);

      let parsedConfig: Record<string, any> = {};
      if (typeof matched.config === "string" && matched.config.trim()) {
        try {
          parsedConfig = JSON.parse(matched.config) as Record<string, any>;
        } catch {
          parsedConfig = {};
        }
      } else if (matched.config && typeof matched.config === "object") {
        parsedConfig = matched.config as Record<string, any>;
      }

      const pageName =
        (typeof matched.label === "string" && matched.label.trim()) ||
        (typeof parsedConfig.pageName === "string" &&
          parsedConfig.pageName.trim()) ||
        null;
      const pageLogo =
        (typeof matched.logo === "string" && matched.logo.trim()) ||
        (typeof parsedConfig.pictureUrl === "string" &&
          parsedConfig.pictureUrl.trim()) ||
        null;

      console.info(
        `[meta-webhook] page=${pageId} org=${orgId} orgIntegration=${integrationId} messaging=${entry.messaging?.length ?? 0} changes=${entry.changes?.length ?? 0}`,
      );

      if (Array.isArray(entry.messaging)) {
        for (const item of entry.messaging) {
          const m = item as Record<string, any>;
          if (m?.read?.watermark) {
            const readSenderId = m?.sender?.id ? String(m.sender.id) : "";
            const watermark = Number(m.read.watermark);
            if (readSenderId && Number.isFinite(watermark) && watermark > 0) {
              await Facebook.emit("read", {
                orgId,
                branchId,
                integrationId,
                pageId,
                senderId: readSenderId,
                watermark,
              });
            }
            continue;
          }
          if (m?.message?.is_echo) continue;
          const mid = typeof m?.message?.mid === "string" ? m.message.mid.trim() : "";
          if (mid && isDuplicateMid(mid)) {
            console.info(`[meta-webhook] skipped duplicate mid=${mid}`);
            continue;
          }
          const senderId = m?.sender?.id ? String(m.sender.id) : "";
          const recipientId = m?.recipient?.id ? String(m.recipient.id) : pageId;
          const postbackPayload =
            typeof m?.postback?.payload === "string"
              ? m.postback.payload.trim()
              : null;
          const postbackTitle =
            typeof m?.postback?.title === "string"
              ? m.postback.title.trim()
              : "";
          const quickReplyPayload =
            typeof m?.message?.quick_reply?.payload === "string"
              ? m.message.quick_reply.payload.trim()
              : null;
          const text =
            typeof m?.message?.text === "string"
              ? m.message.text
              : postbackTitle;
          const rawAttachments = Array.isArray(m?.message?.attachments)
            ? (m.message.attachments as Array<Record<string, any>>)
            : [];
          const seenAttKeys = new Set<string>();
          const attachments = rawAttachments
            .map((att) => {
              const type = String(att?.type ?? "file");
              const url =
                typeof att?.payload?.url === "string" && att.payload.url.trim()
                  ? att.payload.url.trim()
                  : typeof att?.url === "string" && att.url.trim()
                    ? att.url.trim()
                    : null;
              const stickerId = att?.payload?.sticker_id
                ? String(att.payload.sticker_id)
                : null;
              return { type, url, stickerId, raw: att };
            })
            .filter((att) => {
              const hasCoords = Boolean(att.raw?.payload?.coordinates);
              if (!att.url && !att.stickerId && !hasCoords) return false;
              const dedupeKey = att.stickerId
                ? `sticker:${att.stickerId}`
                : att.url
                  ? `url:${att.url}`
                  : `loc:${att.raw?.payload?.coordinates?.lat},${att.raw?.payload?.coordinates?.long}`;
              if (seenAttKeys.has(dedupeKey)) return false;
              seenAttKeys.add(dedupeKey);
              return true;
            });

          if (
            !senderId ||
            (!text && attachments.length === 0 && !postbackPayload && !quickReplyPayload)
          ) {
            continue;
          }

          await Facebook.emit("message", {
            orgId,
            branchId,
            integrationId,
            pageId,
            pageName,
            pageLogo,
            senderId,
            recipientId,
            text,
            attachments,
            quickReplyPayload,
            postbackPayload,
            timestamp: Number(m?.timestamp ?? entry.time ?? Date.now()),
            raw: m,
          });
        }
      }

      if (Array.isArray(entry.changes)) {
        for (const item of entry.changes) {
          const ch = item as Record<string, any>;
          await Facebook.emit("change", {
            orgId,
            branchId,
            integrationId,
            pageId,
            field: String(ch?.field ?? ""),
            value: ch?.value ?? null,
            raw: ch,
          });
        }
      }
    }
  }

  return new Response("EVENT_RECEIVED", {
    status: 200,
    headers: { "Content-Type": "text/plain" },
  });
}
