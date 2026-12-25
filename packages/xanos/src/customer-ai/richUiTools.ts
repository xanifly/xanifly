import type { AiToolDefinition } from "../workspace-ai/types";

function parseJsonArray<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

/** Shared customer-facing Quick Replies tool (reused by integrations that support it). */
export const quickRepliesTool: AiToolDefinition = {
  name: "send_quick_replies",
  scope: "customer",
  description:
    'Attach tappable quick-reply buttons so the customer can respond with one tap (e.g. sizes ["M","L","XL"], colors, payment methods ["COD","bKash"], or Yes/No). Max 13 buttons, short titles (<=20 chars).',
  parameters: {
    type: "object",
    properties: {
      text: {
        type: "string",
        description: "Short prompt question shown above the buttons.",
      },
      buttons: {
        type: "string",
        description:
          'JSON array: [{"title":"M","payload":"SIZE_M"},{"title":"L","payload":"SIZE_L"}].',
      },
    },
    required: ["text", "buttons"],
  },
  execute(args) {
    const text = String(args.text ?? "").trim();
    const rawButtons = parseJsonArray<{ title?: string; payload?: string }>(
      args.buttons,
    );
    const buttons = rawButtons
      .map((b) => ({
        title: String(b?.title ?? "").trim().slice(0, 20),
        payload: String(b?.payload ?? b?.title ?? "").trim().slice(0, 1000),
      }))
      .filter((b) => b.title)
      .slice(0, 13);
    if (!text || buttons.length === 0) {
      return {
        ok: false,
        message: "text and at least one button are required.",
      };
    }
    return {
      ok: true,
      message: `Prepared ${buttons.length} quick-reply button(s).`,
      action: { type: "quick_replies", text, buttons },
    };
  },
};

/** Shared customer-facing Carousel Cards tool (reused by integrations that support it). */
export const cardsTool: AiToolDefinition = {
  name: "send_cards",
  scope: "customer",
  description:
    "Send rich carousel template cards (e.g. products, services, or items with image, title, subtitle, and tappable action buttons like 'Order Now'). Max 10 cards.",
  parameters: {
    type: "object",
    properties: {
      cards: {
        type: "string",
        description:
          'JSON array: [{"title":"Item — 850","subtitle":"In stock","imageUrl":"https://...","buttons":[{"title":"Order Now","payload":"ORDER_ID_12_Item"}]}].',
      },
    },
    required: ["cards"],
  },
  execute(args) {
    const rawCards = parseJsonArray<{
      title?: string;
      subtitle?: string;
      imageUrl?: string;
      buttons?: Array<{ title?: string; payload?: string; url?: string }>;
    }>(args.cards);
    const cards = rawCards
      .map((c) => ({
        title: String(c?.title ?? "").trim().slice(0, 80),
        subtitle: c?.subtitle
          ? String(c.subtitle).trim().slice(0, 80)
          : undefined,
        imageUrl:
          c?.imageUrl && /^https?:\/\//i.test(String(c.imageUrl))
            ? String(c.imageUrl)
            : undefined,
        buttons: Array.isArray(c?.buttons)
          ? c.buttons
              .map((b) => ({
                title: String(b?.title ?? "").trim().slice(0, 20),
                payload: b?.payload
                  ? String(b.payload).trim().slice(0, 1000)
                  : undefined,
                url:
                  b?.url && /^https?:\/\//i.test(String(b.url))
                    ? String(b.url)
                    : undefined,
              }))
              .filter((b) => b.title)
              .slice(0, 3)
          : undefined,
      }))
      .filter((c) => c.title)
      .slice(0, 10);
    if (cards.length === 0) {
      return { ok: false, message: "At least one valid card is required." };
    }
    return {
      ok: true,
      message: `Prepared ${cards.length} template card(s).`,
      action: { type: "cards", cards },
    };
  },
};

/** Shared customer-facing persistent Button Template tool (reused by integrations that support it). */
export const buttonsTool: AiToolDefinition = {
  name: "send_buttons",
  scope: "customer",
  description:
    'Send a persistent Button Template message with up to 3 buttons (e.g. "Track Order", "Talk to Agent", "View Catalog", or a payment/website URL). Unlike quick replies, these buttons stay clickable.',
  parameters: {
    type: "object",
    properties: {
      text: {
        type: "string",
        description: "Short message text shown above the buttons (<=640 chars).",
      },
      buttons: {
        type: "string",
        description:
          'JSON array (max 3): [{"title":"Track Order","payload":"TRACK_ORDER"},{"title":"Talk to Agent","payload":"HANDOFF"}]. Use "url" instead of "payload" for web links.',
      },
    },
    required: ["text", "buttons"],
  },
  execute(args) {
    const text = String(args.text ?? "").trim().slice(0, 640);
    const raw = parseJsonArray<{ title?: string; payload?: string; url?: string }>(
      args.buttons,
    );
    const buttons = raw
      .map((b) => ({
        title: String(b?.title ?? "").trim().slice(0, 20),
        payload: b?.payload ? String(b.payload).trim().slice(0, 1000) : undefined,
        url:
          b?.url && /^https?:\/\//i.test(String(b.url))
            ? String(b.url)
            : undefined,
      }))
      .filter((b) => b.title)
      .slice(0, 3);
    if (!text || buttons.length === 0) {
      return { ok: false, message: "text and at least one button are required." };
    }
    return {
      ok: true,
      message: `Prepared ${buttons.length} button(s).`,
      action: { type: "buttons", text, buttons },
    };
  },
};

/** Shared customer-facing Order Receipt / Invoice Template tool. */
export const receiptTool: AiToolDefinition = {
  name: "send_receipt",
  scope: "customer",
  description:
    "Send a rich Order Receipt / Invoice card right after an order is successfully created (call ONLY with real ORD-... data returned by orders.create_order).",
  parameters: {
    type: "object",
    properties: {
      recipientName: { type: "string", description: "Customer name." },
      orderNumber: { type: "string", description: "Real order number (ORD-...)." },
      currency: { type: "string", description: "Currency code (e.g. BDT, USD)." },
      paymentMethod: {
        type: "string",
        description: 'Payment label (e.g. "Cash on Delivery").',
      },
      address: { type: "string", description: "Delivery street address." },
      items: {
        type: "string",
        description:
          'JSON array: [{"title":"Product Name","quantity":1,"price":500,"imageUrl":"https://..."}].',
      },
      totalCost: { type: "number", description: "Final order total amount." },
    },
    required: ["recipientName", "orderNumber", "items", "totalCost"],
  },
  execute(args, info) {
    const rawItems = parseJsonArray<{
      title?: string;
      subtitle?: string;
      quantity?: number;
      price?: number;
      imageUrl?: string;
    }>(args.items);
    const elements = rawItems
      .map((it) => ({
        title: String(it?.title ?? "").trim().slice(0, 80),
        subtitle: it?.subtitle
          ? String(it.subtitle).trim().slice(0, 80)
          : undefined,
        quantity: Math.max(1, Number(it?.quantity ?? 1) || 1),
        price: Math.max(0, Number(it?.price ?? 0) || 0),
        ...(it?.imageUrl && /^https?:\/\//i.test(String(it.imageUrl))
          ? { imageUrl: String(it.imageUrl) }
          : {}),
      }))
      .filter((it) => it.title);
    if (elements.length === 0) {
      return { ok: false, message: "At least one receipt item is required." };
    }
    const totalCost = Math.max(0, Number(args.totalCost ?? 0) || 0);
    const receipt = {
      recipientName: String(args.recipientName ?? "Customer").trim(),
      orderNumber: String(args.orderNumber ?? "").trim(),
      currency: String(args.currency || info.currency || "BDT").toUpperCase(),
      paymentMethod: String(args.paymentMethod || "COD").trim(),
      elements,
      ...(args.address ? { address: { street1: String(args.address).trim() } } : {}),
      summary: { subtotal: totalCost, totalCost },
    };
    return {
      ok: true,
      message: `Prepared receipt for ${receipt.orderNumber}.`,
      action: { type: "receipt", receipt },
    };
  },
};
