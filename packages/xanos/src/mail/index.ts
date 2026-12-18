import { createElement, type ReactElement } from "react";
import { render, toPlainText } from "@react-email/render";
import { Resend } from "resend";
import { NotificationEmail } from "./templates/NotificationEmail";
import { OrganizationInvitationEmail } from "./templates/OrganizationInvitationEmail";
import { OtpEmail } from "./templates/OtpEmail";
import { WelcomeEmail } from "./templates/WelcomeEmail";

export type SendMailOptions = {
  to: string | string[];
  subject: string;
  react?: ReactElement;
  html?: string;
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

export const Mail = {
  async send(options: SendMailOptions): Promise<SendMailResult> {
    const resend = getResendClient();
    const from = options.from ?? getDefaultFrom();
    const html =
      options.html ?? (options.react ? await render(options.react) : "");
    const text = options.text ?? (html ? toPlainText(html) : undefined);

    if (!html && !text) {
      throw new Error("Email content (react, html, or text) is required");
    }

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
      html,
      ...(text ? { text } : {}),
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
    const subject =
      params.purpose === "signup"
        ? "Verify your email for Xanifly"
        : "Your Xanifly login code";

    return this.send({
      to: params.to,
      subject,
      react: createElement(OtpEmail, {
        code: params.code,
        purpose: params.purpose,
      }),
    });
  },

  async sendWelcome(params: {
    to: string;
    name: string;
    dashboardUrl?: string;
    starterCredit?: string;
  }): Promise<SendMailResult> {
    return this.send({
      to: params.to,
      subject: "Welcome to Xanifly — Your account is ready",
      react: createElement(WelcomeEmail, {
        name: params.name,
        email: params.to,
        dashboardUrl: params.dashboardUrl,
        starterCredit: params.starterCredit,
      }),
    });
  },

  async sendOrganizationInvitation(params: {
    to: string;
    organizationName: string;
    branchName?: string | null;
    inviterName?: string | null;
    acceptUrl: string;
  }): Promise<SendMailResult> {
    return this.send({
      to: params.to,
      subject: `You're invited to join ${params.organizationName} on Xanifly`,
      react: createElement(OrganizationInvitationEmail, {
        organizationName: params.organizationName,
        branchName: params.branchName,
        inviterName: params.inviterName,
        acceptUrl: params.acceptUrl,
      }),
    });
  },

  async sendNotification(params: {
    to: string;
    title: string;
    message: string;
    actionUrl?: string;
    actionLabel?: string;
  }): Promise<SendMailResult> {
    return this.send({
      to: params.to,
      subject: params.title,
      react: createElement(NotificationEmail, {
        title: params.title,
        message: params.message,
        actionUrl: params.actionUrl,
        actionLabel: params.actionLabel,
      }),
    });
  },
};

export default Mail;
