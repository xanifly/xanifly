import { context } from "xanix";
import {
  Auth,
  OrganizationIntegrationModel,
  OrganizationModel,
  saveOrgIntegration,
} from "xanos";
import type { NagadEnv } from "../../client";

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
      env?: NagadEnv;
      merchantId?: string;
      merchantNumber?: string;
      publicKey?: string;
      privateKey?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const env: NagadEnv = body?.env === "sandbox" ? "sandbox" : "production";
    const merchantId = String(body?.merchantId ?? "").trim();
    const merchantNumber = String(body?.merchantNumber ?? "").trim();
    const publicKey = String(body?.publicKey ?? "").trim();
    const privateKey = String(body?.privateKey ?? "").trim();

    if (!orgId || !merchantId || !publicKey || !privateKey) {
      return Response.json(
        {
          ok: false,
          error:
            "Organization, Merchant ID, PG Public Key, and Merchant Private Key are required.",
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
        integration: "nagad",
        identifier: `nagad_${env}`,
      },
    });

    await saveOrgIntegration(
      org.id,
      {
        id: existing ? Number(existing.id) : undefined,
        integrationId: "nagad",
        label:
          body?.label?.trim() ||
          `Nagad (${env === "sandbox" ? "Sandbox" : "Live"})`,
        identifier: `nagad_${env}`,
        branchId: "all",
        config: {
          env,
          merchantId,
          merchantNumber,
          publicKey,
          privateKey,
          secret: privateKey,
        },
      },
      user.id,
    );

    return Response.json({ ok: true, env, merchantId });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Failed to connect Nagad Merchant.",
      },
      { status: 400 },
    );
  }
}
