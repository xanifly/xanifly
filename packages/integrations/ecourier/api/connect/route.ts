import { context } from "xanix";
import {
  Auth,
  OrganizationIntegrationModel,
  OrganizationModel,
  saveOrgIntegration,
} from "xanos";
import {
  ecourierGetCityList,
  type EcourierEnv,
} from "../../client";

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
      env?: EcourierEnv;
      apiKey?: string;
      apiSecret?: string;
      userId?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const env: EcourierEnv =
      body?.env === "staging" ? "staging" : "production";
    const apiKey = String(body?.apiKey ?? "").trim();
    const apiSecret = String(body?.apiSecret ?? "").trim();
    const userId = String(body?.userId ?? "").trim();

    if (!orgId || !apiKey || !apiSecret || !userId) {
      return Response.json(
        {
          ok: false,
          error:
            "Organization, API Key, API Secret, and User ID are required.",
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

    const verifyRes = await ecourierGetCityList(env, {
      apiKey,
      apiSecret,
      userId,
    });
    if (!verifyRes.ok) {
      return Response.json(
        { ok: false, error: verifyRes.error },
        { status: 400 },
      );
    }

    const existing: any = await OrganizationIntegrationModel.findOne({
      where: {
        organization: org.id,
        integration: "ecourier",
        identifier: `ecourier_${env}`,
      },
    });

    await saveOrgIntegration(
      org.id,
      {
        id: existing ? Number(existing.id) : undefined,
        integrationId: "ecourier",
        label:
          body?.label?.trim() ||
          `eCourier (${env === "staging" ? "Staging" : "Live"})`,
        identifier: `ecourier_${env}`,
        branchId: "all",
        config: {
          env,
          apiKey,
          apiSecret,
          secret: apiSecret,
          userId,
        },
      },
      user.id,
    );

    return Response.json({
      ok: true,
      env,
      citiesCount: Array.isArray(verifyRes.data) ? verifyRes.data.length : 0,
    });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error:
          err instanceof Error ? err.message : "Failed to connect eCourier.",
      },
      { status: 400 },
    );
  }
}
