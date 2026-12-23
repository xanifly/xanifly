import { OrganizationIntegrationModel } from "xanos";

const RESEND_BASE_URL = "https://api.resend.com";

export type ResendEmailInput = {
  from?: string;
  to: string | string[];
  subject: string;
  html?: string;
  text?: string;
  replyTo?: string;
};

async function resendFetch<T>(
  apiKey: string,
  path: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number }> {
  if (!apiKey.trim()) {
    return {
      ok: false,
      status: 400,
      error: "Resend API Key is required.",
    };
  }
  try {
    const res = await fetch(`${RESEND_BASE_URL}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${apiKey.trim()}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(12_000),
    });
    const json = (await res.json().catch(() => ({}))) as T & {
      message?: string;
      name?: string;
    };
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: json?.message || `Resend API error (${res.status}).`,
      };
    }
    return { ok: true, data: json };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error: err instanceof Error ? err.message : "Could not reach Resend API.",
    };
  }
}

export async function resendListDomains(apiKey: string) {
  return resendFetch<{
    data?: Array<{ id: string; name: string; status: string }>;
  }>(apiKey, "/domains", { method: "GET" });
}

export async function resendSendEmail(
  apiKey: string,
  input: ResendEmailInput & { from: string },
) {
  return resendFetch<{ id?: string }>(apiKey, "/emails", {
    method: "POST",
    body: JSON.stringify({
      from: input.from,
      to: Array.isArray(input.to) ? input.to : [input.to],
      subject: input.subject,
      ...(input.html ? { html: input.html } : {}),
      ...(input.text ? { text: input.text } : {}),
      ...(input.replyTo ? { reply_to: input.replyTo } : {}),
    }),
  });
}

// ---------------------------------------------------------------------------
// Org-aware helpers (used by @xanos/invoices, @xanos/orders, @xanos/chat)
// ---------------------------------------------------------------------------

export async function resolveResendSession(orgId: number): Promise<
  | {
      ok: true;
      apiKey: string;
      fromEmail: string;
      fromName?: string;
      replyTo?: string;
    }
  | { ok: false; error: string }
> {
  const conn: any = await OrganizationIntegrationModel.findOne({
    where: { organization: orgId, integration: "resend", status: "active" },
  });
  if (!conn) {
    return {
      ok: false,
      error: "No active Resend connection found for this organization.",
    };
  }
  let parsed: Record<string, any> = {};
  if (typeof conn.config === "string" && conn.config.trim()) {
    try {
      parsed = JSON.parse(conn.config) as Record<string, any>;
    } catch {
      parsed = {};
    }
  } else if (conn.config && typeof conn.config === "object") {
    parsed = conn.config as Record<string, any>;
  }
  const apiKey = String(parsed.apiKey ?? parsed.secret ?? "").trim();
  const fromEmail = String(parsed.fromEmail ?? "").trim();
  const fromName = parsed.fromName ? String(parsed.fromName).trim() : undefined;
  const replyTo = parsed.replyTo ? String(parsed.replyTo).trim() : undefined;
  if (!apiKey || !fromEmail) {
    return {
      ok: false,
      error: "Resend API Key or From Email is missing. Please reconnect.",
    };
  }
  return { ok: true, apiKey, fromEmail, fromName, replyTo };
}

export async function sendOrgResendEmail(
  orgId: number,
  input: ResendEmailInput,
) {
  const s = await resolveResendSession(orgId);
  if (!s.ok) return s;
  const defaultFrom = s.fromName
    ? `${s.fromName} <${s.fromEmail}>`
    : s.fromEmail;
  return resendSendEmail(s.apiKey, {
    ...input,
    from: input.from || defaultFrom,
    replyTo: input.replyTo || s.replyTo,
  });
}
