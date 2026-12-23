import { context } from "xanix";
import {
  Auth,
  OrganizationIntegrationModel,
  OrganizationModel,
  saveOrgIntegration,
} from "xanos";
import { paypalIssueToken, type PaypalEnv } from "../../client";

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
      env?: PaypalEnv;
      clientId?: string;
      clientSecret?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const env: PaypalEnv = body?.env === "sandbox" ? "sandbox" : "production";
    const clientId = String(body?.clientId ?? "").trim();
    const clientSecret = String(body?.clientSecret ?? "").trim();

    if (!orgId || !clientId || !clientSecret) {
      return Response.json(
        {
          ok: false,
          error: "Organization, Client ID, and Client Secret are required.",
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

    const tok = await paypalIssueToken(env, { clientId, clientSecret });
    if (!tok.ok) {
      return Response.json({ ok: false, error: tok.error }, { status: 400 });
    }

    const existing: any = await OrganizationIntegrationModel.findOne({
      where: {
        organization: org.id,
        integration: "paypal",
        identifier: `paypal_${env}`,
      },
    });

    await saveOrgIntegration(
      org.id,
      {
        id: existing ? Number(existing.id) : undefined,
        integrationId: "paypal",
        label:
          body?.label?.trim() ||
          `PayPal (${env === "sandbox" ? "Sandbox" : "Live"})`,
        identifier: `paypal_${env}`,
        branchId: "all",
        config: {
          env,
          clientId,
          clientSecret,
          secret: clientSecret,
        },
      },
      user.id,
    );

    return Response.json({ ok: true, env });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to connect PayPal.",
      },
      { status: 400 },
    );
  }
}
