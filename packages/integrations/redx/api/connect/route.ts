import { context } from "xanix";
import {
  Auth,
  OrganizationIntegrationModel,
  OrganizationModel,
  saveOrgIntegration,
} from "xanos";
import {
  redxGetPickupStores,
  type RedxEnv,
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
      env?: RedxEnv;
      token?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const env: RedxEnv = body?.env === "sandbox" ? "sandbox" : "production";
    const token = String(body?.token ?? "").trim();
    if (!orgId || !token) {
      return Response.json(
        { ok: false, error: "Organization and API Access Token are required." },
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

    const storesRes = await redxGetPickupStores(env, token);
    if (!storesRes.ok) {
      return Response.json(
        { ok: false, error: storesRes.error },
        { status: 400 },
      );
    }
    const stores = storesRes.data?.pickup_stores ?? [];

    const existing: any = await OrganizationIntegrationModel.findOne({
      where: {
        organization: org.id,
        integration: "redx",
        identifier: `redx_${env}`,
      },
    });

    await saveOrgIntegration(
      org.id,
      {
        id: existing ? Number(existing.id) : undefined,
        integrationId: "redx",
        label:
          body?.label?.trim() ||
          `RedX (${env === "sandbox" ? "Sandbox" : "Live"})`,
        identifier: `redx_${env}`,
        branchId: "all",
        config: {
          env,
          accessToken: token,
          secret: token,
          storesCount: String(stores.length),
          ...(stores[0]?.id ? { defaultStoreId: String(stores[0].id) } : {}),
        },
      },
      user.id,
    );

    return Response.json({
      ok: true,
      env,
      storesCount: stores.length,
    });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Failed to connect RedX Logistics.",
      },
      { status: 400 },
    );
  }
}
