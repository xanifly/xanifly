import { context } from "xanix";
import {
  Auth,
  OrganizationIntegrationModel,
  OrganizationModel,
  saveOrgIntegration,
} from "xanos";
import { upsIssueToken, type UpsEnv } from "../../client";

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
      env?: UpsEnv;
      clientId?: string;
      clientSecret?: string;
      accountNumber?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const env: UpsEnv = body?.env === "sandbox" ? "sandbox" : "production";
    const clientId = String(body?.clientId ?? "").trim();
    const clientSecret = String(body?.clientSecret ?? "").trim();
    const accountNumber = String(body?.accountNumber ?? "").trim();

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

    const tok = await upsIssueToken(env, {
      clientId,
      clientSecret,
      accountNumber,
    });
    if (!tok.ok) {
      return Response.json({ ok: false, error: tok.error }, { status: 400 });
    }

    const existing: any = await OrganizationIntegrationModel.findOne({
      where: {
        organization: org.id,
        integration: "ups",
        identifier: `ups_${env}`,
      },
    });

    await saveOrgIntegration(
      org.id,
      {
        id: existing ? Number(existing.id) : undefined,
        integrationId: "ups",
        label:
          body?.label?.trim() ||
          `UPS (${env === "sandbox" ? "CIE Sandbox" : "Live"})`,
        identifier: `ups_${env}`,
        branchId: "all",
        config: {
          env,
          clientId,
          clientSecret,
          secret: clientSecret,
          accountNumber,
        },
      },
      user.id,
    );

    return Response.json({ ok: true, env });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to connect UPS.",
      },
      { status: 400 },
    );
  }
}
