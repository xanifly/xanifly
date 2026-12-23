import { context } from "xanix";
import {
  Auth,
  OrganizationIntegrationModel,
  OrganizationModel,
  saveOrgIntegration,
} from "xanos";
import type { AamarpayEnv } from "../../client";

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
      env?: AamarpayEnv;
      storeId?: string;
      signatureKey?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const env: AamarpayEnv =
      body?.env === "sandbox" ? "sandbox" : "production";
    const storeId = String(body?.storeId ?? "").trim();
    const signatureKey = String(body?.signatureKey ?? "").trim();

    if (!orgId || !storeId || !signatureKey) {
      return Response.json(
        {
          ok: false,
          error: "Organization, Store ID, and Signature Key are required.",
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

    const existing: any = await OrganizationIntegrationModel.findOne({
      where: {
        organization: org.id,
        integration: "aamarpay",
        identifier: `aamarpay_${env}`,
      },
    });

    await saveOrgIntegration(
      org.id,
      {
        id: existing ? Number(existing.id) : undefined,
        integrationId: "aamarpay",
        label:
          body?.label?.trim() ||
          `aamarPay (${env === "sandbox" ? "Sandbox" : "Live"})`,
        identifier: `aamarpay_${env}`,
        branchId: "all",
        config: {
          env,
          storeId,
          signatureKey,
          secret: signatureKey,
        },
      },
      user.id,
    );

    return Response.json({ ok: true, env, storeId });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error:
          err instanceof Error ? err.message : "Failed to connect aamarPay.",
      },
      { status: 400 },
    );
  }
}
