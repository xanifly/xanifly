import { OrganizationIntegrationModel } from "xanos";
import { createEventBus } from "xanos/server";
import { sendTelegramBotMessage, sendTelegramChatAction } from "./bot";

export interface TelegramMessageAttachment {
  type: "image" | "gif" | "sticker" | "audio" | "video" | "file" | "location";
  url: string | null;
  fileName?: string | null;
  raw?: Record<string, any>;
}

export interface TelegramMessageEvent {
  orgId: number;
  branchId: number | null;
  integrationId: number;
  botId: string;
  botName: string | null;
  botUsername: string | null;
  messageId: string;
  chatId: string;
  senderName: string;
  senderUsername: string | null;
  text: string;
  attachments: TelegramMessageAttachment[];
  timestamp: number;
  raw: Record<string, any>;
}

export interface TelegramEvents {
  message: TelegramMessageEvent;
}

/**
 * One-way typed event bus for the Telegram Bot integration.
 *
 * Apps import this bus and subscribe to only the events they care about:
 *   import { Telegram } from "@xanos/telegram/events";
 *   Telegram.on("message", async (msg) => { ... });
 */
export const Telegram = createEventBus<TelegramEvents>("telegram");

async function resolveTelegramCredentials(
  orgId: number,
  botId?: string | null,
): Promise<
  | { ok: true; botId: string; token: string }
  | { ok: false; error: string }
> {
  const cleanId = botId ? String(botId).trim() : "";
  const where: Record<string, any> = {
    organization: orgId,
    integration: "telegram",
    status: "active",
  };
  if (cleanId) where.identifier = cleanId;

  const conn: any = await OrganizationIntegrationModel.findOne({ where });
  if (!conn) {
    return {
      ok: false,
      error: "No active Telegram Bot connection found for this organization.",
    };
  }

  let parsedConfig: Record<string, any> = {};
  if (typeof conn.config === "string" && conn.config.trim()) {
    try {
      parsedConfig = JSON.parse(conn.config) as Record<string, any>;
    } catch {
      parsedConfig = {};
    }
  } else if (conn.config && typeof conn.config === "object") {
    parsedConfig = conn.config as Record<string, any>;
  }

  const token = String(
    parsedConfig.accessToken ?? parsedConfig.botToken ?? parsedConfig.secret ?? "",
  ).trim();
  const resolvedId = String(conn.identifier ?? cleanId ?? "").trim();

  if (!token) {
    return {
      ok: false,
      error: "Telegram bot token is missing. Please reconnect the bot.",
    };
  }

  return { ok: true, botId: resolvedId, token };
}

export async function sendTelegramMessage(params: {
  orgId: number;
  botId?: string | null;
  chatId: string;
  text: string;
}): Promise<{ ok: true; messageId?: string } | { ok: false; error: string }> {
  const creds = await resolveTelegramCredentials(params.orgId, params.botId);
  if (!creds.ok) return creds;

  return sendTelegramBotMessage({
    token: creds.token,
    chatId: params.chatId,
    text: params.text,
  });
}

export async function sendTelegramTyping(params: {
  orgId: number;
  botId?: string | null;
  chatId: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const creds = await resolveTelegramCredentials(params.orgId, params.botId);
  if (!creds.ok) return creds;

  return sendTelegramChatAction({
    token: creds.token,
    chatId: params.chatId,
    action: "typing",
  });
}
