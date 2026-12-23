import { context } from "xanix";
import {
  Auth,
  OrganizationIntegrationModel,
  OrganizationModel,
  saveOrgIntegration,
} from "xanos";
import { squareListLocations, type SquareEnv } from "../../client";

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
      env?: SquareEnv;
      accessToken?: string;
      locationId?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const env: SquareEnv = body?.env === "sandbox" ? "sandbox" : "production";
    const accessToken = String(body?.accessToken ?? "").trim();
    const locationId = String(body?.locationId ?? "").trim();

    if (!orgId || !accessToken) {
      return Response.json(
        {
          ok: false,
          error: "Organization and Square Access Token are required.",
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

    const locsRes = await squareListLocations(env, accessToken);
    if (!locsRes.ok) {
      return Response.json(
        { ok: false, error: locsRes.error },
        { status: 400 },
      );
    }
    const locations = locsRes.data?.locations ?? [];
    const resolvedLocation = locationId || locations[0]?.id || "";

    const existing: any = await OrganizationIntegrationModel.findOne({
      where: {
        organization: org.id,
        integration: "square",
        identifier: `square_${env}`,
      },
    });

    await saveOrgIntegration(
      org.id,
      {
        id: existing ? Number(existing.id) : undefined,
        integrationId: "square",
        label:
          body?.label?.trim() ||
          `Square (${env === "sandbox" ? "Sandbox" : "Live"})`,
        identifier: `square_${env}`,
        branchId: "all",
        config: {
          env,
          accessToken,
          secret: accessToken,
          locationId: resolvedLocation,
          locationsCount: String(locations.length),
        },
      },
      user.id,
    );

    return Response.json({
      ok: true,
      env,
      locationsCount: locations.length,
    });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to connect Square.",
      },
      { status: 400 },
    );
  }
}
