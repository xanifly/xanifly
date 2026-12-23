import { context } from "xanix";
import {
  Auth,
  OrganizationIntegrationModel,
  OrganizationModel,
  saveOrgIntegration,
} from "xanos";
import { paddleListProducts, type PaddleEnv } from "../../client";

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
      env?: PaddleEnv;
      apiKey?: string;
      clientToken?: string;
      webhookSecret?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const env: PaddleEnv = body?.env === "sandbox" ? "sandbox" : "production";
    const apiKey = String(body?.apiKey ?? "").trim();
    const clientToken = String(body?.clientToken ?? "").trim();
    const webhookSecret = String(body?.webhookSecret ?? "").trim();

    if (!orgId || !apiKey) {
      return Response.json(
        { ok: false, error: "Organization and Paddle API Key are required." },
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

    const check = await paddleListProducts(env, apiKey);
    if (!check.ok) {
      return Response.json({ ok: false, error: check.error }, { status: 400 });
    }

    const existing: any = await OrganizationIntegrationModel.findOne({
      where: {
        organization: org.id,
        integration: "paddle",
        identifier: `paddle_${env}`,
      },
    });

    await saveOrgIntegration(
      org.id,
      {
        id: existing ? Number(existing.id) : undefined,
        integrationId: "paddle",
        label:
          body?.label?.trim() ||
          `Paddle (${env === "sandbox" ? "Sandbox" : "Live"})`,
        identifier: `paddle_${env}`,
        branchId: "all",
        config: {
          env,
          apiKey,
          secret: apiKey,
          clientToken,
          webhookSecret,
        },
      },
      user.id,
    );

    return Response.json({
      ok: true,
      env,
      productsCount: check.data?.data?.length ?? 0,
    });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to connect Paddle.",
      },
      { status: 400 },
    );
  }
}
