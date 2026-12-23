import { context } from "xanix";
import {
  Auth,
  OrganizationIntegrationModel,
  OrganizationModel,
  saveOrgIntegration,
} from "xanos";
import {
  sslcommerzValidateOrder,
  type SslcommerzEnv,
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
      env?: SslcommerzEnv;
      storeId?: string;
      storePassword?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const env: SslcommerzEnv =
      body?.env === "sandbox" ? "sandbox" : "production";
    const storeId = String(body?.storeId ?? "").trim();
    const storePassword = String(body?.storePassword ?? "").trim();

    if (!orgId || !storeId || !storePassword) {
      return Response.json(
        {
          ok: false,
          error: "Organization, Store ID, and Store Password are required.",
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

    const check = await sslcommerzValidateOrder(
      env,
      { storeId, storePassword },
      "xanifly_ping",
    );
    if (!check.ok) {
      return Response.json({ ok: false, error: check.error }, { status: 400 });
    }
    const apiConnect = String(check.data?.APIConnect ?? "").toUpperCase();
    const statusText = String(check.data?.status ?? "").toUpperCase();
    const rawMsg = JSON.stringify(check.data ?? {}).toLowerCase();
    if (
      apiConnect === "FAILED" ||
      apiConnect === "INVALID_REQUEST" ||
      statusText === "INVALID_STORE" ||
      statusText === "FAILED" ||
      /invalid[_\s-]*store|wrong[_\s-]*password|invalid[_\s-]*credential|store\s*not\s*found|unauthorized/.test(
        rawMsg,
      )
    ) {
      return Response.json(
        {
          ok: false,
          error:
            "SSLCommerz rejected these credentials (APIConnect: FAILED). Please check your Store ID, Store Password, and environment.",
        },
        { status: 400 },
      );
    }

    const existing: any = await OrganizationIntegrationModel.findOne({
      where: {
        organization: org.id,
        integration: "sslcommerz",
        identifier: `sslcommerz_${env}`,
      },
    });

    await saveOrgIntegration(
      org.id,
      {
        id: existing ? Number(existing.id) : undefined,
        integrationId: "sslcommerz",
        label:
          body?.label?.trim() ||
          `SSLCommerz (${env === "sandbox" ? "Sandbox" : "Live"})`,
        identifier: `sslcommerz_${env}`,
        branchId: "all",
        config: {
          env,
          storeId,
          storePassword,
          secret: storePassword,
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
          err instanceof Error ? err.message : "Failed to connect SSLCommerz.",
      },
      { status: 400 },
    );
  }
}
