import {
  Facebook,
  getFacebookUserProfile,
  sendFacebookMessage,
  sendFacebookTyping,
  type FacebookMessageAttachment,
  type FacebookMessageEvent,
} from "@xanos/facebook/events";
import {
  Instagram,
  getInstagramUserProfile,
  sendInstagramMessage,
  sendInstagramTyping,
  type InstagramMessageEvent,
} from "@xanos/instagram/events";
import {
  WhatsApp,
  sendWhatsAppMessage,
  type WhatsAppMessageEvent,
} from "@xanos/whatsapp/events";
import {
  Telegram,
  sendTelegramMessage,
  sendTelegramTyping,
  type TelegramMessageEvent,
} from "@xanos/telegram/events";
import {
  LiveChat,
  pushLiveChatReply,
  type LiveChatMessageEvent,
} from "@xanos/live-chat/events";
import { BranchModel, OrganizationModel } from "xanos/db";
import { SocketServer } from "xanos/server";
import { runCustomerAI } from "xanos/customer-ai";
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
  actionPayload?: string | null;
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

  // Run Customer Support AI Auto-Reply when enabled for text, action, image, or voice messages
  const cleanText = String(text ?? "").trim();
  const aiMedia = attachments
    .filter((att) => Boolean(att?.url) && !att.stickerId)
    .map((att) => {
      const url = String(att.url);
      const isAudio =
        att.type === "audio" ||
        /audioclip/i.test(url) ||
        /\.(mp3|wav|ogg|m4a|aac|opus)(\?|$)/i.test(url);
      const isImage =
        att.type === "image" ||
        /\.(png|jpe?g|webp|gif)(\?|$)/i.test(url);
      if (isAudio) return { type: "audio" as const, url };
      if (isImage) return { type: "image" as const, url };
      return null;
    })
    .filter((m): m is { type: "image" | "audio"; url: string } => m !== null);

  if (cleanText || msg.actionPayload || aiMedia.length > 0) {
    const imgUrls = aiMedia
      .filter((m) => m.type === "image")
      .map((m) => `[imageUrl: ${m.url}]`)
      .join(" ");
    const baseText = msg.actionPayload
      ? `${cleanText || "Selected"} [selected: ${msg.actionPayload}]`
      : cleanText;
    const hasAudioOnly =
      !baseText &&
      aiMedia.some((m) => m.type === "audio") &&
      !aiMedia.some((m) => m.type === "image");
    const aiText = [
      baseText ||
        (hasAudioOnly
          ? "[Voice message — listen to the attached audio and reply directly to what was asked. Do NOT confuse it with older photos in chat history unless the speaker mentions a photo.]"
          : ""),
      imgUrls,
    ]
      .filter(Boolean)
      .join(" ");
    enqueueChatAutoReply({
      provider,
      orgId,
      branchId,
      sourceId,
      senderId,
      conversationId,
      text: aiText,
      attachments: aiMedia,
      immediate: Boolean(msg.actionPayload),
    });
  }
}

const AI_DEBOUNCE_MS = 2_500;
type PendingAiBatch = {
  timer: ReturnType<typeof setTimeout>;
  provider: SocialIncomingPayload["provider"];
  orgId: number;
  branchId: number | null;
  sourceId: string;
  senderId: string;
  conversationId: number;
  texts: string[];
  attachments: Array<{ type: "image" | "audio"; url: string }>;
};

const gDebounce = globalThis as typeof globalThis & {
  __XANOS_CHAT_AI_DEBOUNCE__?: Map<number, PendingAiBatch>;
  __XANOS_CHAT_AI_SEQ__?: Map<number, number>;
};

function getSeqStore(): Map<number, number> {
  if (!gDebounce.__XANOS_CHAT_AI_SEQ__) {
    gDebounce.__XANOS_CHAT_AI_SEQ__ = new Map();
  }
  return gDebounce.__XANOS_CHAT_AI_SEQ__;
}

function getDebounceStore(): Map<number, PendingAiBatch> {
  if (!gDebounce.__XANOS_CHAT_AI_DEBOUNCE__) {
    gDebounce.__XANOS_CHAT_AI_DEBOUNCE__ = new Map();
  }
  return gDebounce.__XANOS_CHAT_AI_DEBOUNCE__;
}

function enqueueChatAutoReply(args: {
  provider: SocialIncomingPayload["provider"];
  orgId: number;
  branchId: number | null;
  sourceId: string;
  senderId: string;
  conversationId: number;
  text: string;
  attachments?: Array<{ type: "image" | "audio"; url: string }>;
  immediate?: boolean;
}) {
  const store = getDebounceStore();
  const existing = store.get(args.conversationId);
  if (existing) {
    clearTimeout(existing.timer);
  }

  const texts = existing ? [...existing.texts] : [];
  if (args.text.trim()) {
    texts.push(args.text.trim());
  }
  const attachments = existing ? [...existing.attachments] : [];
  if (Array.isArray(args.attachments) && args.attachments.length > 0) {
    for (const att of args.attachments) {
      if (attachments.length < 3) attachments.push(att);
    }
  }

  const flush = () => {
    store.delete(args.conversationId);
    const seqStore = getSeqStore();
    const mySeq = (seqStore.get(args.conversationId) ?? 0) + 1;
    seqStore.set(args.conversationId, mySeq);
    void maybeRunChatAutoReply({
      provider: args.provider,
      orgId: args.orgId,
      branchId: args.branchId,
      sourceId: args.sourceId,
      senderId: args.senderId,
      conversationId: args.conversationId,
      text: texts.join("\n"),
      attachments,
      seq: mySeq,
    });
  };

  if (args.immediate) {
    flush();
    return;
  }

  const timer = setTimeout(flush, AI_DEBOUNCE_MS);
  store.set(args.conversationId, {
    timer,
    provider: args.provider,
    orgId: args.orgId,
    branchId: args.branchId,
    sourceId: args.sourceId,
    senderId: args.senderId,
    conversationId: args.conversationId,
    texts,
    attachments,
  });
}

async function maybeRunChatAutoReply(args: {
  provider: SocialIncomingPayload["provider"];
  orgId: number;
  branchId: number | null;
  sourceId: string;
  senderId: string;
  conversationId: number;
  text: string;
  attachments?: Array<{ type: "image" | "audio"; url: string }>;
  seq?: number;
}) {
  try {
    const conv: any = await ChatConversationModel.findById(args.conversationId);
    if (!conv) return;

    const aiPausedUntil = conv.aiPausedUntil
      ? new Date(conv.aiPausedUntil).getTime()
      : 0;
    const isPaused = aiPausedUntil > Date.now();
    if (!conv.aiEnabled || isPaused) return;

    // Show typing indicator on supported channels while AI prepares reply
    if (args.provider === "facebook") {
      void sendFacebookTyping({
        orgId: args.orgId,
        pageId: args.sourceId,
        recipientId: args.senderId,
        action: "typing_on",
      }).catch(() => {});
    } else if (args.provider === "instagram") {
      void sendInstagramTyping({
        orgId: args.orgId,
        igAccountId: args.sourceId,
        recipientId: args.senderId,
        action: "typing_on",
      }).catch(() => {});
    } else if (args.provider === "telegram") {
      void sendTelegramTyping({
        orgId: args.orgId,
        botId: args.sourceId,
        chatId: args.senderId,
      }).catch(() => {});
    }

    const [orgRows, historyRows] = await Promise.all([
      OrganizationModel.find({
        where: { id: args.orgId },
        select: { name: true, currency: true },
        limit: { take: 1, skip: 0 },
      }).catch(() => []),
      ChatMessageModel.find({
        where: { organization: args.orgId, conversation: args.conversationId },
        select: { direction: true, type: true, body: true, attachmentUrl: true },
        order: { id: "desc" },
        limit: { take: 8, skip: 0 },
      }).catch(() => []),
    ]);
    const org = Array.isArray(orgRows) ? orgRows[0] : null;
    const orgName = String(org?.name ?? "Shop");
    const currency = String(org?.currency ?? "BDT");
    const rawHistory = (Array.isArray(historyRows) ? historyRows : []).reverse();
    const history = rawHistory
      .map((r: any) => {
        const txt = typeof r.body === "string" ? r.body.trim() : "";
        const att =
          typeof r.attachmentUrl === "string" && r.attachmentUrl.trim()
            ? r.attachmentUrl.trim()
            : "";
        if (!txt && !att) return null;
        const content =
          txt ||
          (r.type === "image" && att
            ? `[Sent photo: ${att}]`
            : `[Sent ${r.type || "attachment"}]`);
        return {
          role:
            r.direction === "outbound"
              ? ("assistant" as const)
              : ("user" as const),
          content,
        };
      })
      .filter(
        (m): m is { role: "assistant" | "user"; content: string } => m !== null,
      );

    // If current turn has no image attachment, attach the latest recent customer image when available
    // so follow-ups like "valo kore dekho" or "atar price koto" can visually match it directly.
    let effectiveAttachments = args.attachments ?? [];
    if (
      effectiveAttachments.length === 0 &&
      /(ata|eta|ota|pic|photo|image|chobi|ছবি|এটা|ওটা|ভালো করে|valo kore|dekho|price|dam)/i.test(
        args.text,
      )
    ) {
      const latestImg = [...rawHistory]
        .reverse()
        .find(
          (r: any) =>
            r.direction === "inbound" &&
            r.type === "image" &&
            typeof r.attachmentUrl === "string" &&
            /^https?:\/\//i.test(r.attachmentUrl),
        );
      if (latestImg?.attachmentUrl) {
        effectiveAttachments = [
          { type: "image" as const, url: String(latestImg.attachmentUrl) },
        ];
      }
    }

    const t0 = Date.now();
    const aiRes = await runCustomerAI({
      room: `conv:${args.conversationId}`,
      orgId: args.orgId,
      orgName,
      branchId: args.branchId,
      currency,
      message: args.text,
      attachments: effectiveAttachments,
      history,
      customerName: conv.contactName ? String(conv.contactName) : null,
      customerPhone: conv.contactPhone ? String(conv.contactPhone) : null,
      channel: conv.channel ? String(conv.channel) : null,
    });
    const tAi = Date.now() - t0;
    // Drop stale reply if a newer customer turn already started for this conversation
    if (
      args.seq !== undefined &&
      (getSeqStore().get(args.conversationId) ?? 0) !== args.seq
    ) {
      console.info(
        `[chat:${args.provider}] dropped stale AI reply conv=${args.conversationId} seq=${args.seq}`,
      );
      return;
    }
    console.info(
      `[chat:${args.provider}] AI replied in ${tAi}ms tools=${(aiRes.usedTools ?? []).join(",") || "none"} conv=${args.conversationId}`,
    );

    const handoffRequested = (aiRes.actions ?? []).some(
      (a: any) => a?.type === "handoff",
    );
    if (handoffRequested) {
      await ChatConversationModel.update({
        where: { id: args.conversationId },
        data: { aiEnabled: false, aiPausedUntil: null },
      });
    }

    // Persist customer phone onto the conversation so future orders reuse real info
    const phoneMatch = args.text.match(/(?:\+?88)?(01[3-9]\d{8})\b/);
    if (phoneMatch?.[1] && !conv.contactPhone) {
      await ChatConversationModel.update({
        where: { id: args.conversationId },
        data: { contactPhone: phoneMatch[1] },
      }).catch(() => {});
    }

    const reply = String(aiRes.reply ?? "").trim();
    const quickReplyAction = (aiRes.actions ?? []).find(
      (a: any) => a?.type === "quick_replies" && Array.isArray(a.buttons),
    );
    const cardsAction = (aiRes.actions ?? []).find(
      (a: any) => a?.type === "cards" && Array.isArray(a.cards),
    );
    const buttonsAction = (aiRes.actions ?? []).find(
      (a: any) => a?.type === "buttons" && Array.isArray(a.buttons),
    );
    const receiptAction = (aiRes.actions ?? []).find(
      (a: any) => a?.type === "receipt" && a.receipt,
    );
    const quickReplies = quickReplyAction?.buttons ?? undefined;
    const isOrderSelection = /\[selected:\s*ORDER_ID_/i.test(args.text);
    const cards = isOrderSelection ? undefined : cardsAction?.cards ?? undefined;
    const buttons = buttonsAction?.buttons ?? undefined;
    const receipt = receiptAction?.receipt ?? undefined;
    const outText =
      reply ||
      String(buttonsAction?.text ?? quickReplyAction?.text ?? "").trim();

    if (!aiRes.ok || (!outText && !cards && !receipt)) return;

    await ChatMessageModel.create({
      data: {
        organization: args.orgId,
        conversation: args.conversationId,
        direction: "outbound",
        senderType: "ai",
        senderName: "AI Assistant",
        type: "text",
        body:
          outText ||
          (receipt
            ? `Receipt ${receipt.orderNumber}`
            : cards
              ? `${cards.length} item(s)`
              : ""),
        ...(quickReplies || cards || buttons || receipt
          ? {
              metaJson: JSON.stringify({
                ...(quickReplies ? { quickReplies } : {}),
                ...(cards ? { cards } : {}),
                ...(buttons ? { buttons } : {}),
                ...(receipt ? { receipt } : {}),
              }),
            }
          : {}),
      },
    });
    await ChatConversationModel.update({
      where: { id: args.conversationId },
      data: {
        lastMessagePreview: (outText || (receipt ? `Receipt ${receipt.orderNumber}` : "Sent options")).slice(0, 240),
        lastMessageAt: new Date(),
      },
    });

    SocketServer.emitToOrg(args.orgId, "chat:inbox", "chat:conversation_updated", {
      conversationId: args.conversationId,
    });
    SocketServer.emitToOrg(
      args.orgId,
      `chat:conv:${args.conversationId}`,
      "chat:message_new",
      { conversationId: args.conversationId },
    );

    if (args.provider === "facebook") {
      // Send structured templates first (receipt / cards), then text + buttons/quickReplies
      if (receipt) {
        const rRes = await sendFacebookMessage({
          orgId: args.orgId,
          pageId: args.sourceId,
          recipientId: args.senderId,
          text: "",
          receipt,
        });
        if (!rRes.ok) console.warn(`[chat:facebook] receipt send failed:`, rRes.error);
      }
      if (cards && cards.length > 0) {
        const cRes = await sendFacebookMessage({
          orgId: args.orgId,
          pageId: args.sourceId,
          recipientId: args.senderId,
          text: "",
          cards,
        });
        if (!cRes.ok) console.warn(`[chat:facebook] cards send failed:`, cRes.error);
      }
      if (outText) {
        const tRes = await sendFacebookMessage({
          orgId: args.orgId,
          pageId: args.sourceId,
          recipientId: args.senderId,
          text: outText,
          buttons,
          quickReplies,
        });
        if (!tRes.ok) console.warn(`[chat:facebook] text send failed:`, tRes.error);
      }
    } else if (args.provider === "instagram") {
      if (outText) {
        await sendInstagramMessage({
          orgId: args.orgId,
          igAccountId: args.sourceId,
          recipientId: args.senderId,
          text: outText,
        });
      }
    } else if (args.provider === "whatsapp") {
      if (outText) {
        await sendWhatsAppMessage({
          orgId: args.orgId,
          phoneNumberId: args.sourceId,
          to: args.senderId,
          text: outText,
        });
      }
    } else if (args.provider === "telegram") {
      if (outText) {
        await sendTelegramMessage({
          orgId: args.orgId,
          botId: args.sourceId,
          chatId: args.senderId,
          text: outText,
        });
      }
    } else if (args.provider === "live_chat") {
      if (outText) {
        pushLiveChatReply({
          widgetId: args.sourceId,
          visitorId: args.senderId,
          text: outText,
          senderName: "AI Assistant",
        });
      }
    }
  } catch (err) {
    console.warn(
      `[chat:${args.provider}] AI auto-reply failed conv=${args.conversationId}:`,
      err instanceof Error ? err.message : err,
    );
  }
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
    text: msg.text || msg.postbackPayload || msg.quickReplyPayload || "",
    actionPayload: msg.postbackPayload || msg.quickReplyPayload || null,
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
