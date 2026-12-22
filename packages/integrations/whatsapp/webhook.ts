import crypto from "node:crypto";
import { OrganizationIntegrationModel, extractRelationId } from "xanos";
import { WhatsApp, type WhatsAppMessageAttachment } from "./events";
import { fetchWhatsAppMediaUrl, getWhatsAppWebhookConfig } from "./cloud";

const SEEN_WAMID_TTL_MS = 2 * 60_000;
const g = globalThis as typeof globalThis & {
  __XANOS_WA_SEEN_IDS__?: Map<string, number>;
};

function isDuplicateId(id: string): boolean {
  if (!id) return false;
  const store =
    g.__XANOS_WA_SEEN_IDS__ ?? (g.__XANOS_WA_SEEN_IDS__ = new Map());
  const now = Date.now();
  if (store.size > 500) {
    for (const [k, exp] of store) {
      if (exp <= now) store.delete(k);
    }
  }
  const existing = store.get(id);
  if (existing && existing > now) return true;
  store.set(id, now + SEEN_WAMID_TTL_MS);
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

export async function handleWhatsAppWebhookRequest(
  request: Request,
): Promise<Response> {
  const { verifyToken, appSecret } = getWhatsAppWebhookConfig();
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
      changes?: Array<{
        field?: string;
        value?: Record<string, any>;
      }>;
    }>;
  };

  try {
    payload = JSON.parse(rawBody);
  } catch {
    return new Response("Bad Request", { status: 400 });
  }

  if (
    payload.object === "whatsapp_business_account" &&
    Array.isArray(payload.entry)
  ) {
    for (const entry of payload.entry) {
      if (!Array.isArray(entry.changes)) continue;

      for (const change of entry.changes) {
        const value = change?.value ?? {};
        const phoneNumberId = value?.metadata?.phone_number_id
          ? String(value.metadata.phone_number_id)
          : "";
        if (!phoneNumberId) continue;

        const displayPhoneNumber = value?.metadata?.display_phone_number
          ? String(value.metadata.display_phone_number)
          : null;

        const matched = await OrganizationIntegrationModel.findOne({
          where: {
            integration: "whatsapp",
            identifier: phoneNumberId,
            status: "active",
          },
        });

        if (!matched) {
          console.warn(
            `[whatsapp-webhook] no active org integration for phoneNumberId=${phoneNumberId}`,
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
        const accessToken = String(
          parsedConfig.accessToken ?? parsedConfig.token ?? parsedConfig.secret ?? "",
        ).trim();
        const accountLabel =
          (typeof matched.label === "string" && matched.label.trim()) ||
          displayPhoneNumber ||
          null;
        const accountLogo =
          (typeof matched.logo === "string" && matched.logo.trim()) || null;

        // Build contact name lookup from value.contacts
        const contactNames = new Map<string, string>();
        if (Array.isArray(value.contacts)) {
          for (const c of value.contacts) {
            const waId = c?.wa_id ? String(c.wa_id) : "";
            const name = c?.profile?.name ? String(c.profile.name).trim() : "";
            if (waId && name) contactNames.set(waId, name);
          }
        }

        console.info(
          `[whatsapp-webhook] phoneNumberId=${phoneNumberId} org=${orgId} messages=${value.messages?.length ?? 0} statuses=${value.statuses?.length ?? 0}`,
        );

        // 1. Inbound messages
        if (Array.isArray(value.messages)) {
          for (const m of value.messages as Array<Record<string, any>>) {
            const messageId = m?.id ? String(m.id) : "";
            if (messageId && isDuplicateId(messageId)) {
              console.info(`[whatsapp-webhook] skipped duplicate id=${messageId}`);
              continue;
            }

            const senderPhone = m?.from ? String(m.from) : "";
            if (!senderPhone) continue;
            const senderName = contactNames.get(senderPhone) ?? null;
            const type = String(m?.type ?? "text");
            const timestamp = m?.timestamp ? Number(m.timestamp) * 1000 : Date.now();

            let text = "";
            const attachments: WhatsAppMessageAttachment[] = [];

            if (type === "text") {
              text = typeof m?.text?.body === "string" ? m.text.body : "";
            } else if (type === "button") {
              text = typeof m?.button?.text === "string" ? m.button.text : "";
            } else if (type === "interactive") {
              text =
                String(
                  m?.interactive?.button_reply?.title ??
                    m?.interactive?.list_reply?.title ??
                    "",
                ).trim();
            } else if (type === "image" || type === "video" || type === "audio" || type === "sticker" || type === "document") {
              const media = m[type] ?? {};
              const mediaId = media?.id ? String(media.id) : null;
              let mediaUrl: string | null = null;
              let mimeType: string | null = media?.mime_type
                ? String(media.mime_type)
                : null;
              if (mediaId && accessToken) {
                const resolved = await fetchWhatsAppMediaUrl({
                  mediaId,
                  accessToken,
                });
                mediaUrl = resolved.url;
                mimeType = resolved.mimeType ?? mimeType;
              }
              if (typeof media?.caption === "string" && media.caption.trim()) {
                text = media.caption.trim();
              }
              attachments.push({
                type: type as WhatsAppMessageAttachment["type"],
                url: mediaUrl,
                mediaId,
                fileName: media?.filename ? String(media.filename) : null,
                mimeType,
                caption: typeof media?.caption === "string" ? media.caption : null,
                raw: m,
              });
            } else if (type === "location" && m?.location) {
              attachments.push({
                type: "location",
                url: null,
                raw: {
                  title: m.location.name || m.location.address || "Shared location",
                  payload: {
                    coordinates: {
                      lat: m.location.latitude,
                      long: m.location.longitude,
                    },
                  },
                },
              });
            }

            if (!text && attachments.length === 0) continue;

            await WhatsApp.emit("message", {
              orgId,
              branchId,
              integrationId,
              phoneNumberId,
              displayPhoneNumber,
              accountLabel,
              accountLogo,
              messageId,
              senderPhone,
              senderName,
              text,
              attachments,
              timestamp,
              raw: m,
            });
          }
        }

        // 2. Delivery / read statuses
        if (Array.isArray(value.statuses)) {
          for (const st of value.statuses as Array<Record<string, any>>) {
            await WhatsApp.emit("status", {
              orgId,
              branchId,
              integrationId,
              phoneNumberId,
              messageId: String(st?.id ?? ""),
              recipientId: String(st?.recipient_id ?? ""),
              status: String(st?.status ?? ""),
              timestamp: st?.timestamp ? Number(st.timestamp) * 1000 : Date.now(),
              raw: st,
            });
          }
        }
      }
    }
  }

  return new Response("EVENT_RECEIVED", {
    status: 200,
    headers: { "Content-Type": "text/plain" },
  });
}
