import { OrganizationIntegrationModel } from "xanos";
import { createEventBus } from "xanos/server";
import {
  fetchWhatsAppMediaUrl,
  markWhatsAppMessageRead,
  sendWhatsAppGraphMessage,
} from "./cloud";

export interface WhatsAppMessageAttachment {
  type: "image" | "video" | "audio" | "sticker" | "document" | "location";
  url: string | null;
  mediaId?: string | null;
  fileName?: string | null;
  mimeType?: string | null;
  caption?: string | null;
  raw?: Record<string, any>;
}

export interface WhatsAppMessageEvent {
  orgId: number;
  branchId: number | null;
  integrationId: number;
  phoneNumberId: string;
  displayPhoneNumber: string | null;
  accountLabel: string | null;
  accountLogo: string | null;
  messageId: string;
  senderPhone: string;
  senderName: string | null;
  text: string;
  attachments: WhatsAppMessageAttachment[];
  timestamp: number;
  raw: Record<string, any>;
}

export interface WhatsAppStatusEvent {
  orgId: number;
  branchId: number | null;
  integrationId: number;
  phoneNumberId: string;
  messageId: string;
  recipientId: string;
  status: string;
  timestamp: number;
  raw: Record<string, any>;
}

export interface WhatsAppEvents {
  message: WhatsAppMessageEvent;
  status: WhatsAppStatusEvent;
}

/**
 * One-way typed event bus for the WhatsApp Business Cloud API integration.
 *
 * Apps import this bus and subscribe to only the events they care about:
 *   import { WhatsApp } from "@xanos/whatsapp/events";
 *   WhatsApp.on("message", async (msg) => { ... });
 */
export const WhatsApp = createEventBus<WhatsAppEvents>("whatsapp");

async function resolveWhatsAppCredentials(
  orgId: number,
  phoneNumberId?: string | null,
): Promise<
  | { ok: true; phoneNumberId: string; accessToken: string }
  | { ok: false; error: string }
> {
  const cleanId = phoneNumberId ? String(phoneNumberId).trim() : "";
  const where: Record<string, any> = {
    organization: orgId,
    integration: "whatsapp",
    status: "active",
  };
  if (cleanId) where.identifier = cleanId;

  const conn: any = await OrganizationIntegrationModel.findOne({ where });
  if (!conn) {
    return {
      ok: false,
      error: "No active WhatsApp Business connection found for this organization.",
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

  const accessToken = String(
    parsedConfig.accessToken ?? parsedConfig.token ?? parsedConfig.secret ?? "",
  ).trim();
  const resolvedId = String(conn.identifier ?? cleanId ?? "").trim();

  if (!accessToken || !resolvedId) {
    return {
      ok: false,
      error: "WhatsApp Phone Number ID or access token is missing.",
    };
  }

  return { ok: true, phoneNumberId: resolvedId, accessToken };
}

export async function sendWhatsAppMessage(params: {
  orgId: number;
  phoneNumberId?: string | null;
  to: string;
  text: string;
}): Promise<{ ok: true; messageId?: string } | { ok: false; error: string }> {
  const creds = await resolveWhatsAppCredentials(
    params.orgId,
    params.phoneNumberId,
  );
  if (!creds.ok) return creds;

  return sendWhatsAppGraphMessage({
    phoneNumberId: creds.phoneNumberId,
    accessToken: creds.accessToken,
    to: params.to,
    text: params.text,
  });
}

export async function sendWhatsAppReadReceipt(params: {
  orgId: number;
  phoneNumberId?: string | null;
  messageId: string;
  showTyping?: boolean;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const creds = await resolveWhatsAppCredentials(
    params.orgId,
    params.phoneNumberId,
  );
  if (!creds.ok) return creds;

  return markWhatsAppMessageRead({
    phoneNumberId: creds.phoneNumberId,
    accessToken: creds.accessToken,
    messageId: params.messageId,
    showTyping: params.showTyping,
  });
}

export async function getWhatsAppMediaUrl(params: {
  orgId: number;
  phoneNumberId?: string | null;
  mediaId: string;
}): Promise<{ url: string | null; mimeType: string | null }> {
  const creds = await resolveWhatsAppCredentials(
    params.orgId,
    params.phoneNumberId,
  );
  if (!creds.ok) return { url: null, mimeType: null };

  return fetchWhatsAppMediaUrl({
    mediaId: params.mediaId,
    accessToken: creds.accessToken,
  });
}
