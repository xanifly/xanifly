import { context } from "xanix";
import {
  Auth,
  OrganizationIntegrationModel,
  OrganizationModel,
  saveOrgIntegration,
} from "xanos";
import { dhlTrackShipment, type DhlEnv } from "../../client";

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
      env?: DhlEnv;
      apiKey?: string;
      apiSecret?: string;
      accountNumber?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const env: DhlEnv = body?.env === "sandbox" ? "sandbox" : "production";
    const apiKey = String(body?.apiKey ?? "").trim();
    const apiSecret = String(body?.apiSecret ?? "").trim();
    const accountNumber = String(body?.accountNumber ?? "").trim();

    if (!orgId || !apiKey || !apiSecret) {
      return Response.json(
        {
          ok: false,
          error: "Organization, API Key, and API Secret are required.",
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

    const check = await dhlTrackShipment(
      env,
      { apiKey, apiSecret, accountNumber: accountNumber || undefined },
      "0000000000",
    );
    if (!check.ok && (check.status === 401 || check.status === 403 || check.status === 500)) {
      return Response.json(
        {
          ok: false,
          error:
            check.status === 401 || check.status === 403
              ? "DHL Express rejected these API credentials. Please check your API Key, API Secret, and environment."
              : check.error,
        },
        { status: 400 },
      );
    }

    const existing: any = await OrganizationIntegrationModel.findOne({
      where: {
        organization: org.id,
        integration: "dhl",
        identifier: `dhl_${env}`,
      },
    });

    await saveOrgIntegration(
      org.id,
      {
        id: existing ? Number(existing.id) : undefined,
        integrationId: "dhl",
        label:
          body?.label?.trim() ||
          `DHL Express (${env === "sandbox" ? "Test" : "Live"})`,
        identifier: `dhl_${env}`,
        branchId: "all",
        config: {
          env,
          apiKey,
          apiSecret,
          secret: apiSecret,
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
        error:
          err instanceof Error ? err.message : "Failed to connect DHL Express.",
      },
      { status: 400 },
    );
  }
}
