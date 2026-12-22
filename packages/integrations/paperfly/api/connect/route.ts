import { context } from "xanix";
import {
  Auth,
  OrganizationIntegrationModel,
  OrganizationModel,
  saveOrgIntegration,
} from "xanos";
import type { PaperflyEnv } from "../../client";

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
      env?: PaperflyEnv;
      username?: string;
      password?: string;
      paperflyKey?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const env: PaperflyEnv =
      body?.env === "sandbox" ? "sandbox" : "production";
    const username = String(body?.username ?? "").trim();
    const password = String(body?.password ?? "").trim();
    const paperflyKey = String(body?.paperflyKey ?? "").trim();

    if (!orgId || !username || !password || !paperflyKey) {
      return Response.json(
        {
          ok: false,
          error:
            "Organization, Username, Password, and PaperflyKey are required.",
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
        integration: "paperfly",
        identifier: `paperfly_${env}`,
      },
    });

    await saveOrgIntegration(
      org.id,
      {
        id: existing ? Number(existing.id) : undefined,
        integrationId: "paperfly",
        label:
          body?.label?.trim() ||
          `Paperfly (${env === "sandbox" ? "Sandbox" : "Live"})`,
        identifier: `paperfly_${env}`,
        branchId: "all",
        config: {
          env,
          username,
          password,
          secret: password,
          paperflyKey,
        },
      },
      user.id,
    );

    return Response.json({
      ok: true,
      env,
      username,
    });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error:
          err instanceof Error ? err.message : "Failed to connect Paperfly.",
      },
      { status: 400 },
    );
  }
}
