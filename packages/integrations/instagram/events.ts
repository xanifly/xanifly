import { OrganizationIntegrationModel } from "xanos";
import { createEventBus } from "xanos/server";
import {
  fetchInstagramUserProfile,
  sendInstagramGraphMessage,
  sendInstagramSenderAction,
} from "./meta";

export interface InstagramMessageAttachment {
  type: string;
  url: string | null;
  stickerId?: string | null;
  raw?: Record<string, any>;
}

export interface InstagramMessageEvent {
  orgId: number;
  branchId: number | null;
  integrationId: number;
  igAccountId: string;
  accountName?: string | null;
  accountLogo?: string | null;
  senderId: string;
  recipientId: string;
  text: string;
  attachments?: InstagramMessageAttachment[];
  timestamp: number;
  raw: Record<string, any>;
}

export interface InstagramChangeEvent {
  orgId: number;
  branchId: number | null;
  integrationId: number;
  igAccountId: string;
  field: string;
  value: unknown;
  raw: Record<string, any>;
}

export interface InstagramEvents {
  message: InstagramMessageEvent;
  change: InstagramChangeEvent;
}

/**
 * One-way typed event bus for the Instagram integration.
 *
 * Apps import this bus and subscribe to only the events they need:
 *   import { Instagram } from "@xanos/instagram/events";
 *   Instagram.on("message", async (msg) => { ... });
 */
export const Instagram = createEventBus<InstagramEvents>("instagram");

async function resolveInstagramCredentials(
  orgId: number,
  igAccountId?: string | null,
): Promise<
  | { ok: true; igAccountId: string; accessToken: string }
  | { ok: false; error: string }
> {
  const cleanId = igAccountId ? String(igAccountId).trim() : "";
  const where: Record<string, any> = {
    organization: orgId,
    integration: "instagram",
    status: "active",
  };
  if (cleanId) where.identifier = cleanId;

  const conn: any = await OrganizationIntegrationModel.findOne({ where });
  if (!conn) {
    return {
      ok: false,
      error: "No active Instagram connection found for this organization.",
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
    parsedConfig.accessToken ?? parsedConfig.secret ?? "",
  ).trim();
  const resolvedId = String(conn.identifier ?? cleanId ?? "me").trim();

  if (!accessToken) {
    return {
      ok: false,
      error: "Instagram access token is missing. Please reconnect your account.",
    };
  }

  return { ok: true, igAccountId: resolvedId, accessToken };
}

export async function sendInstagramMessage(params: {
  orgId: number;
  igAccountId?: string | null;
  recipientId: string;
  text: string;
}): Promise<{ ok: true; messageId?: string } | { ok: false; error: string }> {
  const creds = await resolveInstagramCredentials(params.orgId, params.igAccountId);
  if (!creds.ok) return creds;

  return sendInstagramGraphMessage({
    igAccountId: creds.igAccountId,
    accessToken: creds.accessToken,
    recipientId: params.recipientId,
    text: params.text,
  });
}

export async function sendInstagramTyping(params: {
  orgId: number;
  igAccountId?: string | null;
  recipientId: string;
  action: "typing_on" | "typing_off" | "mark_seen";
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const creds = await resolveInstagramCredentials(params.orgId, params.igAccountId);
  if (!creds.ok) return creds;

  return sendInstagramSenderAction({
    igAccountId: creds.igAccountId,
    accessToken: creds.accessToken,
    recipientId: params.recipientId,
    action: params.action,
  });
}

export async function getInstagramUserProfile(params: {
  orgId: number;
  igAccountId?: string | null;
  senderId: string;
}): Promise<
  | { ok: true; name: string | null; username: string | null; avatarUrl: string | null }
  | { ok: false; error: string }
> {
  const creds = await resolveInstagramCredentials(params.orgId, params.igAccountId);
  if (!creds.ok) return creds;

  return fetchInstagramUserProfile({
    senderId: params.senderId,
    accessToken: creds.accessToken,
  });
}
