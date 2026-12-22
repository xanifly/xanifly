import { context } from "xanix";
import {
  Auth,
  OrganizationIntegrationModel,
  OrganizationModel,
  saveOrgIntegration,
} from "xanos";

export async function POST() {
  const user = Auth.data();
  if (!user) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const ctx = context();
  try {
    const body = await ctx.body<{
      orgId?: number;
      courierName?: string;
      contactPhone?: string;
      trackingUrlTemplate?: string;
      notes?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const courierName = String(body?.courierName ?? "").trim();
    const contactPhone = String(body?.contactPhone ?? "").trim();
    const trackingUrlTemplate = String(body?.trackingUrlTemplate ?? "").trim();
    const notes = String(body?.notes ?? "").trim();

    if (!orgId || !courierName) {
      return Response.json(
        { ok: false, error: "Organization and Courier Name are required." },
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

    const slug = courierName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 40);
    const identifier = `manual_${slug || "fleet"}`;

    const existing: any = await OrganizationIntegrationModel.findOne({
      where: {
        organization: org.id,
        integration: "manual_courier",
        identifier,
      },
    });

    await saveOrgIntegration(
      org.id,
      {
        id: existing ? Number(existing.id) : undefined,
        integrationId: "manual_courier",
        label: courierName,
        identifier,
        branchId: "all",
        config: {
          courierName,
          contactPhone,
          trackingUrlTemplate,
          notes,
        },
      },
      user.id,
    );

    return Response.json({
      ok: true,
      courierName,
      identifier,
    });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Failed to save custom courier.",
      },
      { status: 400 },
    );
  }
}
