import { OrganizationIntegrationModel, extractRelationId } from "xanos";
import { getTelegramFileUrl } from "./bot";
import { Telegram, type TelegramMessageAttachment } from "./events";

const SEEN_TG_TTL_MS = 2 * 60_000;
const g = globalThis as typeof globalThis & {
  __XANOS_TG_SEEN_UPDATES__?: Map<string, number>;
};

function isDuplicateUpdate(key: string): boolean {
  if (!key) return false;
  const store =
    g.__XANOS_TG_SEEN_UPDATES__ ?? (g.__XANOS_TG_SEEN_UPDATES__ = new Map());
  const now = Date.now();
  if (store.size > 500) {
    for (const [k, exp] of store) {
      if (exp <= now) store.delete(k);
    }
  }
  const existing = store.get(key);
  if (existing && existing > now) return true;
  store.set(key, now + SEEN_TG_TTL_MS);
  return false;
}

export async function handleTelegramWebhookRequest(
  request: Request,
): Promise<Response> {
  if (request.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const url = new URL(request.url);
  const botId = url.searchParams.get("bot")?.trim() ?? "";
  if (!botId) {
    return new Response("Missing bot parameter", { status: 400 });
  }

  const matched: any = await OrganizationIntegrationModel.findOne({
    where: {
      integration: "telegram",
      identifier: botId,
      status: "active",
    },
  });

  if (!matched) {
    console.warn(`[telegram-webhook] no active org integration for bot=${botId}`);
    return Response.json({ ok: true });
  }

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

  // Optional secret token verification
  const expectedSecret = String(parsedConfig.webhookSecret ?? "").trim();
  if (expectedSecret) {
    const receivedSecret = request.headers.get("x-telegram-bot-api-secret-token") ?? "";
    if (receivedSecret !== expectedSecret) {
      return new Response("Invalid secret token", { status: 401 });
    }
  }

  const token = String(
    parsedConfig.accessToken ?? parsedConfig.botToken ?? parsedConfig.secret ?? "",
  ).trim();

  let update: Record<string, any>;
  try {
    update = (await request.json()) as Record<string, any>;
  } catch {
    return new Response("Bad Request", { status: 400 });
  }

  const updateId = update?.update_id ? `${botId}:${update.update_id}` : "";
  if (updateId && isDuplicateUpdate(updateId)) {
    return Response.json({ ok: true });
  }

  const msg = update?.message ?? update?.edited_message;
  if (!msg || msg?.from?.is_bot) {
    return Response.json({ ok: true });
  }

  const orgId = extractRelationId(matched.organization);
  const rawBranchId = extractRelationId(matched.branch);
  const branchId = rawBranchId > 0 ? rawBranchId : null;
  const integrationId = Number(matched.id);

  const chatId = String(msg?.chat?.id ?? "");
  if (!chatId) return Response.json({ ok: true });

  const firstName = String(msg?.from?.first_name ?? "").trim();
  const lastName = String(msg?.from?.last_name ?? "").trim();
  const username = msg?.from?.username ? String(msg.from.username).trim() : null;
  const senderName =
    [firstName, lastName].filter(Boolean).join(" ").trim() ||
    (username ? `@${username}` : `TG User ${chatId.slice(-6)}`);

  const text = String(msg?.text ?? msg?.caption ?? "").trim();
  const attachments: TelegramMessageAttachment[] = [];

  if (Array.isArray(msg?.photo) && msg.photo.length > 0 && token) {
    const largest = msg.photo[msg.photo.length - 1];
    const fileUrl = largest?.file_id
      ? await getTelegramFileUrl({ token, fileId: String(largest.file_id) })
      : null;
    if (fileUrl) attachments.push({ type: "image", url: fileUrl });
  } else if (msg?.animation?.file_id && token) {
    const fileUrl = await getTelegramFileUrl({
      token,
      fileId: String(msg.animation.file_id),
    });
    if (fileUrl) attachments.push({ type: "gif", url: fileUrl });
  } else if (msg?.sticker?.file_id && token) {
    const fileUrl = await getTelegramFileUrl({
      token,
      fileId: String(msg.sticker.file_id),
    });
    if (fileUrl) attachments.push({ type: "sticker", url: fileUrl });
  } else if (msg?.voice?.file_id && token) {
    const fileUrl = await getTelegramFileUrl({
      token,
      fileId: String(msg.voice.file_id),
    });
    if (fileUrl) attachments.push({ type: "audio", url: fileUrl });
  } else if (msg?.audio?.file_id && token) {
    const fileUrl = await getTelegramFileUrl({
      token,
      fileId: String(msg.audio.file_id),
    });
    if (fileUrl) attachments.push({ type: "audio", url: fileUrl });
  } else if (msg?.video?.file_id && token) {
    const fileUrl = await getTelegramFileUrl({
      token,
      fileId: String(msg.video.file_id),
    });
    if (fileUrl) attachments.push({ type: "video", url: fileUrl });
  } else if (msg?.document?.file_id && token) {
    const fileUrl = await getTelegramFileUrl({
      token,
      fileId: String(msg.document.file_id),
    });
    if (fileUrl) {
      attachments.push({
        type: "file",
        url: fileUrl,
        fileName: msg.document.file_name ? String(msg.document.file_name) : null,
      });
    }
  } else if (msg?.location) {
    attachments.push({
      type: "location",
      url: null,
      raw: {
        title: "Shared location",
        payload: {
          coordinates: {
            lat: msg.location.latitude,
            long: msg.location.longitude,
          },
        },
      },
    });
  }

  if (!text && attachments.length === 0) {
    return Response.json({ ok: true });
  }

  console.info(
    `[telegram-webhook] bot=${botId} org=${orgId} chat=${chatId} textLen=${text.length} attachments=${attachments.length}`,
  );

  await Telegram.emit("message", {
    orgId,
    branchId,
    integrationId,
    botId,
    botName:
      (typeof matched.label === "string" && matched.label.trim()) ||
      (typeof parsedConfig.botName === "string" && parsedConfig.botName.trim()) ||
      null,
    botUsername:
      (typeof parsedConfig.username === "string" &&
        parsedConfig.username.trim()) ||
      null,
    messageId: String(msg?.message_id ?? ""),
    chatId,
    senderName,
    senderUsername: username,
    text,
    attachments,
    timestamp: msg?.date ? Number(msg.date) * 1000 : Date.now(),
    raw: msg,
  });

  return Response.json({ ok: true });
}
