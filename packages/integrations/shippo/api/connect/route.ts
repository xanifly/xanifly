import { context } from "xanix";
import {
  Auth,
  OrganizationIntegrationModel,
  OrganizationModel,
  saveOrgIntegration,
} from "xanos";
import { shippoListCarriers } from "../../client";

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
      apiToken?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const apiToken = String(body?.apiToken ?? "").trim();

    if (!orgId || !apiToken) {
      return Response.json(
        { ok: false, error: "Organization and Shippo API Token are required." },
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

    const check = await shippoListCarriers(apiToken);
    if (!check.ok) {
      return Response.json({ ok: false, error: check.error }, { status: 400 });
    }
    const mode = apiToken.startsWith("shippo_test_") ? "test" : "live";
    const carriersCount = check.data?.results?.length ?? 0;

    const existing: any = await OrganizationIntegrationModel.findOne({
      where: {
        organization: org.id,
        integration: "shippo",
        identifier: `shippo_${mode}`,
      },
    });

    await saveOrgIntegration(
      org.id,
      {
        id: existing ? Number(existing.id) : undefined,
        integrationId: "shippo",
        label:
          body?.label?.trim() || `Shippo (${mode === "test" ? "Test" : "Live"})`,
        identifier: `shippo_${mode}`,
        branchId: "all",
        config: {
          mode,
          apiToken,
          secret: apiToken,
          carriersCount: String(carriersCount),
        },
      },
      user.id,
    );

    return Response.json({ ok: true, mode, carriersCount });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to connect Shippo.",
      },
      { status: 400 },
    );
  }
}
