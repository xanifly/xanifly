import { context } from "xanix";
import {
  Auth,
  OrganizationIntegrationModel,
  OrganizationModel,
  saveOrgIntegration,
} from "xanos";
import { bkashGrantToken, type BkashEnv } from "../../client";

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
      env?: BkashEnv;
      username?: string;
      password?: string;
      appKey?: string;
      appSecret?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const env: BkashEnv = body?.env === "sandbox" ? "sandbox" : "production";
    const username = String(body?.username ?? "").trim();
    const password = String(body?.password ?? "").trim();
    const appKey = String(body?.appKey ?? "").trim();
    const appSecret = String(body?.appSecret ?? "").trim();

    if (!orgId || !username || !password || !appKey || !appSecret) {
      return Response.json(
        {
          ok: false,
          error:
            "Organization, Username, Password, App Key, and App Secret are required.",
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

    const tok = await bkashGrantToken(env, {
      username,
      password,
      appKey,
      appSecret,
    });
    if (!tok.ok) {
      return Response.json({ ok: false, error: tok.error }, { status: 400 });
    }

    const existing: any = await OrganizationIntegrationModel.findOne({
      where: {
        organization: org.id,
        integration: "bkash",
        identifier: `bkash_${env}`,
      },
    });

    await saveOrgIntegration(
      org.id,
      {
        id: existing ? Number(existing.id) : undefined,
        integrationId: "bkash",
        label:
          body?.label?.trim() ||
          `bKash (${env === "sandbox" ? "Sandbox" : "Live"})`,
        identifier: `bkash_${env}`,
        branchId: "all",
        config: {
          env,
          username,
          password,
          appKey,
          appSecret,
          secret: appSecret,
        },
      },
      user.id,
    );

    return Response.json({ ok: true, env });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Failed to connect bKash Merchant.",
      },
      { status: 400 },
    );
  }
}
