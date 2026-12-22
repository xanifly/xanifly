import { context } from "xanix";
import {
  Auth,
  OrganizationIntegrationModel,
  OrganizationModel,
  saveOrgIntegration,
} from "xanos";
import { fedexIssueToken, type FedexEnv } from "../../client";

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
      env?: FedexEnv;
      clientId?: string;
      clientSecret?: string;
      accountNumber?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const env: FedexEnv = body?.env === "sandbox" ? "sandbox" : "production";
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

    const tok = await fedexIssueToken(env, {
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
        integration: "fedex",
        identifier: `fedex_${env}`,
      },
    });

    await saveOrgIntegration(
      org.id,
      {
        id: existing ? Number(existing.id) : undefined,
        integrationId: "fedex",
        label:
          body?.label?.trim() ||
          `FedEx (${env === "sandbox" ? "Sandbox" : "Live"})`,
        identifier: `fedex_${env}`,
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
        error: err instanceof Error ? err.message : "Failed to connect FedEx.",
      },
      { status: 400 },
    );
  }
}
