import { server } from "xanix";
import { OrganizationAppModel, OrganizationIntegrationModel } from "xanos";
import { runCustomerAI } from "xanos/customer-ai";
import {
  OrganizationModel,
  UserModel,
  UserOrganizationModel,
  UserProfileModel,
} from "xanos/db";
import {
  configureFacebookMessengerProfile,
  sendFacebookMessage,
  sendFacebookTyping,
} from "@xanos/facebook/events";
import { sendInstagramMessage, sendInstagramTyping } from "@xanos/instagram/events";
import { sendWhatsAppMessage } from "@xanos/whatsapp/events";
import { sendTelegramMessage, sendTelegramTyping } from "@xanos/telegram/events";
import { pushLiveChatReply } from "@xanos/live-chat/events";
import { ChatConversationModel, ChatMessageModel } from "./db";

export type ChatUserSettings = {
  soundNotifications: boolean;
  desktopNotifications: boolean;
  enterToSend: boolean;
  sendTypingIndicator: boolean;
  autoPauseAiOnReply: boolean;
  autoAiOnNewConvo: boolean;
  autoResumeAiMinutes: number;
  aiHandoffMessage: string;
  autoLinkByPhone: boolean;
  autoAssignMode: "unassigned" | "round_robin";
  autoResolveHours: number;
};

export const DEFAULT_CHAT_SETTINGS: ChatUserSettings = {
  soundNotifications: true,
  desktopNotifications: false,
  enterToSend: true,
  sendTypingIndicator: true,
  autoPauseAiOnReply: true,
  autoAiOnNewConvo: true,
  autoResumeAiMinutes: 5,
  aiHandoffMessage: "",
  autoLinkByPhone: true,
  autoAssignMode: "unassigned",
  autoResolveHours: 0,
};

export type ChatOrderSummary = {
  id: number;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  grandTotal: number;
  itemsCount: number;
  createdAt: string;
};

export type ChatCustomerBehavior = {
  totalOrders: number;
  deliveredCount: number;
  cancelledCount: number;
  returnedCount: number;
  activeCount: number;
  successRate: number | null; // null when no finalized orders yet
  riskLevel: "trusted" | "moderate" | "high_risk" | "new";
};

export type ChatPurchasedProduct = {
  name: string;
  qty: number;
  totalSpent: number;
};

export type ChatContactDetails = {
  hasCustomersApp: boolean;
  hasOrdersApp: boolean;
  hasCallsApp: boolean;
  customer: {
    id: number;
    name: string;
    phone: string | null;
    email: string | null;
    customerType: string;
    address: string | null;
    city: string | null;
    totalSpent: number;
    ordersCount: number;
    dueBalance: number;
    loyaltyPoints: number;
  } | null;
  orders: ChatOrderSummary[];
  behavior: ChatCustomerBehavior | null;
  topProducts: ChatPurchasedProduct[];
  linkedChannels?: string[];
  linkedConversations?: Array<{ id: number; channel: string }>;
};

export const getChatContactDetails = server(
  async (args?: {
    orgId?: number;
    conversationId?: number;
  }): Promise<ChatContactDetails> => {
    const empty: ChatContactDetails = {
      hasCustomersApp: false,
      hasOrdersApp: false,
      hasCallsApp: false,
      customer: null,
      orders: [],
      behavior: null,
      topProducts: [],
    };
    const orgId = Number(args?.orgId ?? 0);
    const conversationId = Number(args?.conversationId ?? 0);
    if (!orgId || !conversationId) return empty;

    try {
      const [conv, installedApps] = await Promise.all([
        ChatConversationModel.findById(conversationId) as Promise<any>,
        OrganizationAppModel.find({
          where: { organization: orgId },
        }) as Promise<any[]>,
      ]);
      if (!conv) return empty;

      const installedSet = new Set(
        (installedApps ?? []).map((a: any) => String(a.app ?? a.appId ?? "")),
      );
      const hasCustomersApp = installedSet.has("customers");
      const hasOrdersApp = installedSet.has("orders");
      const hasCallsApp = installedSet.has("calls");
      if (!hasCustomersApp && !hasOrdersApp && !hasCallsApp) return empty;

      let customerRow: any = null;
      const contactPhone = String(conv.contactPhone ?? "").trim();
      const contactName = String(conv.contactName ?? "").trim();
      const linkedCustomerId = Number(conv.customerId ?? 0);

      if (hasCustomersApp && linkedCustomerId > 0) {
        try {
          const { CustomerModel } = await import("@xanos/customers/db");
          customerRow = await CustomerModel.findOne({
            where: { id: linkedCustomerId, organization: orgId },
          });
        } catch {
          // customers package unavailable
        }
      }

      let orders: ChatOrderSummary[] = [];
      let behavior: ChatCustomerBehavior | null = null;
      let topProducts: ChatPurchasedProduct[] = [];
      if (hasOrdersApp) {
        try {
          const { OrderItemModel, OrderModel } = await import("@xanos/orders/db");
          let rows: any[] = [];
          if (customerRow?.id) {
            rows = await OrderModel.find({
              where: { organization: orgId, customer: Number(customerRow.id) },
              order: { createdAt: "desc" },
              limit: { take: 50 },
            });
          } else if (contactPhone) {
            rows = await OrderModel.find({
              where: { organization: orgId, customerPhone: contactPhone },
              order: { createdAt: "desc" },
              limit: { take: 50 },
            });
          } else if (contactName && !contactName.startsWith("FB User ")) {
            rows = await OrderModel.find({
              where: { organization: orgId, customerName: contactName },
              order: { createdAt: "desc" },
              limit: { take: 50 },
            });
          }

          if (rows && rows.length > 0) {
            let deliveredCount = 0;
            let cancelledCount = 0;
            let returnedCount = 0;
            let activeCount = 0;
            const orderIds: number[] = [];

            for (const o of rows) {
              orderIds.push(Number(o.id));
              const st = String(o.status ?? "pending");
              if (st === "delivered" || st === "partial_delivered") {
                deliveredCount++;
              } else if (st === "cancelled") {
                cancelledCount++;
              } else if (st === "returned") {
                returnedCount++;
              } else {
                activeCount++;
              }
            }

            const finalized = deliveredCount + cancelledCount + returnedCount;
            const successRate =
              finalized > 0 ? Math.round((deliveredCount / finalized) * 100) : null;
            const riskLevel: ChatCustomerBehavior["riskLevel"] =
              successRate === null
                ? "new"
                : successRate >= 80
                  ? "trusted"
                  : successRate >= 50
                    ? "moderate"
                    : "high_risk";

            behavior = {
              totalOrders: rows.length,
              deliveredCount,
              cancelledCount,
              returnedCount,
              activeCount,
              successRate,
              riskLevel,
            };

            // Aggregate purchased products across recent orders
            const productMap = new Map<string, ChatPurchasedProduct>();
            const recentIds = orderIds.slice(0, 20);
            for (const oid of recentIds) {
              const items = (await OrderItemModel.find({
                where: { organization: orgId, order: oid },
              })) as any[];
              for (const item of items ?? []) {
                const name = String(item.productName ?? "").trim();
                if (!name) continue;
                const qty = Number(item.quantity ?? 0);
                const lineTotal = Number(item.lineTotal ?? 0);
                const existing = productMap.get(name);
                if (existing) {
                  existing.qty += qty;
                  existing.totalSpent += lineTotal;
                } else {
                  productMap.set(name, { name, qty, totalSpent: lineTotal });
                }
              }
            }
            topProducts = [...productMap.values()]
              .sort((a, b) => b.qty - a.qty || b.totalSpent - a.totalSpent)
              .slice(0, 4);
          }

          orders = (rows ?? []).slice(0, 5).map((o: any) => ({
            id: Number(o.id),
            orderNumber: String(o.orderNumber ?? `#${o.id}`),
            status: String(o.status ?? "pending"),
            paymentStatus: String(o.paymentStatus ?? "unpaid"),
            grandTotal: Number(o.grandTotal ?? 0),
            itemsCount: Number(o.itemsCount ?? 0),
            createdAt: o.createdAt ? new Date(o.createdAt).toISOString() : "",
          }));
        } catch {
          // orders package unavailable
        }
      }

      let linkedConversations: Array<{ id: number; channel: string }> = [];
      if (customerRow?.id) {
        const linkedRows = (await ChatConversationModel.find({
          where: {
            organization: orgId,
            customerId: Number(customerRow.id),
          },
          select: { id: true, channel: true },
          order: { lastMessageAt: "desc" },
          limit: { take: 20, skip: 0 },
        }).catch(() => [])) as any[];
        const seenChannel = new Set<string>();
        for (const r of linkedRows ?? []) {
          const ch = String(r.channel ?? "").trim();
          const cid = Number(r.id ?? 0);
          if (!ch || !cid || seenChannel.has(ch)) continue;
          seenChannel.add(ch);
          linkedConversations.push({ id: cid, channel: ch });
        }
      }

      return {
        hasCustomersApp,
        hasOrdersApp,
        hasCallsApp,
        customer: customerRow
          ? {
              id: Number(customerRow.id),
              name: String(customerRow.name ?? ""),
              phone: customerRow.phone ? String(customerRow.phone) : null,
              email: customerRow.email ? String(customerRow.email) : null,
              customerType: String(customerRow.customerType ?? "retail"),
              address: customerRow.address ? String(customerRow.address) : null,
              city: customerRow.city ? String(customerRow.city) : null,
              totalSpent: Number(customerRow.totalSpent ?? 0),
              ordersCount: Number(customerRow.ordersCount ?? 0),
              dueBalance: Number(customerRow.dueBalance ?? 0),
              loyaltyPoints: Number(customerRow.loyaltyPoints ?? 0),
            }
          : null,
        orders,
        behavior,
        topProducts,
        linkedChannels: linkedConversations.map((c) => c.channel),
        linkedConversations,
      };
    } catch {
      return empty;
    }
  },
);

export const getChatUserSettings = server(
  async (args?: { profileId?: number }): Promise<ChatUserSettings> => {
    const profileId = Number(args?.profileId ?? 0);
    if (!profileId) return DEFAULT_CHAT_SETTINGS;
    try {
      const profile: any = await UserProfileModel.findById(profileId);
      if (!profile) return DEFAULT_CHAT_SETTINGS;
      let prefs: Record<string, any> = {};
      if (typeof profile.preferences === "string" && profile.preferences.trim()) {
        try {
          prefs = JSON.parse(profile.preferences) as Record<string, any>;
        } catch {
          prefs = {};
        }
      } else if (profile.preferences && typeof profile.preferences === "object") {
        prefs = profile.preferences as Record<string, any>;
      }
      const saved =
        prefs.chat && typeof prefs.chat === "object"
          ? (prefs.chat as Partial<ChatUserSettings>)
          : {};
      return { ...DEFAULT_CHAT_SETTINGS, ...saved };
    } catch {
      return DEFAULT_CHAT_SETTINGS;
    }
  },
);

export const saveChatUserSettings = server(
  async (args?: {
    profileId?: number;
    settings?: Partial<ChatUserSettings>;
  }): Promise<{ ok: boolean; settings: ChatUserSettings }> => {
    const profileId = Number(args?.profileId ?? 0);
    const merged: ChatUserSettings = {
      ...DEFAULT_CHAT_SETTINGS,
      ...(args?.settings ?? {}),
    };
    if (!profileId) return { ok: false, settings: merged };
    try {
      const profile: any = await UserProfileModel.findById(profileId);
      if (!profile) return { ok: false, settings: merged };
      let currentPrefs: Record<string, any> = {};
      if (typeof profile.preferences === "string" && profile.preferences.trim()) {
        try {
          currentPrefs = JSON.parse(profile.preferences) as Record<string, any>;
        } catch {
          currentPrefs = {};
        }
      } else if (profile.preferences && typeof profile.preferences === "object") {
        currentPrefs = { ...(profile.preferences as Record<string, any>) };
      }
      const nextPrefs = {
        ...currentPrefs,
        chat: merged,
      };
      await UserProfileModel.update({
        where: { id: profileId },
        data: { preferences: nextPrefs },
      });
      return { ok: true, settings: merged };
    } catch {
      return { ok: false, settings: merged };
    }
  },
);

function extractPageId(conv: any): string | null {
  const sourceId = String(conv?.sourceId ?? "").trim();
  if (sourceId) return sourceId;
  const sourceLabel = String(conv?.sourceLabel ?? "");
  const pageMatch = sourceLabel.match(/^Page\s+(\d+)$/i);
  return pageMatch?.[1] ?? null;
}

export type ChatIntegrationSource = {
  id: number;
  integration: string;
  identifier: string;
  label: string;
  logo: string | null;
};

/**
 * Returns safe display metadata (name + logo) for connected integrations in an org,
 * so the inbox always displays real Page names & logos even for older conversations.
 */
export const getChatIntegrationSources = server(
  async (args?: { orgId?: number }): Promise<ChatIntegrationSource[]> => {
    const orgId = Number(args?.orgId ?? 0);
    if (!orgId) return [];
    const rows = await OrganizationIntegrationModel.find({
      where: { organization: orgId, status: "active" },
    });
    return rows.map((row: any) => {
      let parsedConfig: Record<string, any> = {};
      if (typeof row.config === "string" && row.config.trim()) {
        try {
          parsedConfig = JSON.parse(row.config) as Record<string, any>;
        } catch {
          parsedConfig = {};
        }
      } else if (row.config && typeof row.config === "object") {
        parsedConfig = row.config as Record<string, any>;
      }
      const label =
        (typeof row.label === "string" && row.label.trim()) ||
        (typeof parsedConfig.pageName === "string" &&
          parsedConfig.pageName.trim()) ||
        String(row.identifier ?? "");
      const logo =
        (typeof row.logo === "string" && row.logo.trim()) ||
        (typeof parsedConfig.pictureUrl === "string" &&
          parsedConfig.pictureUrl.trim()) ||
        null;
      return {
        id: Number(row.id),
        integration: String(row.integration ?? ""),
        identifier: String(row.identifier ?? ""),
        label,
        logo,
      };
    });
  },
);

export const sendOutboundChatMessage = server(
  async (args?: {
    conversationId?: number;
    text?: string;
  }): Promise<{ ok: true; messageId?: string } | { ok: false; error: string }> => {
    try {
      const conversationId = Number(args?.conversationId ?? 0);
      const text = String(args?.text ?? "");
      if (!conversationId || !text.trim()) {
        return { ok: false, error: "Missing conversationId or text." };
      }

      const conv: any = await ChatConversationModel.findById(conversationId);
      if (!conv) {
        return { ok: false, error: "Conversation not found." };
      }

      const channel = String(conv.channel ?? "");
      if (channel === "web") {
        const widgetId = extractPageId(conv);
        const visitorId = String(conv.contactHandle ?? "").trim();
        if (widgetId && visitorId) {
          pushLiveChatReply({
            widgetId,
            visitorId,
            text,
            senderName: String(conv.assignedUserName ?? "Support"),
          });
        }
        return { ok: true };
      }

      if (
        channel !== "messenger" &&
        channel !== "instagram" &&
        channel !== "whatsapp" &&
        channel !== "telegram"
      ) {
        // Other channels are not wired yet — local DB save still succeeds.
        return { ok: true };
      }

      const recipientId = String(
        channel === "whatsapp"
          ? conv.contactPhone ?? conv.contactHandle ?? ""
          : conv.contactHandle ?? "",
      ).trim();
      if (!recipientId) {
        return {
          ok: false,
          error: "Missing recipient ID (contactHandle / phone).",
        };
      }

      const sourceId = extractPageId(conv);
      const orgId = Number(conv.organization?.id ?? conv.organization);

      if (channel === "telegram") {
        return await sendTelegramMessage({
          orgId,
          botId: sourceId,
          chatId: recipientId,
          text,
        });
      }

      if (channel === "whatsapp") {
        return await sendWhatsAppMessage({
          orgId,
          phoneNumberId: sourceId,
          to: recipientId,
          text,
        });
      }

      if (channel === "instagram") {
        return await sendInstagramMessage({
          orgId,
          igAccountId: sourceId,
          recipientId,
          text,
        });
      }

      return await sendFacebookMessage({
        orgId,
        pageId: sourceId,
        recipientId,
        text,
      });
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error ? err.message : "Failed to deliver outbound reply.",
      };
    }
  },
);

export const sendChatTypingAction = server(
  async (args?: {
    conversationId?: number;
    action?: "typing_on" | "typing_off" | "mark_seen";
  }): Promise<{ ok: true } | { ok: false; error: string }> => {
    try {
      const conversationId = Number(args?.conversationId ?? 0);
      const action = args?.action ?? "typing_on";
      if (!conversationId) return { ok: false, error: "Missing conversationId." };

      const conv: any = await ChatConversationModel.findById(conversationId);
      const channel = String(conv?.channel ?? "");
      if (
        !conv ||
        (channel !== "messenger" &&
          channel !== "instagram" &&
          channel !== "telegram")
      ) {
        return { ok: true };
      }

      const recipientId = String(conv.contactHandle ?? "").trim();
      if (!recipientId) return { ok: true };

      const sourceId = extractPageId(conv);
      const orgId = Number(conv.organization?.id ?? conv.organization);

      if (channel === "telegram") {
        if (action !== "typing_on") return { ok: true };
        return await sendTelegramTyping({
          orgId,
          botId: sourceId,
          chatId: recipientId,
        });
      }

      if (channel === "instagram") {
        return await sendInstagramTyping({
          orgId,
          igAccountId: sourceId,
          recipientId,
          action,
        });
      }

      return await sendFacebookTyping({
        orgId,
        pageId: sourceId,
        recipientId,
        action,
      });
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to send typing action.",
      };
    }
  },
);

export type ChatOrgMember = {
  id: number;
  name: string;
  avatar: string | null;
};

export const listChatOrgMembers = server(
  async (args?: { orgId?: number }): Promise<ChatOrgMember[]> => {
    const orgId = Number(args?.orgId ?? 0);
    if (!orgId) return [];
    const memberships = await UserOrganizationModel.find({
      where: { organization: orgId },
      select: { user: true },
      limit: { take: 100, skip: 0 },
    }).catch(() => []);
    const userIds = Array.from(
      new Set(
        (Array.isArray(memberships) ? memberships : [])
          .map((m: any) => Number(typeof m.user === "object" ? m.user?.id : m.user))
          .filter((id) => Number.isFinite(id) && id > 0),
      ),
    );
    if (userIds.length === 0) return [];
    const users = await UserModel.find({
      where: { id: { in: userIds } },
      select: { id: true, name: true, email: true, avatar: true },
      limit: { take: 100, skip: 0 },
    }).catch(() => []);
    return (Array.isArray(users) ? users : []).map((u: any) => ({
      id: Number(u.id),
      name: String(u.name || u.email || `User #${u.id}`).trim(),
      avatar: u.avatar ? String(u.avatar) : null,
    }));
  },
);

export type ChatConnectedFbPage = {
  pageId: string;
  name: string;
};

export const listConnectedFacebookPagesForChat = server(
  async (args?: { orgId?: number }): Promise<ChatConnectedFbPage[]> => {
    const orgId = Number(args?.orgId ?? 0);
    if (!orgId) return [];
    const rows = await OrganizationIntegrationModel.find({
      where: { organization: orgId, integration: "facebook", status: "active" },
      select: { identifier: true, label: true, config: true },
      order: { id: "asc" },
      limit: { take: 50, skip: 0 },
    }).catch(() => []);
    return (Array.isArray(rows) ? rows : [])
      .map((r: any) => {
        let cfgName = "";
        try {
          const cfg = typeof r.config === "string" ? JSON.parse(r.config) : r.config;
          if (cfg?.pageName) cfgName = String(cfg.pageName);
        } catch {
          cfgName = "";
        }
        return {
          pageId: String(r.identifier ?? "").trim(),
          name: String(r.label || cfgName || `Page ${r.identifier}`).trim(),
        };
      })
      .filter((p) => Boolean(p.pageId));
  },
);

export const syncFacebookMessengerProfile = server(
  async (args?: {
    orgId?: number;
    pageId?: string;
    greeting?: string;
    iceBreakers?: Array<{ title: string; payload: string }>;
    persistentMenu?: Array<{ title: string; payload: string }>;
  }): Promise<{ ok: boolean; error?: string }> => {
    const orgId = Number(args?.orgId ?? 0);
    const pageId = String(args?.pageId ?? "").trim();
    if (!orgId || !pageId) {
      return { ok: false, error: "Please select a connected Facebook Page." };
    }
    return configureFacebookMessengerProfile({
      orgId,
      pageId,
      greeting: args?.greeting ?? null,
      iceBreakers: Array.isArray(args?.iceBreakers) ? args.iceBreakers : [],
      persistentMenu: Array.isArray(args?.persistentMenu)
        ? args.persistentMenu
        : [],
    });
  },
);

export type ChatCatalogProduct = {
  id: number;
  name: string;
  description: string | null;
  imageUrl: string | null;
  price: number;
  currency: string;
};

export const searchChatProducts = server(
  async (args?: {
    orgId?: number;
    query?: string;
  }): Promise<{ hasProductsApp: boolean; items: ChatCatalogProduct[] }> => {
    const orgId = Number(args?.orgId ?? 0);
    if (!orgId) return { hasProductsApp: false, items: [] };
    const installed = await OrganizationAppModel.findOne({
      where: { organization: orgId, app: "products" },
    }).catch(() => null);
    if (!installed) return { hasProductsApp: false, items: [] };

    try {
      const [{ ProductModel, ProductVariantModel }, org] = await Promise.all([
        import("@xanos/products/db"),
        OrganizationModel.findOne({
          where: { id: orgId },
          select: { currency: true },
        }).catch(() => null),
      ]);
      const currency = String((org as any)?.currency ?? "BDT");
      const q = String(args?.query ?? "").trim();
      const rows = await ProductModel.find({
        where: {
          organization: orgId,
          status: "active",
          ...(q ? { name: { contains: q, mode: "insensitive" } } : {}),
        },
        select: { id: true, name: true, shortDescription: true, thumbnail: true },
        order: { id: "desc" },
        limit: { take: 12, skip: 0 },
      });
      const list = Array.isArray(rows) ? rows : [];
      const items: ChatCatalogProduct[] = [];
      for (const p of list) {
        const vRows = await ProductVariantModel.find({
          where: { organization: orgId, product: p.id, status: "active" },
          select: { sellingPrice: true },
          order: { isDefault: "desc", id: "asc" },
          limit: { take: 1, skip: 0 },
        }).catch(() => []);
        const price = Number((Array.isArray(vRows) ? vRows[0] : null)?.sellingPrice ?? 0);
        items.push({
          id: Number(p.id),
          name: String(p.name ?? ""),
          description: p.shortDescription ? String(p.shortDescription) : null,
          imageUrl: p.thumbnail ? String(p.thumbnail) : null,
          price,
          currency,
        });
      }
      return { hasProductsApp: true, items };
    } catch {
      return { hasProductsApp: false, items: [] };
    }
  },
);

export const sendChatProductCard = server(
  async (args?: {
    orgId?: number;
    conversationId?: number;
    productId?: number;
    senderName?: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    const orgId = Number(args?.orgId ?? 0);
    const conversationId = Number(args?.conversationId ?? 0);
    const productId = Number(args?.productId ?? 0);
    if (!orgId || !conversationId || !productId) {
      return { ok: false, error: "Invalid product or conversation." };
    }
    const [conv, { ProductModel, ProductVariantModel }, org] = await Promise.all([
      ChatConversationModel.findOne({
        where: { id: conversationId, organization: orgId },
      }),
      import("@xanos/products/db"),
      OrganizationModel.findOne({
        where: { id: orgId },
        select: { currency: true },
      }).catch(() => null),
    ]);
    if (!conv) return { ok: false, error: "Conversation not found." };
    const prod: any = await ProductModel.findOne({
      where: { id: productId, organization: orgId },
      select: { id: true, name: true, shortDescription: true, thumbnail: true },
    });
    if (!prod) return { ok: false, error: "Product not found." };
    const vRows = await ProductVariantModel.find({
      where: { organization: orgId, product: productId, status: "active" },
      select: { sellingPrice: true },
      order: { isDefault: "desc", id: "asc" },
      limit: { take: 1, skip: 0 },
    }).catch(() => []);
    const price = Number((Array.isArray(vRows) ? vRows[0] : null)?.sellingPrice ?? 0);
    const currency = String((org as any)?.currency ?? "BDT");
    const card = {
      title: `${prod.name} — ${currency} ${price}`,
      subtitle: prod.shortDescription || "Available now",
      ...(prod.thumbnail && /^https?:\/\//i.test(String(prod.thumbnail))
        ? { imageUrl: String(prod.thumbnail) }
        : {}),
      buttons: [
        { title: "Order Now", payload: `ORDER_ID_${prod.id}_${prod.name}` },
        { title: "View Details", payload: `VIEW_ID_${prod.id}_${prod.name}` },
      ],
    };

    await ChatMessageModel.create({
      data: {
        organization: orgId,
        conversation: conversationId,
        direction: "outbound",
        senderType: "agent",
        senderName: String(args?.senderName ?? "Agent").trim() || "Agent",
        type: "text",
        body: null,
        metaJson: JSON.stringify({ cards: [card] }),
      },
    });
    await ChatConversationModel.update({
      where: { id: conversationId },
      data: {
        lastMessagePreview: `Shared product: ${prod.name}`.slice(0, 240),
        lastMessageAt: new Date(),
      },
    });

    if (conv.channel === "messenger" && conv.contactHandle) {
      const fbRes = await sendFacebookMessage({
        orgId,
        pageId: extractPageId(conv),
        recipientId: String(conv.contactHandle),
        text: "",
        cards: [card],
      });
      if (!fbRes.ok) {
        return { ok: false, error: fbRes.error };
      }
    }
    return { ok: true };
  },
);

export type ChatCatalogOrder = {
  id: number;
  orderNumber: string;
  customerName: string;
  grandTotal: number;
  status: string;
  currency: string;
};

export const searchChatOrders = server(
  async (args?: {
    orgId?: number;
    conversationId?: number;
    query?: string;
  }): Promise<{ hasOrdersApp: boolean; items: ChatCatalogOrder[] }> => {
    const orgId = Number(args?.orgId ?? 0);
    const conversationId = Number(args?.conversationId ?? 0);
    if (!orgId) return { hasOrdersApp: false, items: [] };
    const installed = await OrganizationAppModel.findOne({
      where: { organization: orgId, app: "orders" },
    }).catch(() => null);
    if (!installed) return { hasOrdersApp: false, items: [] };

    try {
      const [{ OrderModel }, org, conv] = await Promise.all([
        import("@xanos/orders/db"),
        OrganizationModel.findOne({
          where: { id: orgId },
          select: { currency: true },
        }).catch(() => null),
        conversationId
          ? ChatConversationModel.findOne({
              where: { id: conversationId, organization: orgId },
              select: { customerId: true, contactPhone: true, contactName: true },
            }).catch(() => null)
          : Promise.resolve(null),
      ]);

      // Scope strictly to this conversation's customer when conversationId is provided
      const customerOr: Array<Record<string, any>> = [];
      if (conv) {
        const cid = Number((conv as any).customerId ?? 0);
        const phone = String((conv as any).contactPhone ?? "").trim();
        const name = String((conv as any).contactName ?? "").trim();
        if (cid > 0) customerOr.push({ customer: cid });
        if (phone) customerOr.push({ customerPhone: { contains: phone } });
        if (name && !/^FB User |^IG User |^Social Customer$/i.test(name)) {
          customerOr.push({ customerName: { contains: name, mode: "insensitive" } });
        }
        if (customerOr.length === 0) {
          return { hasOrdersApp: true, items: [] };
        }
      }

      const currency = String((org as any)?.currency ?? "BDT");
      const q = String(args?.query ?? "").trim().toLowerCase();
      const where: Record<string, any> = {
        organization: orgId,
        ...(customerOr.length > 0 ? { OR: customerOr } : {}),
      };

      const rows = await OrderModel.find({
        where,
        select: {
          id: true,
          orderNumber: true,
          customerName: true,
          customerPhone: true,
          grandTotal: true,
          status: true,
        },
        order: { id: "desc" },
        limit: { take: 50, skip: 0 },
      });
      const list = (Array.isArray(rows) ? rows : []).filter((o: any) => {
        if (!q) return true;
        return (
          String(o.orderNumber ?? "").toLowerCase().includes(q) ||
          String(o.customerName ?? "").toLowerCase().includes(q) ||
          String(o.customerPhone ?? "").toLowerCase().includes(q)
        );
      });
      return {
        hasOrdersApp: true,
        items: list.slice(0, 12).map((o: any) => ({
          id: Number(o.id),
          orderNumber: String(o.orderNumber ?? ""),
          customerName: String(o.customerName ?? "Customer"),
          grandTotal: Number(o.grandTotal ?? 0),
          status: String(o.status ?? "pending"),
          currency,
        })),
      };
    } catch {
      return { hasOrdersApp: false, items: [] };
    }
  },
);

export const sendChatOrderReceipt = server(
  async (args?: {
    orgId?: number;
    conversationId?: number;
    orderId?: number;
    senderName?: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    const orgId = Number(args?.orgId ?? 0);
    const conversationId = Number(args?.conversationId ?? 0);
    const orderId = Number(args?.orderId ?? 0);
    if (!orgId || !conversationId || !orderId) {
      return { ok: false, error: "Invalid order or conversation." };
    }
    const [conv, { OrderModel, OrderItemModel }, org] = await Promise.all([
      ChatConversationModel.findOne({
        where: { id: conversationId, organization: orgId },
      }),
      import("@xanos/orders/db"),
      OrganizationModel.findOne({
        where: { id: orgId },
        select: { currency: true },
      }).catch(() => null),
    ]);
    if (!conv) return { ok: false, error: "Conversation not found." };
    const order: any = await OrderModel.findOne({
      where: { id: orderId, organization: orgId },
    });
    if (!order) return { ok: false, error: "Order not found." };
    const rawItems = await OrderItemModel.find({
      where: { organization: orgId, order: orderId },
      order: { id: "asc" },
    }).catch(() => []);
    const currency = String((org as any)?.currency ?? "BDT").toUpperCase();
    const elements = (Array.isArray(rawItems) ? rawItems : []).map((it: any) => ({
      title: String(it.productName ?? "Item").slice(0, 80),
      subtitle: it.variantTitle ? String(it.variantTitle).slice(0, 80) : undefined,
      quantity: Math.max(1, Number(it.quantity ?? 1)),
      price: Math.max(0, Number(it.unitPrice ?? 0)),
    }));
    const totalCost = Math.max(0, Number(order.grandTotal ?? 0));
    const receipt = {
      recipientName: String(order.customerName ?? "Customer"),
      orderNumber: String(order.orderNumber ?? ""),
      currency,
      paymentMethod: String(order.paymentMethod ?? "COD").toUpperCase(),
      elements:
        elements.length > 0
          ? elements
          : [{ title: `Order ${order.orderNumber}`, quantity: 1, price: totalCost }],
      summary: { subtotal: totalCost, totalCost },
    };

    await ChatMessageModel.create({
      data: {
        organization: orgId,
        conversation: conversationId,
        direction: "outbound",
        senderType: "agent",
        senderName: String(args?.senderName ?? "Agent").trim() || "Agent",
        type: "text",
        body: `Order ${order.orderNumber}`,
        metaJson: JSON.stringify({ receipt }),
      },
    });
    await ChatConversationModel.update({
      where: { id: conversationId },
      data: {
        lastMessagePreview: `Sent receipt ${order.orderNumber}`.slice(0, 240),
        lastMessageAt: new Date(),
      },
    });

    if (conv.channel === "messenger" && conv.contactHandle) {
      const fbRes = await sendFacebookMessage({
        orgId,
        pageId: extractPageId(conv),
        recipientId: String(conv.contactHandle),
        text: "",
        receipt,
      });
      if (!fbRes.ok) return { ok: false, error: fbRes.error };
    }
    return { ok: true };
  },
);

export const uploadChatMedia = server(
  async (args?: {
    orgId?: number;
    fileName?: string;
    mimeType?: string;
    base64Data?: string;
  }): Promise<{
    ok: boolean;
    url?: string;
    fileName?: string;
    mimeType?: string;
    attachmentType?: "image" | "audio" | "video" | "file";
    error?: string;
  }> => {
    const orgId = Number(args?.orgId ?? 0);
    const base64Data = String(args?.base64Data ?? "").trim();
    const mimeType = String(args?.mimeType ?? "application/octet-stream").trim();
    const fileName = String(args?.fileName ?? "attachment").trim().slice(0, 120);
    if (!orgId || !base64Data) {
      return { ok: false, error: "Invalid attachment payload." };
    }
    const { createR2FileDriver } = await import("@/db/r2Storage");
    const driver = createR2FileDriver();
    if (!driver) {
      return { ok: false, error: "Cloudflare R2 storage is not configured." };
    }
    const bytes = Uint8Array.from(Buffer.from(base64Data, "base64"));
    const maxBytes = 15 * 1024 * 1024;
    if (bytes.byteLength === 0 || bytes.byteLength > maxBytes) {
      return { ok: false, error: "File must be between 1 byte and 15 MB." };
    }
    const file = new File([bytes], fileName, { type: mimeType });
    const publicUrl = await driver.uploadFile(file);
    const attachmentType: "image" | "audio" | "video" | "file" = /^image\//i.test(
      mimeType,
    )
      ? "image"
      : /^audio\//i.test(mimeType)
        ? "audio"
        : /^video\//i.test(mimeType)
          ? "video"
          : "file";
    return {
      ok: true,
      url: publicUrl,
      fileName,
      mimeType,
      attachmentType,
    };
  },
);

export const deleteChatUploadedMedia = server(
  async (args?: {
    orgId?: number;
    url?: string;
  }): Promise<{ ok: boolean }> => {
    const orgId = Number(args?.orgId ?? 0);
    const url = String(args?.url ?? "").trim();
    if (!orgId || !url) return { ok: false };
    try {
      const { createR2FileDriver } = await import("@/db/r2Storage");
      const driver = createR2FileDriver();
      if (!driver) return { ok: false };
      await driver.deleteFile(url);
      return { ok: true };
    } catch {
      return { ok: false };
    }
  },
);

export const sendChatUploadedMedia = server(
  async (args?: {
    orgId?: number;
    conversationId?: number;
    senderName?: string;
    url?: string;
    fileName?: string;
    mimeType?: string;
    attachmentType?: "image" | "audio" | "video" | "file";
    caption?: string;
    autoPauseAi?: boolean;
    autoPauseMinutes?: number;
  }): Promise<{ ok: boolean; error?: string }> => {
    const orgId = Number(args?.orgId ?? 0);
    const conversationId = Number(args?.conversationId ?? 0);
    const publicUrl = String(args?.url ?? "").trim();
    const fileName = String(args?.fileName ?? "attachment").trim().slice(0, 120);
    const mimeType = String(args?.mimeType ?? "application/octet-stream").trim();
    const attachmentType = args?.attachmentType ?? "file";
    const caption = String(args?.caption ?? "").trim() || null;
    if (!orgId || !conversationId || !publicUrl) {
      return { ok: false, error: "Missing uploaded media URL." };
    }
    const conv: any = await ChatConversationModel.findOne({
      where: { id: conversationId, organization: orgId },
    });
    if (!conv) return { ok: false, error: "Conversation not found." };

    await ChatMessageModel.create({
      data: {
        organization: orgId,
        conversation: conversationId,
        direction: "outbound",
        senderType: "agent",
        senderName: String(args?.senderName ?? "Agent").trim() || "Agent",
        type: attachmentType === "image" ? "image" : "file",
        body: caption || (attachmentType === "file" ? fileName : null),
        attachmentUrl: publicUrl,
        metaJson: JSON.stringify({
          attachmentType,
          fileName,
          mimeType,
          ...(caption ? { caption } : {}),
        }),
      },
    });
    await ChatConversationModel.update({
      where: { id: conversationId },
      data: {
        lastMessagePreview: (
          caption ||
          (attachmentType === "audio"
            ? "Sent a voice message"
            : attachmentType === "image"
              ? "Sent an image"
              : attachmentType === "video"
                ? "Sent a video"
                : `Sent ${fileName}`)
        ).slice(0, 240),
        lastMessageAt: new Date(),
        ...(args?.autoPauseAi !== false &&
        (conv.aiEnabled || conv.aiPausedUntil)
          ? Number(args?.autoPauseMinutes ?? 5) > 0
            ? {
                aiEnabled: true,
                aiPausedUntil: new Date(
                  Date.now() + Number(args?.autoPauseMinutes ?? 5) * 60_000,
                ),
              }
            : {
                aiEnabled: false,
                aiPausedUntil: null,
              }
          : {}),
      },
    });

    if (conv.channel === "messenger" && conv.contactHandle) {
      const fbRes = await sendFacebookMessage({
        orgId,
        pageId: extractPageId(conv),
        recipientId: String(conv.contactHandle),
        text: "",
        attachmentUrl: publicUrl,
        attachmentType,
      });
      if (!fbRes.ok) return { ok: false, error: fbRes.error };
      if (caption) {
        const capRes = await sendFacebookMessage({
          orgId,
          pageId: extractPageId(conv),
          recipientId: String(conv.contactHandle),
          text: caption,
        });
        if (!capRes.ok) return { ok: false, error: capRes.error };
      }
    }
    return { ok: true };
  },
);

export const draftCustomerAiReplyForChat = server(
  async (args?: {
    orgId?: number;
    conversationId?: number;
  }): Promise<{ ok: boolean; reply?: string; error?: string }> => {
    const orgId = Number(args?.orgId ?? 0);
    const conversationId = Number(args?.conversationId ?? 0);
    if (!orgId || !conversationId) {
      return { ok: false, error: "Select a conversation first." };
    }
    const [conv, org, historyRows] = await Promise.all([
      ChatConversationModel.findOne({
        where: { id: conversationId, organization: orgId },
      }),
      OrganizationModel.findOne({
        where: { id: orgId },
        select: { name: true, currency: true },
      }),
      ChatMessageModel.find({
        where: { organization: orgId, conversation: conversationId },
        select: { direction: true, type: true, body: true, attachmentUrl: true },
        order: { id: "desc" },
        limit: { take: 8, skip: 0 },
      }).catch(() => []),
    ]);
    if (!conv) return { ok: false, error: "Conversation not found." };

    const ordered = (Array.isArray(historyRows) ? historyRows : []).reverse();
    const lastInbound = [...ordered]
      .reverse()
      .find((r: any) => r.direction === "inbound" && String(r.body ?? "").trim());
    const history = ordered
      .map((r: any) => {
        const txt = typeof r.body === "string" ? r.body.trim() : "";
        if (!txt) return null;
        return {
          role: r.direction === "outbound" ? ("assistant" as const) : ("user" as const),
          content: txt,
        };
      })
      .filter((m): m is { role: "assistant" | "user"; content: string } => m !== null);

    const aiRes = await runCustomerAI({
      room: `conv_draft:${conversationId}`,
      orgId,
      orgName: String((org as any)?.name ?? "Shop"),
      branchId: (conv as any).branch
        ? Number(
            typeof (conv as any).branch === "object"
              ? (conv as any).branch.id
              : (conv as any).branch,
          )
        : null,
      currency: String((org as any)?.currency ?? "BDT"),
      message: `${
        String(lastInbound?.body ?? "").trim() ||
        "Suggest a polite helpful next reply to this customer."
      }\n\n[AGENT TEXT-ONLY DRAFT: This reply goes into a human agent's plain text input box. NO product cards, carousel, quick-reply buttons, or receipt templates will be sent. Write plain text ONLY — list real names and prices directly in text when relevant, and NEVER mention "Order Now", "View Details", cards, or clicking buttons.]`,
      history,
      customerName: conv.contactName ? String(conv.contactName) : null,
      customerPhone: conv.contactPhone ? String(conv.contactPhone) : null,
      channel: "agent_draft",
    });
    const reply = String(aiRes.reply ?? "").trim();
    if (!aiRes.ok || !reply) {
      return { ok: false, error: aiRes.error || "Could not draft AI reply." };
    }
    return { ok: true, reply };
  },
);

export type ChatLinkableCustomer = {
  id: number;
  name: string;
  phone: string | null;
  code: string | null;
  customerType: string;
};

export const searchCustomersForChatLink = server(
  async (args?: {
    orgId?: number;
    query?: string;
  }): Promise<ChatLinkableCustomer[]> => {
    const orgId = Number(args?.orgId ?? 0);
    if (!orgId) return [];
    const q = String(args?.query ?? "").trim().toLowerCase();

    try {
      const { CustomerModel } = await import("@xanos/customers/db");
      const rows = (await CustomerModel.find({
        where: { organization: orgId },
        order: { id: "desc" },
        limit: { take: 60, skip: 0 },
      })) as any[];

      const list: ChatLinkableCustomer[] = (rows ?? []).map((r: any) => ({
        id: Number(r.id),
        name: String(r.name ?? ""),
        phone: r.phone ? String(r.phone) : null,
        code: r.code ? String(r.code) : null,
        customerType: String(r.customerType ?? "retail"),
      }));

      if (!q) return list.slice(0, 15);
      return list
        .filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            (c.phone ?? "").toLowerCase().includes(q) ||
            (c.code ?? "").toLowerCase().includes(q),
        )
        .slice(0, 15);
    } catch {
      return [];
    }
  },
);

export const linkConversationCustomer = server(
  async (args?: {
    orgId?: number;
    conversationId?: number;
    customerId?: number;
  }): Promise<{ ok: boolean; error?: string }> => {
    const orgId = Number(args?.orgId ?? 0);
    const conversationId = Number(args?.conversationId ?? 0);
    const customerId = Number(args?.customerId ?? 0);
    if (!orgId || !conversationId || !customerId) {
      return { ok: false, error: "Invalid request." };
    }
    try {
      const conv = (await ChatConversationModel.findOne({
        where: { id: conversationId, organization: orgId },
      })) as any;
      if (!conv) return { ok: false, error: "Conversation not found." };

      await ChatConversationModel.update({
        where: { id: conversationId },
        data: { customerId },
      });
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || "Failed to link customer." };
    }
  },
);

export const unlinkConversationCustomer = server(
  async (args?: {
    orgId?: number;
    conversationId?: number;
  }): Promise<{ ok: boolean; error?: string }> => {
    const orgId = Number(args?.orgId ?? 0);
    const conversationId = Number(args?.conversationId ?? 0);
    if (!orgId || !conversationId) {
      return { ok: false, error: "Invalid request." };
    }
    try {
      const conv = (await ChatConversationModel.findOne({
        where: { id: conversationId, organization: orgId },
      })) as any;
      if (!conv) return { ok: false, error: "Conversation not found." };

      await ChatConversationModel.update({
        where: { id: conversationId },
        data: { customerId: null },
      });
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || "Failed to unlink customer." };
    }
  },
);
