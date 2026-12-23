import { context } from "xanix";
import {
  Auth,
  OrganizationIntegrationModel,
  OrganizationModel,
  saveOrgIntegration,
} from "xanos";
import { resendListDomains } from "../../client";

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
      apiKey?: string;
      fromEmail?: string;
      fromName?: string;
      replyTo?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const apiKey = String(body?.apiKey ?? "").trim();
    const fromEmail = String(body?.fromEmail ?? "").trim();
    const fromName = String(body?.fromName ?? "").trim();
    const replyTo = String(body?.replyTo ?? "").trim();

    if (!orgId || !apiKey || !fromEmail) {
      return Response.json(
        {
          ok: false,
          error: "Organization, Resend API Key, and From Email are required.",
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

    const check = await resendListDomains(apiKey);
    // Sending-only Resend keys return 401/403 with "restricted_api_key" name — allow only valid restricted send keys or 200 OK
    let domainsCount = 0;
    let restricted = false;
    if (!check.ok) {
      const lower = (check.error ?? "").toLowerCase();
      if (/restricted|only send/.test(lower)) {
        restricted = true;
      } else {
        return Response.json(
          { ok: false, error: check.error },
          { status: 400 },
        );
      }
    } else {
      domainsCount = check.data?.data?.length ?? 0;
    }

    const existing: any = await OrganizationIntegrationModel.findOne({
      where: {
        organization: org.id,
        integration: "resend",
        identifier: `resend_${fromEmail.toLowerCase()}`,
      },
    });

    await saveOrgIntegration(
      org.id,
      {
        id: existing ? Number(existing.id) : undefined,
        integrationId: "resend",
        label: body?.label?.trim() || `Resend (${fromEmail})`,
        identifier: `resend_${fromEmail.toLowerCase()}`,
        branchId: "all",
        config: {
          apiKey,
          secret: apiKey,
          fromEmail,
          fromName,
          replyTo,
          domainsCount: String(domainsCount),
        },
      },
      user.id,
    );

    return Response.json({
      ok: true,
      fromEmail,
      domainsCount,
      restricted,
    });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to connect Resend.",
      },
      { status: 400 },
    );
  }
}
