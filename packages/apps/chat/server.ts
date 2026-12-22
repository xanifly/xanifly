import {
  Facebook,
  getFacebookUserProfile,
  type FacebookMessageEvent,
} from "@xanos/facebook/events";
import { BranchModel } from "xanos/db";
import { SocketServer } from "xanos/server";
import { ChatConversationModel, ChatMessageModel } from "./db";

let registered = false;

async function resolveBranchId(
  orgId: number,
  preferredBranchId: number | null,
): Promise<number | null> {
  if (preferredBranchId && preferredBranchId > 0) return preferredBranchId;
  const branch: any = await BranchModel.findOne({
    where: { organization: orgId, status: "active" },
    order: { isMain: "desc", id: "asc" },
  });
  return branch?.id ? Number(branch.id) : null;
}

async function handleFacebookMessage(msg: FacebookMessageEvent) {
  const { orgId, pageId, senderId, text, timestamp } = msg;
  if (!orgId || !senderId || !text) return;

  const branchId = await resolveBranchId(orgId, msg.branchId);
  if (!branchId) return;

  const now = timestamp > 0 ? new Date(timestamp) : new Date();
  const preview = text.slice(0, 240);

  let conv: any = await ChatConversationModel.findOne({
    where: {
      organization: orgId,
      channel: "messenger",
      contactHandle: senderId,
    },
  });

  const fallbackName = `FB User ${senderId.slice(-6)}`;
  const existingName = conv ? String(conv.contactName ?? "").trim() : "";
  const existingAvatar = conv ? String(conv.contactAvatar ?? "").trim() : "";
  const needsProfileLookup =
    !conv ||
    !existingName ||
    existingName.startsWith("FB User ") ||
    !existingAvatar;

  let resolvedName = existingName || fallbackName;
  let resolvedAvatar: string | null = existingAvatar || null;

  if (needsProfileLookup) {
    const profile = await getFacebookUserProfile({
      orgId,
      pageId,
      senderId,
    });
    if (profile.ok) {
      if (profile.name) resolvedName = profile.name;
      if (profile.avatarUrl) resolvedAvatar = profile.avatarUrl;
    } else {
      console.warn(
        `[chat:facebook] profile lookup skipped for ${senderId}: ${profile.error}`,
      );
    }
  }

  const fallbackSourceLabel = `Page ${pageId}`;
  const resolvedSourceLabel =
    (typeof msg.pageName === "string" && msg.pageName.trim()) ||
    fallbackSourceLabel;
  const resolvedSourceAvatar =
    (typeof msg.pageLogo === "string" && msg.pageLogo.trim()) || null;

  if (!conv) {
    const created: any = await ChatConversationModel.create({
      data: {
        organization: orgId,
        branch: branchId,
        channel: "messenger",
        sourceId: pageId,
        sourceLabel: resolvedSourceLabel,
        sourceAvatar: resolvedSourceAvatar,
        contactName: resolvedName,
        contactAvatar: resolvedAvatar,
        contactHandle: senderId,
        status: "open",
        aiEnabled: true,
        unreadCount: 1,
        lastMessagePreview: preview,
        lastMessageAt: now,
      },
    });
    conv = Array.isArray(created) ? created[0] : created;
  } else {
    const nextUnread = Number(conv.unreadCount ?? 0) + 1;
    const existingSourceId = String(conv.sourceId ?? "").trim();
    const existingSourceLabel = String(conv.sourceLabel ?? "").trim();
    const existingSourceAvatar = String(conv.sourceAvatar ?? "").trim();
    const updateData: Record<string, any> = {
      status: "open",
      unreadCount: nextUnread,
      lastMessagePreview: preview,
      lastMessageAt: now,
    };
    if (!existingSourceId && pageId) {
      updateData.sourceId = pageId;
    }
    if (resolvedName && resolvedName !== existingName) {
      updateData.contactName = resolvedName;
    }
    if (resolvedAvatar && resolvedAvatar !== existingAvatar) {
      updateData.contactAvatar = resolvedAvatar;
    }
    if (
      resolvedSourceLabel &&
      resolvedSourceLabel !== existingSourceLabel &&
      (!existingSourceLabel ||
        existingSourceLabel.startsWith("Page ") ||
        resolvedSourceLabel !== fallbackSourceLabel)
    ) {
      updateData.sourceLabel = resolvedSourceLabel;
    }
    if (resolvedSourceAvatar && resolvedSourceAvatar !== existingSourceAvatar) {
      updateData.sourceAvatar = resolvedSourceAvatar;
    }
    await ChatConversationModel.update({
      where: { id: Number(conv.id) },
      data: updateData,
    });
  }

  const conversationId = Number(conv?.id ?? 0);
  if (conversationId <= 0) {
    console.warn("[chat:facebook] could not resolve conversationId", {
      orgId,
      pageId,
      senderId,
    });
    return;
  }

  await ChatMessageModel.create({
    data: {
      organization: orgId,
      conversation: conversationId,
      direction: "inbound",
      senderType: "customer",
      senderName: resolvedName,
      type: "text",
      body: text,
      metaJson: JSON.stringify({
        provider: "facebook",
        pageId,
        senderId,
      }),
    },
  });

  console.info(
    `[chat:facebook] saved message org=${orgId} conv=${conversationId} sender=${senderId}`,
  );

  // Push live update to all browser clients connected to this org
  SocketServer.emitToOrg(orgId, "chat:inbox", "chat:conversation_updated", {
    conversationId,
  });
  SocketServer.emitToOrg(
    orgId,
    `chat:conv:${conversationId}`,
    "chat:message_new",
    { conversationId },
  );
}

/**
 * Registers server-side integration listeners for the Chat app.
 * Idempotent — safe to call multiple times or import once at server startup.
 */
export function registerChatListeners() {
  if (registered) return;
  registered = true;

  Facebook.on("message", handleFacebookMessage);
  console.info("[chat] registered Facebook message listener");
}

registerChatListeners();
