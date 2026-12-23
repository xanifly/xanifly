import { context } from "xanix";
import { Auth } from "xanos";
import { sendOrgResendEmail } from "../../client";

export async function POST() {
  const user = Auth.data();
  if (!user) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const ctx = context();
  try {
    const body = await ctx.body<{
      orgId?: number;
      to?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const to = String(body?.to ?? "").trim();

    if (!orgId || !to) {
      return Response.json(
        { ok: false, error: "Organization and recipient email are required." },
        { status: 400 },
      );
    }

    const res = await sendOrgResendEmail(orgId, {
      to,
      subject: "Xanifly Resend Test Email",
      html: `<div style="font-family:sans-serif;line-height:1.6"><h2>Resend Connected!</h2><p>This is a test email sent from your <strong>Xanifly</strong> workspace using Resend.</p></div>`,
      text: "Resend Connected! This is a test email sent from your Xanifly workspace using Resend.",
    });

    if (!res.ok) {
      return Response.json({ ok: false, error: res.error }, { status: 400 });
    }

    return Response.json({
      ok: true,
      id: res.data?.id ?? null,
    });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error:
          err instanceof Error ? err.message : "Failed to send test email.",
      },
      { status: 400 },
    );
  }
}
