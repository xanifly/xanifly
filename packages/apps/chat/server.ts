import {
  Facebook,
  getFacebookUserProfile,
  type FacebookMessageAttachment,
  type FacebookMessageEvent,
} from "@xanos/facebook/events";
import {
  Instagram,
  getInstagramUserProfile,
  type InstagramMessageEvent,
} from "@xanos/instagram/events";
import {
  WhatsApp,
  type WhatsAppMessageEvent,
} from "@xanos/whatsapp/events";
import {
  Telegram,
  type TelegramMessageEvent,
} from "@xanos/telegram/events";
import {
  LiveChat,
  type LiveChatMessageEvent,
} from "@xanos/live-chat/events";
import { BranchModel } from "xanos/db";
import { SocketServer } from "xanos/server";
import { ChatConversationModel, ChatMessageModel } from "./db";

let registered = false;

type SocialIncomingPayload = {
  provider: "facebook" | "instagram" | "whatsapp" | "telegram" | "live_chat";
  channel: "messenger" | "instagram" | "whatsapp" | "telegram" | "web";
  orgId: number;
  branchId: number | null;
  sourceId: string;
  sourceLabel: string | null;
  sourceAvatar: string | null;
  senderId: string;
  senderPhone?: string | null;
  text: string;
  attachments: FacebookMessageAttachment[];
  timestamp: number;
  fallbackName: string;
  fallbackSourceLabel: string;
  lookupProfile: () => Promise<{ name: string | null; avatarUrl: string | null }>;
};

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

async function handleSocialMessage(msg: SocialIncomingPayload) {
  const {
    provider,
    channel,
    orgId,
    sourceId,
    senderId,
    text,
    attachments,
    timestamp,
    fallbackName,
    fallbackSourceLabel,
  } = msg;
  if (!orgId || !senderId || (!text && attachments.length === 0)) return;

  const branchId = await resolveBranchId(orgId, msg.branchId);
  if (!branchId) return;

  const now = timestamp > 0 ? new Date(timestamp) : new Date();
  const firstAtt = attachments[0];
  const firstAttKind = firstAtt?.stickerId
    ? "Sticker"
    : firstAtt?.url && /\.gif(\?|$)/i.test(firstAtt.url)
      ? "GIF"
      : firstAtt?.type === "image"
        ? "Image"
        : firstAtt?.type === "video"
          ? "Video"
          : firstAtt?.type === "audio"
            ? "Audio"
            : firstAtt
              ? "Attachment"
              : "";
  const preview = (text || (firstAttKind ? `Sent a ${firstAttKind}` : "")).slice(
    0,
    240,
  );

  let conv: any = await ChatConversationModel.findOne({
    where: {
      organization: orgId,
      channel,
      contactHandle: senderId,
    },
  });

  if (conv && conv.isBlocked) {
    console.info(
      `[chat:${provider}] ignored message from blocked contact org=${orgId} conv=${conv.id} sender=${senderId}`,
    );
    return;
  }

  const existingName = conv ? String(conv.contactName ?? "").trim() : "";
  const existingAvatar = conv ? String(conv.contactAvatar ?? "").trim() : "";
  const needsProfileLookup =
    !conv ||
    !existingName ||
    existingName.startsWith("FB User ") ||
    existingName.startsWith("IG User ") ||
    !existingAvatar;

  let resolvedName = existingName || fallbackName;
  let resolvedAvatar: string | null = existingAvatar || null;

  if (needsProfileLookup) {
    const profile = await msg.lookupProfile();
    if (profile.name) resolvedName = profile.name;
    if (profile.avatarUrl) resolvedAvatar = profile.avatarUrl;
  }

  const resolvedSourceLabel =
    (typeof msg.sourceLabel === "string" && msg.sourceLabel.trim()) ||
    fallbackSourceLabel;
  const resolvedSourceAvatar =
    (typeof msg.sourceAvatar === "string" && msg.sourceAvatar.trim()) || null;

  if (!conv) {
    const created: any = await ChatConversationModel.create({
      data: {
        organization: orgId,
        branch: branchId,
        channel,
        sourceId,
        sourceLabel: resolvedSourceLabel,
        sourceAvatar: resolvedSourceAvatar,
        contactName: resolvedName,
        contactAvatar: resolvedAvatar,
        contactHandle: senderId,
        ...(msg.senderPhone ? { contactPhone: msg.senderPhone } : {}),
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
    const pausedUntilMs = conv.aiPausedUntil
      ? new Date(conv.aiPausedUntil).getTime()
      : 0;
    const shouldAutoResumeAi =
      !conv.aiEnabled && pausedUntilMs > 0 && now.getTime() >= pausedUntilMs;

    const updateData: Record<string, any> = {
      status: "open",
      unreadCount: nextUnread,
      lastMessagePreview: preview,
      lastMessageAt: now,
      ...(shouldAutoResumeAi ? { aiEnabled: true, aiPausedUntil: null } : {}),
    };
    if (!existingSourceId && sourceId) {
      updateData.sourceId = sourceId;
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
        existingSourceLabel.startsWith("IG ") ||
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
    console.warn(`[chat:${provider}] could not resolve conversationId`, {
      orgId,
      sourceId,
      senderId,
    });
    return;
  }

  if (text) {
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
          provider,
          sourceId,
          senderId,
        }),
      },
    });
  }

  for (const att of attachments) {
    const coords = att.raw?.payload?.coordinates;
    if (att.type === "location" && coords) {
      const lat = Number(coords.lat);
      const lng = Number(coords.long ?? coords.lng);
      await ChatMessageModel.create({
        data: {
          organization: orgId,
          conversation: conversationId,
          direction: "inbound",
          senderType: "customer",
          senderName: resolvedName,
          type: "file",
          body: att.raw?.title ? String(att.raw.title) : "Shared location",
          attachmentUrl:
            Number.isFinite(lat) && Number.isFinite(lng)
              ? `https://www.google.com/maps?q=${lat},${lng}`
              : att.url,
          metaJson: JSON.stringify({
            provider,
            sourceId,
            senderId,
            attachmentType: "location",
            lat,
            lng,
          }),
        },
      });
      continue;
    }

    if (!att.url) continue;
    const isMediaImage = att.type === "image" || Boolean(att.stickerId);
    const isGif = /\.gif(\?|$)/i.test(att.url);
    const isAudio =
      att.type === "audio" ||
      /audioclip/i.test(att.url) ||
      /\.(mp3|wav|ogg|m4a|aac|opus)(\?|$)/i.test(att.url);
    const isVideo =
      !isAudio &&
      (att.type === "video" || /\.(mp4|mov|webm|mkv)(\?|$)/i.test(att.url));
    const detectedType = att.stickerId
      ? "sticker"
      : isGif
        ? "gif"
        : isAudio
          ? "audio"
          : isVideo
            ? "video"
            : isMediaImage
              ? "image"
              : att.type || "file";

    let fileName: string | null = null;
    try {
      const pathname = new URL(att.url).pathname;
      const last = pathname.split("/").filter(Boolean).pop();
      if (last) fileName = decodeURIComponent(last).slice(0, 120);
    } catch {
      fileName = null;
    }

    await ChatMessageModel.create({
      data: {
        organization: orgId,
        conversation: conversationId,
        direction: "inbound",
        senderType: "customer",
        senderName: resolvedName,
        type: isMediaImage ? "image" : "file",
        body: detectedType === "file" ? fileName : null,
        attachmentUrl: att.url,
        metaJson: JSON.stringify({
          provider,
          sourceId,
          senderId,
          attachmentType: detectedType,
          ...(fileName ? { fileName } : {}),
          ...(att.stickerId ? { stickerId: att.stickerId } : {}),
        }),
      },
    });
  }

  console.info(
    `[chat:${provider}] saved message org=${orgId} conv=${conversationId} sender=${senderId}`,
  );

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

async function handleFacebookMessage(msg: FacebookMessageEvent) {
  await handleSocialMessage({
    provider: "facebook",
    channel: "messenger",
    orgId: msg.orgId,
    branchId: msg.branchId,
    sourceId: msg.pageId,
    sourceLabel: msg.pageName ?? null,
    sourceAvatar: msg.pageLogo ?? null,
    senderId: msg.senderId,
    text: msg.text,
    attachments: Array.isArray(msg.attachments) ? msg.attachments : [],
    timestamp: msg.timestamp,
    fallbackName: `FB User ${msg.senderId.slice(-6)}`,
    fallbackSourceLabel: `Page ${msg.pageId}`,
    lookupProfile: async () => {
      const profile = await getFacebookUserProfile({
        orgId: msg.orgId,
        pageId: msg.pageId,
        senderId: msg.senderId,
      });
      if (!profile.ok) {
        console.warn(
          `[chat:facebook] profile lookup skipped for ${msg.senderId}: ${profile.error}`,
        );
        return { name: null, avatarUrl: null };
      }
      return { name: profile.name, avatarUrl: profile.avatarUrl };
    },
  });
}

async function handleInstagramMessage(msg: InstagramMessageEvent) {
  await handleSocialMessage({
    provider: "instagram",
    channel: "instagram",
    orgId: msg.orgId,
    branchId: msg.branchId,
    sourceId: msg.igAccountId,
    sourceLabel: msg.accountName ?? null,
    sourceAvatar: msg.accountLogo ?? null,
    senderId: msg.senderId,
    text: msg.text,
    attachments: Array.isArray(msg.attachments) ? msg.attachments : [],
    timestamp: msg.timestamp,
    fallbackName: `IG User ${msg.senderId.slice(-6)}`,
    fallbackSourceLabel: `IG ${msg.igAccountId}`,
    lookupProfile: async () => {
      const profile = await getInstagramUserProfile({
        orgId: msg.orgId,
        igAccountId: msg.igAccountId,
        senderId: msg.senderId,
      });
      if (!profile.ok) {
        console.warn(
          `[chat:instagram] profile lookup skipped for ${msg.senderId}: ${profile.error}`,
        );
        return { name: null, avatarUrl: null };
      }
      return { name: profile.name, avatarUrl: profile.avatarUrl };
    },
  });
}

async function handleWhatsAppMessage(msg: WhatsAppMessageEvent) {
  await handleSocialMessage({
    provider: "whatsapp",
    channel: "whatsapp",
    orgId: msg.orgId,
    branchId: msg.branchId,
    sourceId: msg.phoneNumberId,
    sourceLabel: msg.accountLabel ?? msg.displayPhoneNumber ?? null,
    sourceAvatar: msg.accountLogo ?? null,
    senderId: msg.senderPhone,
    senderPhone: msg.senderPhone,
    text: msg.text,
    attachments: msg.attachments.map((att) => ({
      type: att.type === "document" ? "file" : att.type,
      url: att.url,
      raw: att.raw,
    })),
    timestamp: msg.timestamp,
    fallbackName: msg.senderName?.trim() || `+${msg.senderPhone}`,
    fallbackSourceLabel: msg.displayPhoneNumber || `WA ${msg.phoneNumberId}`,
    lookupProfile: async () => ({
      name: msg.senderName?.trim() || null,
      avatarUrl: null,
    }),
  });
}

async function handleTelegramMessage(msg: TelegramMessageEvent) {
  await handleSocialMessage({
    provider: "telegram",
    channel: "telegram",
    orgId: msg.orgId,
    branchId: msg.branchId,
    sourceId: msg.botId,
    sourceLabel: msg.botUsername ? `@${msg.botUsername}` : msg.botName ?? null,
    sourceAvatar: null,
    senderId: msg.chatId,
    text: msg.text,
    attachments: msg.attachments.map((att) => ({
      type: att.type === "gif" || att.type === "sticker" ? "image" : att.type,
      url: att.url,
      ...(att.type === "sticker" ? { stickerId: msg.messageId || "tg_sticker" } : {}),
      raw: att.raw,
    })),
    timestamp: msg.timestamp,
    fallbackName: msg.senderName,
    fallbackSourceLabel: msg.botUsername ? `@${msg.botUsername}` : `Bot ${msg.botId}`,
    lookupProfile: async () => ({ name: msg.senderName, avatarUrl: null }),
  });
}

async function handleLiveChatMessage(msg: LiveChatMessageEvent) {
  await handleSocialMessage({
    provider: "live_chat",
    channel: "web",
    orgId: msg.orgId,
    branchId: msg.branchId,
    sourceId: msg.widgetId,
    sourceLabel: msg.widgetName,
    sourceAvatar: null,
    senderId: msg.visitorId,
    text: msg.text,
    attachments: [],
    timestamp: msg.timestamp,
    fallbackName: msg.visitorName,
    fallbackSourceLabel: msg.widgetName || "Web Chat",
    lookupProfile: async () => ({ name: msg.visitorName, avatarUrl: null }),
  });
}

/**
 * Registers server-side integration listeners for the Chat app.
 * Idempotent — safe to call multiple times or import once at server startup.
 */
export function registerChatListeners() {
  if (registered) return;
  registered = true;

  Facebook.on("message", handleFacebookMessage);
  Instagram.on("message", handleInstagramMessage);
  WhatsApp.on("message", handleWhatsAppMessage);
  Telegram.on("message", handleTelegramMessage);
  LiveChat.on("message", handleLiveChatMessage);
  console.info(
    "[chat] registered Facebook, Instagram, WhatsApp, Telegram & LiveChat listeners",
  );
}

registerChatListeners();
