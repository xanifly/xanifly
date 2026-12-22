import crypto from "node:crypto";
import { OrganizationIntegrationModel, extractRelationId } from "xanos";
import { Instagram } from "./events";
import { getInstagramWebhookConfig } from "./meta";

const SEEN_MID_TTL_MS = 2 * 60_000;
const g = globalThis as typeof globalThis & {
  __XANOS_IG_SEEN_MIDS__?: Map<string, number>;
};

function isDuplicateMid(mid: string): boolean {
  if (!mid) return false;
  const store =
    g.__XANOS_IG_SEEN_MIDS__ ?? (g.__XANOS_IG_SEEN_MIDS__ = new Map());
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

function verifySignature(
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

export async function handleInstagramWebhookRequest(
  request: Request,
): Promise<Response> {
  const { verifyToken, appSecret } = getInstagramWebhookConfig();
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
    !verifySignature(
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

  if (payload.object === "instagram" && Array.isArray(payload.entry)) {
    for (const entry of payload.entry) {
      const igAccountId = entry.id ? String(entry.id) : "";
      if (!igAccountId) continue;

      const matched = await OrganizationIntegrationModel.findOne({
        where: {
          integration: "instagram",
          identifier: igAccountId,
          status: "active",
        },
      });

      if (!matched) {
        console.warn(
          `[instagram-webhook] no active org integration for igAccountId=${igAccountId}`,
        );
        continue;
      }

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

      const accountName =
        (typeof matched.label === "string" && matched.label.trim()) ||
        (typeof parsedConfig.username === "string" &&
          parsedConfig.username.trim()) ||
        null;
      const accountLogo =
        (typeof matched.logo === "string" && matched.logo.trim()) ||
        (typeof parsedConfig.pictureUrl === "string" &&
          parsedConfig.pictureUrl.trim()) ||
        null;

      console.info(
        `[instagram-webhook] ig=${igAccountId} org=${orgId} orgIntegration=${integrationId} messaging=${entry.messaging?.length ?? 0} changes=${entry.changes?.length ?? 0}`,
      );

      if (Array.isArray(entry.messaging)) {
        for (const item of entry.messaging) {
          const m = item as Record<string, any>;
          if (m?.message?.is_echo) continue;
          const mid =
            typeof m?.message?.mid === "string" ? m.message.mid.trim() : "";
          if (mid && isDuplicateMid(mid)) {
            console.info(`[instagram-webhook] skipped duplicate mid=${mid}`);
            continue;
          }

          const senderId = m?.sender?.id ? String(m.sender.id) : "";
          const recipientId = m?.recipient?.id
            ? String(m.recipient.id)
            : igAccountId;
          const text = typeof m?.message?.text === "string" ? m.message.text : "";
          const rawAttachments = Array.isArray(m?.message?.attachments)
            ? (m.message.attachments as Array<Record<string, any>>)
            : [];
          const seenAttKeys = new Set<string>();
          const attachments = rawAttachments
            .map((att) => ({
              type: String(att?.type ?? "file"),
              url:
                typeof att?.payload?.url === "string" && att.payload.url.trim()
                  ? att.payload.url.trim()
                  : typeof att?.url === "string" && att.url.trim()
                    ? att.url.trim()
                    : null,
              stickerId: att?.payload?.sticker_id
                ? String(att.payload.sticker_id)
                : null,
              raw: att,
            }))
            .filter((att) => {
              if (!att.url && !att.stickerId) return false;
              const dedupeKey = att.stickerId
                ? `sticker:${att.stickerId}`
                : `url:${att.url}`;
              if (seenAttKeys.has(dedupeKey)) return false;
              seenAttKeys.add(dedupeKey);
              return true;
            });

          if (!senderId || (!text && attachments.length === 0)) continue;

          await Instagram.emit("message", {
            orgId,
            branchId,
            integrationId,
            igAccountId,
            accountName,
            accountLogo,
            senderId,
            recipientId,
            text,
            attachments,
            timestamp: Number(m?.timestamp ?? entry.time ?? Date.now()),
            raw: m,
          });
        }
      }

      if (Array.isArray(entry.changes)) {
        for (const item of entry.changes) {
          const ch = item as Record<string, any>;
          await Instagram.emit("change", {
            orgId,
            branchId,
            integrationId,
            igAccountId,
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
