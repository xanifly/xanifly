import { OrganizationIntegrationModel } from "xanos";
import { createEventBus } from "xanos/server";
import {
  deleteFacebookGraphPost,
  fetchFacebookUserProfile,
  publishFacebookGraphPost,
  replyFacebookGraphComment,
  sendFacebookGraphMessage,
  sendFacebookSenderAction,
  setFacebookGraphCommentHidden,
  setFacebookGraphMessengerProfile,
  type FacebookMessengerProfileItem,
  type FacebookQuickReplyButton,
  type FacebookReceiptTemplate,
  type FacebookTemplateCard,
  type FacebookTemplateCardButton,
} from "./meta";

export type {
  FacebookMessengerProfileItem,
  FacebookQuickReplyButton,
  FacebookReceiptTemplate,
  FacebookTemplateCard,
  FacebookTemplateCardButton,
};

export interface FacebookMessageAttachment {
  type: string;
  url: string | null;
  stickerId?: string | null;
  raw?: Record<string, any>;
}

export interface FacebookMessageEvent {
  orgId: number;
  branchId: number | null;
  integrationId: number;
  pageId: string;
  pageName?: string | null;
  pageLogo?: string | null;
  senderId: string;
  recipientId: string;
  text: string;
  attachments?: FacebookMessageAttachment[];
  quickReplyPayload?: string | null;
  postbackPayload?: string | null;
  timestamp: number;
  raw: Record<string, any>;
}

export interface FacebookChangeEvent {
  orgId: number;
  branchId: number | null;
  integrationId: number;
  pageId: string;
  field: string;
  value: unknown;
  raw: Record<string, any>;
}

export interface FacebookReadEvent {
  orgId: number;
  branchId: number | null;
  integrationId: number;
  pageId: string;
  senderId: string;
  watermark: number;
}

export interface FacebookEvents {
  message: FacebookMessageEvent;
  read: FacebookReadEvent;
  change: FacebookChangeEvent;
}

/**
 * One-way typed event bus for the Facebook Page integration.
 *
 * Apps import this bus and subscribe to only the events they care about:
 *   import { Facebook } from "@xanos/facebook/events";
 *   Facebook.on("message", async (msg) => { ... });
 */
export const Facebook = createEventBus<FacebookEvents>("facebook");

async function resolveFacebookPageCredentials(
  orgId: number,
  pageId?: string | null,
): Promise<
  | { ok: true; pageId: string; accessToken: string }
  | { ok: false; error: string }
> {
  const cleanPageId = pageId ? String(pageId).trim() : "";
  const where: Record<string, any> = {
    organization: orgId,
    integration: "facebook",
    status: "active",
  };
  if (cleanPageId) where.identifier = cleanPageId;

  const conn: any = await OrganizationIntegrationModel.findOne({ where });
  if (!conn) {
    return {
      ok: false,
      error: "No active Facebook Page connection found for this organization.",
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
  const resolvedPageId = String(conn.identifier ?? cleanPageId ?? "me").trim();

  if (!accessToken) {
    return {
      ok: false,
      error: "Facebook Page access token is missing. Please reconnect the page.",
    };
  }

  return { ok: true, pageId: resolvedPageId, accessToken };
}

/**
 * Outbound helper: sends a Messenger reply using the org's connected Facebook Page token.
 */
export async function sendFacebookMessage(params: {
  orgId: number;
  pageId?: string | null;
  recipientId: string;
  text: string;
  quickReplies?: FacebookQuickReplyButton[];
  cards?: FacebookTemplateCard[];
  buttons?: FacebookTemplateCardButton[];
  receipt?: FacebookReceiptTemplate;
  attachmentUrl?: string | null;
  attachmentType?: "image" | "audio" | "video" | "file" | null;
}): Promise<{ ok: true; messageId?: string } | { ok: false; error: string }> {
  const creds = await resolveFacebookPageCredentials(params.orgId, params.pageId);
  if (!creds.ok) return creds;

  return sendFacebookGraphMessage({
    pageId: creds.pageId,
    accessToken: creds.accessToken,
    recipientId: params.recipientId,
    text: params.text,
    quickReplies: params.quickReplies,
    cards: params.cards,
    buttons: params.buttons,
    receipt: params.receipt,
    attachmentUrl: params.attachmentUrl,
    attachmentType: params.attachmentType,
  });
}

/**
 * Outbound helper: sends typing indicator or read receipt (`typing_on`, `typing_off`, `mark_seen`)
 * from the org's connected Facebook Page to the customer in Messenger.
 */
export async function sendFacebookTyping(params: {
  orgId: number;
  pageId?: string | null;
  recipientId: string;
  action: "typing_on" | "typing_off" | "mark_seen";
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const creds = await resolveFacebookPageCredentials(params.orgId, params.pageId);
  if (!creds.ok) return creds;

  return sendFacebookSenderAction({
    pageId: creds.pageId,
    accessToken: creds.accessToken,
    recipientId: params.recipientId,
    action: params.action,
  });
}

/**
 * Fetches a Messenger customer's real display name & profile picture
 * using the org's connected Facebook Page access token.
 */
export async function getFacebookUserProfile(params: {
  orgId: number;
  pageId?: string | null;
  senderId: string;
}): Promise<
  | { ok: true; name: string | null; firstName: string | null; lastName: string | null; avatarUrl: string | null }
  | { ok: false; error: string }
> {
  const creds = await resolveFacebookPageCredentials(params.orgId, params.pageId);
  if (!creds.ok) return creds;

  return fetchFacebookUserProfile({
    senderId: params.senderId,
    accessToken: creds.accessToken,
  });
}

/** Outbound helper: publish a text, link, or photo post (or schedule it) to a Facebook Page. */
export async function publishFacebookPost(params: {
  orgId: number;
  pageId?: string | null;
  message: string;
  link?: string | null;
  imageUrl?: string | null;
  scheduledPublishTime?: number | null;
}): Promise<{ ok: true; postId: string } | { ok: false; error: string }> {
  const creds = await resolveFacebookPageCredentials(params.orgId, params.pageId);
  if (!creds.ok) return creds;
  return publishFacebookGraphPost({
    pageId: creds.pageId,
    accessToken: creds.accessToken,
    message: params.message,
    link: params.link,
    imageUrl: params.imageUrl,
    scheduledPublishTime: params.scheduledPublishTime,
  });
}

/** Outbound helper: reply publicly to a Facebook Page post comment. */
export async function replyToFacebookComment(params: {
  orgId: number;
  pageId?: string | null;
  commentId: string;
  message: string;
}): Promise<{ ok: true; replyId: string } | { ok: false; error: string }> {
  const creds = await resolveFacebookPageCredentials(params.orgId, params.pageId);
  if (!creds.ok) return creds;
  return replyFacebookGraphComment({
    commentId: params.commentId,
    accessToken: creds.accessToken,
    message: params.message,
  });
}

/** Outbound helper: hide or unhide a Facebook Page post comment. */
export async function setFacebookCommentHidden(params: {
  orgId: number;
  pageId?: string | null;
  commentId: string;
  isHidden: boolean;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const creds = await resolveFacebookPageCredentials(params.orgId, params.pageId);
  if (!creds.ok) return creds;
  return setFacebookGraphCommentHidden({
    commentId: params.commentId,
    accessToken: creds.accessToken,
    isHidden: params.isHidden,
  });
}

/** Outbound helper: delete a published or scheduled Facebook Page post. */
export async function deleteFacebookPost(params: {
  orgId: number;
  pageId?: string | null;
  postId: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const creds = await resolveFacebookPageCredentials(params.orgId, params.pageId);
  if (!creds.ok) return creds;
  return deleteFacebookGraphPost({
    postId: params.postId,
    accessToken: creds.accessToken,
  });
}

/** Outbound helper: configure Messenger greeting, Ice Breakers, and Persistent Menu. */
export async function configureFacebookMessengerProfile(params: {
  orgId: number;
  pageId?: string | null;
  greeting?: string | null;
  iceBreakers?: FacebookMessengerProfileItem[];
  persistentMenu?: FacebookMessengerProfileItem[];
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const creds = await resolveFacebookPageCredentials(params.orgId, params.pageId);
  if (!creds.ok) return creds;
  return setFacebookGraphMessengerProfile({
    pageId: creds.pageId,
    accessToken: creds.accessToken,
    greeting: params.greeting,
    iceBreakers: params.iceBreakers,
    persistentMenu: params.persistentMenu,
  });
}
