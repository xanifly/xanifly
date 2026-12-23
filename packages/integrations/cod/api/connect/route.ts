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
      label?: string;
      extraFee?: number | string;
      maxOrderAmount?: number | string;
      instructions?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    if (!orgId) {
      return Response.json(
        { ok: false, error: "Organization is required." },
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

    const extraFee = Math.max(0, Number(body?.extraFee ?? 0) || 0);
    const maxOrderAmount =
      body?.maxOrderAmount !== undefined && String(body.maxOrderAmount).trim() !== ""
        ? Math.max(0, Number(body.maxOrderAmount) || 0)
        : 0;
    const instructions = String(body?.instructions ?? "").trim();

    const existing: any = await OrganizationIntegrationModel.findOne({
      where: {
        organization: org.id,
        integration: "cod",
        identifier: "cod_default",
      },
    });

    await saveOrgIntegration(
      org.id,
      {
        id: existing ? Number(existing.id) : undefined,
        integrationId: "cod",
        label: body?.label?.trim() || "Cash on Delivery (COD)",
        identifier: "cod_default",
        branchId: "all",
        config: {
          extraFee: String(extraFee),
          maxOrderAmount: maxOrderAmount > 0 ? String(maxOrderAmount) : "",
          instructions,
        },
      },
      user.id,
    );

    return Response.json({ ok: true, extraFee, maxOrderAmount });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Failed to configure Cash on Delivery.",
      },
      { status: 400 },
    );
  }
}
