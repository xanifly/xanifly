import { Resend } from "resend";

export type SendMailOptions = {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  from?: string;
  replyTo?: string | string[];
};

export type SendMailResult = {
  delivered: boolean;
  id: string | null;
};

let client: Resend | null = null;

function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return null;
  if (!client) {
    client = new Resend(apiKey);
  }
  return client;
}

function getDefaultFrom(): string {
  return process.env.MAIL_FROM?.trim() || "Xanifly <noreply@xanifly.com>";
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function wrapEmailLayout(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:32px 16px;background:#f5f5f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#171717;">
  <div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e5e5e5;border-radius:8px;padding:28px;">
    <div style="font-size:15px;font-weight:600;letter-spacing:-0.01em;margin-bottom:18px;color:#171717;">Xanifly</div>
    ${bodyHtml}
    <div style="margin-top:24px;padding-top:16px;border-top:1px solid #ececec;font-size:12px;color:#737373;">
      If you did not request this email, you can safely ignore it.
    </div>
  </div>
</body>
</html>`;
}

export const Mail = {
  async send(options: SendMailOptions): Promise<SendMailResult> {
    const resend = getResendClient();
    const from = options.from ?? getDefaultFrom();

    if (!resend) {
      if (IS_DEV) {
        console.log(
          `[Xanifly Mail Dev] To: ${Array.isArray(options.to) ? options.to.join(", ") : options.to} | Subject: ${options.subject}`,
        );
        return { delivered: false, id: null };
      }
      throw new Error("RESEND_API_KEY is not configured");
    }

    const { data, error } = await resend.emails.send({
      from,
      to: options.to,
      subject: options.subject,
      html: options.html,
      ...(options.text ? { text: options.text } : {}),
      ...(options.replyTo ? { replyTo: options.replyTo } : {}),
    });

    if (error) {
      throw new Error(error.message || "Failed to send email via Resend");
    }

    return { delivered: true, id: data?.id ?? null };
  },

  async sendOtp(params: {
    to: string;
    code: string;
    purpose: "login" | "signup";
  }): Promise<SendMailResult> {
    const isSignup = params.purpose === "signup";
    const subject = isSignup
      ? "Verify your email for Xanifly"
      : "Your Xanifly login code";
    const headline = isSignup
      ? "Verify your email address"
      : "Sign in verification code";
    const intro = isSignup
      ? "Use this 6-digit code to verify your email and continue creating your Xanifly account."
      : "Use this 6-digit code to sign in to your Xanifly workspace.";

    const html = wrapEmailLayout(
      subject,
      `<h1 style="margin:0 0 8px;font-size:18px;font-weight:600;color:#171717;">${escapeHtml(headline)}</h1>
      <p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:#525252;">${escapeHtml(intro)}</p>
      <div style="background:#f5f5f5;border:1px solid #e5e5e5;border-radius:6px;padding:14px 18px;text-align:center;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:26px;font-weight:700;letter-spacing:0.25em;color:#171717;">
        ${escapeHtml(params.code)}
      </div>
      <p style="margin:16px 0 0;font-size:12px;color:#737373;">This code expires in 10 minutes.</p>`,
    );

    return this.send({
      to: params.to,
      subject,
      html,
      text: `${intro}\n\nYour code: ${params.code}\nExpires in 10 minutes.`,
    });
  },

  async sendOrganizationInvitation(params: {
    to: string;
    organizationName: string;
    inviterName?: string | null;
    acceptUrl: string;
  }): Promise<SendMailResult> {
    const subject = `You're invited to join ${params.organizationName} on Xanifly`;
    const inviter = params.inviterName?.trim() || "A team administrator";

    const html = wrapEmailLayout(
      subject,
      `<h1 style="margin:0 0 8px;font-size:18px;font-weight:600;color:#171717;">Organization Invitation</h1>
      <p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:#525252;">
        <strong>${escapeHtml(inviter)}</strong> invited you to join <strong>${escapeHtml(params.organizationName)}</strong> on Xanifly.
      </p>
      <a href="${escapeHtml(params.acceptUrl)}" style="display:inline-block;background:#171717;color:#ffffff;text-decoration:none;font-size:14px;font-weight:500;padding:10px 18px;border-radius:6px;">
        Accept Invitation
      </a>`,
    );

    return this.send({
      to: params.to,
      subject,
      html,
      text: `${inviter} invited you to join ${params.organizationName} on Xanifly.\nAccept here: ${params.acceptUrl}`,
    });
  },

  async sendNotification(params: {
    to: string;
    title: string;
    message: string;
    actionUrl?: string;
  }): Promise<SendMailResult> {
    const actionBlock = params.actionUrl
      ? `<a href="${escapeHtml(params.actionUrl)}" style="display:inline-block;margin-top:16px;background:#171717;color:#ffffff;text-decoration:none;font-size:13px;font-weight:500;padding:8px 16px;border-radius:6px;">View Details</a>`
      : "";

    const html = wrapEmailLayout(
      params.title,
      `<h1 style="margin:0 0 8px;font-size:18px;font-weight:600;color:#171717;">${escapeHtml(params.title)}</h1>
      <p style="margin:0;font-size:14px;line-height:1.5;color:#525252;">${escapeHtml(params.message)}</p>
      ${actionBlock}`,
    );

    return this.send({
      to: params.to,
      subject: params.title,
      html,
      text: params.actionUrl
        ? `${params.title}\n\n${params.message}\n\n${params.actionUrl}`
        : `${params.title}\n\n${params.message}`,
    });
  },
};
