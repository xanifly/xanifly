import { context } from "xanix";
import { Auth } from "@/auth/session";
import { sendOrgResendEmail } from "@xanos/resend/client";
import { canUserAccessOrg } from "@/workspace-ai/authGuard";

/**
 * POST /api/ai/send-email
 *
 * Sends an email via the organization's connected Resend integration.
 * Authenticated users only — API key never leaves the server.
 */
export async function POST() {
  const user = Auth.data();
  if (!user) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await context().body<{
      orgId?: number;
      to?: string | string[];
      subject?: string;
      text?: string;
      html?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const to = body?.to;
    const subject = String(body?.subject ?? "").trim();
    const text = String(body?.text ?? "").trim();
    const html = body?.html ? String(body.html) : undefined;

    if (!orgId || !to || !subject || (!text && !html)) {
      return Response.json(
        {
          ok: false,
          error: "Missing required fields: orgId, to, subject, and text/html.",
        },
        { status: 400 },
      );
    }
    if (!(await canUserAccessOrg(user.id, orgId))) {
      return Response.json({ ok: false, error: "Forbidden" }, { status: 403 });
    }

    const result = await sendOrgResendEmail(orgId, {
      to,
      subject,
      text: text || undefined,
      html,
    });

    if (!result.ok) {
      return Response.json(
        {
          ok: false,
          error:
            (result as any).error ||
            "Could not send email. Please check Resend integration settings.",
        },
        { status: 400 },
      );
    }

    return Response.json({
      ok: true,
      message: "Email sent successfully.",
      data: result,
    });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to send email.",
      },
      { status: 500 },
    );
  }
}
