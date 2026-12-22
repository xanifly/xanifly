const TG_API = "https://api.telegram.org";

export async function getTelegramBotInfo(token: string): Promise<
  | { ok: true; botId: string; name: string; username: string }
  | { ok: false; error: string }
> {
  const clean = token.trim();
  if (!clean) return { ok: false, error: "Bot token is required." };
  try {
    const res = await fetch(`${TG_API}/bot${clean}/getMe`, {
      signal: AbortSignal.timeout(8_000),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      description?: string;
      result?: { id?: number; first_name?: string; username?: string };
    };
    if (!res.ok || !data.ok || !data.result?.id) {
      return {
        ok: false,
        error: data.description || `Invalid Telegram bot token (${res.status}).`,
      };
    }
    return {
      ok: true,
      botId: String(data.result.id),
      name:
        data.result.first_name?.trim() ||
        (data.result.username ? `@${data.result.username}` : `Bot ${data.result.id}`),
      username: data.result.username?.trim() || String(data.result.id),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to verify Telegram bot token.",
    };
  }
}

export async function setTelegramWebhook(params: {
  token: string;
  webhookUrl: string;
  secretToken: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { token, webhookUrl, secretToken } = params;
  try {
    const res = await fetch(`${TG_API}/bot${token.trim()}/setWebhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: webhookUrl,
        secret_token: secretToken,
        allowed_updates: ["message", "edited_message"],
      }),
      signal: AbortSignal.timeout(8_000),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      description?: string;
    };
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error: data.description || `Failed to set Telegram webhook (${res.status}).`,
      };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to set Telegram webhook.",
    };
  }
}

export async function getTelegramFileUrl(params: {
  token: string;
  fileId: string;
}): Promise<string | null> {
  const { token, fileId } = params;
  if (!token || !fileId) return null;
  try {
    const res = await fetch(
      `${TG_API}/bot${token.trim()}/getFile?file_id=${encodeURIComponent(fileId)}`,
      { signal: AbortSignal.timeout(8_000) },
    );
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      result?: { file_path?: string };
    };
    if (!res.ok || !data.ok || !data.result?.file_path) return null;
    return `${TG_API}/file/bot${token.trim()}/${data.result.file_path}`;
  } catch {
    return null;
  }
}

export async function sendTelegramBotMessage(params: {
  token: string;
  chatId: string;
  text: string;
}): Promise<{ ok: true; messageId?: string } | { ok: false; error: string }> {
  const { token, chatId, text } = params;
  if (!token || !chatId || !text.trim()) {
    return { ok: false, error: "Missing token, chatId, or text." };
  }
  try {
    const res = await fetch(`${TG_API}/bot${token.trim()}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: text.trim(),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      description?: string;
      result?: { message_id?: number };
    };
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error: data.description || `Telegram API error (${res.status}).`,
      };
    }
    return {
      ok: true,
      messageId: data.result?.message_id ? String(data.result.message_id) : undefined,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to send Telegram message.",
    };
  }
}

export async function sendTelegramChatAction(params: {
  token: string;
  chatId: string;
  action?: "typing";
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { token, chatId, action = "typing" } = params;
  if (!token || !chatId) return { ok: false, error: "Missing token or chatId." };
  try {
    const res = await fetch(`${TG_API}/bot${token.trim()}/sendChatAction`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, action }),
      signal: AbortSignal.timeout(6_000),
    });
    if (!res.ok) return { ok: false, error: `Telegram API error (${res.status})` };
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to send chat action.",
    };
  }
}
