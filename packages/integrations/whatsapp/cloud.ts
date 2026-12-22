const GRAPH_VERSION = "v21.0";

export function getWhatsAppWebhookConfig() {
  const appSecret =
    process.env.WHATSAPP_APP_SECRET?.trim() ||
    process.env.META_APP_SECRET?.trim() ||
    "";
  const verifyToken =
    process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN?.trim() ||
    process.env.META_WEBHOOK_VERIFY_TOKEN?.trim() ||
    "";
  return { appSecret, verifyToken };
}

export async function sendWhatsAppGraphMessage(params: {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  text: string;
}): Promise<{ ok: true; messageId?: string } | { ok: false; error: string }> {
  const { phoneNumberId, accessToken, to, text } = params;
  if (!phoneNumberId || !accessToken || !to || !text.trim()) {
    return {
      ok: false,
      error: "Missing phoneNumberId, accessToken, recipient, or text.",
    };
  }

  try {
    const url = `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(phoneNumberId)}/messages`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: to.replace(/[^\d]/g, ""),
        type: "text",
        text: { preview_url: true, body: text.trim() },
      }),
      signal: AbortSignal.timeout(10_000),
    });

    const data = (await res.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };

    if (!res.ok) {
      return {
        ok: false,
        error: data?.error?.message || `WhatsApp API error (${res.status})`,
      };
    }

    return { ok: true, messageId: data?.messages?.[0]?.id };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to call WhatsApp API",
    };
  }
}

export async function fetchWhatsAppMediaUrl(params: {
  mediaId: string;
  accessToken: string;
}): Promise<{ url: string | null; mimeType: string | null }> {
  const { mediaId, accessToken } = params;
  if (!mediaId || !accessToken) return { url: null, mimeType: null };

  try {
    const res = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(mediaId)}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(8_000),
      },
    );
    const data = (await res.json().catch(() => ({}))) as {
      url?: string;
      mime_type?: string;
    };
    if (!res.ok || !data.url) return { url: null, mimeType: null };
    return { url: data.url, mimeType: data.mime_type ?? null };
  } catch {
    return { url: null, mimeType: null };
  }
}

export async function markWhatsAppMessageRead(params: {
  phoneNumberId: string;
  accessToken: string;
  messageId: string;
  showTyping?: boolean;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { phoneNumberId, accessToken, messageId, showTyping } = params;
  if (!phoneNumberId || !accessToken || !messageId) {
    return { ok: false, error: "Missing phoneNumberId, accessToken, or messageId." };
  }

  try {
    const url = `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(phoneNumberId)}/messages`;
    const body: Record<string, any> = {
      messaging_product: "whatsapp",
      status: "read",
      message_id: messageId,
    };
    if (showTyping) {
      body.typing_indicator = { type: "text" };
    }
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      return {
        ok: false,
        error: data?.error?.message || `WhatsApp API error (${res.status})`,
      };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to mark WhatsApp message read",
    };
  }
}
