import { context } from "xanix";
import {
  Auth,
  OrganizationIntegrationModel,
  OrganizationModel,
  saveOrgIntegration,
} from "xanos";
import { easypostListAddresses } from "../../client";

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
      apiKey?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const apiKey = String(body?.apiKey ?? "").trim();

    if (!orgId || !apiKey) {
      return Response.json(
        { ok: false, error: "Organization and EasyPost API Key are required." },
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

    const check = await easypostListAddresses(apiKey);
    if (!check.ok) {
      return Response.json({ ok: false, error: check.error }, { status: 400 });
    }
    const mode = apiKey.startsWith("EZTK") ? "test" : "live";

    const existing: any = await OrganizationIntegrationModel.findOne({
      where: {
        organization: org.id,
        integration: "easypost",
        identifier: `easypost_${mode}`,
      },
    });

    await saveOrgIntegration(
      org.id,
      {
        id: existing ? Number(existing.id) : undefined,
        integrationId: "easypost",
        label:
          body?.label?.trim() ||
          `EasyPost (${mode === "test" ? "Test" : "Production"})`,
        identifier: `easypost_${mode}`,
        branchId: "all",
        config: {
          mode,
          apiKey,
          secret: apiKey,
        },
      },
      user.id,
    );

    return Response.json({ ok: true, mode });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error:
          err instanceof Error ? err.message : "Failed to connect EasyPost.",
      },
      { status: 400 },
    );
  }
}
