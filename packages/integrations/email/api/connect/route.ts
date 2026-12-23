import { context } from "xanix";
import {
  Auth,
  OrganizationIntegrationModel,
  OrganizationModel,
  saveOrgIntegration,
} from "xanos";
import type { SmtpEncryption } from "../../client";

export async function POST() {
  const user = Auth.data();
  if (!user) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const ctx = context();
  try {
    const body = await ctx.body<{
      orgId?: number;
      label?: string;
      host?: string;
      port?: number | string;
      encryption?: SmtpEncryption;
      username?: string;
      password?: string;
      fromEmail?: string;
      fromName?: string;
      imapHost?: string;
      imapPort?: number | string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const host = String(body?.host ?? "").trim();
    const port = Number(body?.port ?? 587) || 587;
    const encryption: SmtpEncryption =
      body?.encryption === "ssl" || body?.encryption === "none"
        ? body.encryption
        : "tls";
    const username = String(body?.username ?? "").trim();
    const password = String(body?.password ?? "").trim();
    const fromEmail = String(body?.fromEmail ?? username).trim();
    const fromName = String(body?.fromName ?? "").trim();
    const imapHost = String(body?.imapHost ?? "").trim();
    const imapPort = body?.imapPort ? String(Number(body.imapPort) || "") : "";

    if (!orgId || !host || !username || !password || !fromEmail) {
      return Response.json(
        {
          ok: false,
          error:
            "Organization, SMTP Host, Username, Password, and From Email are required.",
        },
        { status: 400 },
      );
    }

    const org = await OrganizationModel.findOne({
      where: { id: orgId, status: "active" },
    });
    if (!org) {
      return Response.json(
        { ok: false, error: "Organization not found." },
        { status: 404 },
      );
    }

    const identifier = `smtp_${fromEmail.toLowerCase()}`;
    const existing: any = await OrganizationIntegrationModel.findOne({
      where: {
        organization: org.id,
        integration: "email",
        identifier,
      },
    });

    await saveOrgIntegration(
      org.id,
      {
        id: existing ? Number(existing.id) : undefined,
        integrationId: "email",
        label: body?.label?.trim() || fromEmail,
        identifier,
        branchId: "all",
        config: {
          host,
          port: String(port),
          encryption,
          username,
          password,
          secret: password,
          fromEmail,
          fromName,
          imapHost,
          imapPort,
        },
      },
      user.id,
    );

    return Response.json({ ok: true, host, port, fromEmail });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Failed to connect Business Email.",
      },
      { status: 400 },
    );
  }
}
