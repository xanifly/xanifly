import { server } from "xanix";
import { OrganizationAppModel, OrganizationIntegrationModel } from "xanos";
import { UserProfileModel } from "xanos/db";
import { sendFacebookMessage, sendFacebookTyping } from "@xanos/facebook/events";
import { sendInstagramMessage, sendInstagramTyping } from "@xanos/instagram/events";
import { sendWhatsAppMessage } from "@xanos/whatsapp/events";
import { sendTelegramMessage, sendTelegramTyping } from "@xanos/telegram/events";
import { pushLiveChatReply } from "@xanos/live-chat/events";
import { ChatConversationModel } from "./db";

export type ChatUserSettings = {
  soundNotifications: boolean;
  desktopNotifications: boolean;
  enterToSend: boolean;
  sendTypingIndicator: boolean;
  autoPauseAiOnReply: boolean;
};

export const DEFAULT_CHAT_SETTINGS: ChatUserSettings = {
  soundNotifications: true,
  desktopNotifications: false,
  enterToSend: true,
  sendTypingIndicator: true,
  autoPauseAiOnReply: true,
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
          where: { organization: orgId, status: "installed" },
        }) as Promise<any[]>,
      ]);
      if (!conv) return empty;

      const installedSet = new Set(
        (installedApps ?? []).map((a: any) => String(a.appId ?? "")),
      );
      const hasCustomersApp = installedSet.has("customers");
      const hasOrdersApp = installedSet.has("orders");
      const hasCallsApp = installedSet.has("calls");
      if (!hasCustomersApp && !hasOrdersApp && !hasCallsApp) return empty;

      let customerRow: any = null;
      const contactPhone = String(conv.contactPhone ?? "").trim();
      const contactName = String(conv.contactName ?? "").trim();
      const linkedCustomerId = Number(conv.customerId ?? 0);

      if (hasCustomersApp) {
        try {
          const { CustomerModel } = await import("@xanos/customers/db");
          if (linkedCustomerId > 0) {
            customerRow = await CustomerModel.findOne({
              where: { id: linkedCustomerId, organization: orgId },
            });
          }
          if (!customerRow && contactPhone) {
            customerRow = await CustomerModel.findOne({
              where: { organization: orgId, phone: contactPhone },
            });
          }
          if (
            !customerRow &&
            contactName &&
            !contactName.startsWith("FB User ")
          ) {
            customerRow = await CustomerModel.findOne({
              where: { organization: orgId, name: contactName },
            });
          }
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
      };
    } catch {
      return empty;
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
