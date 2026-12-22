import { context } from "xanix";
import {
  Auth,
  OrganizationIntegrationModel,
  OrganizationModel,
  saveOrgIntegration,
} from "xanos";
import { steadfastGetBalance } from "../../client";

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
      secretKey?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const apiKey = String(body?.apiKey ?? "").trim();
    const secretKey = String(body?.secretKey ?? "").trim();
    if (!orgId || !apiKey || !secretKey) {
      return Response.json(
        { ok: false, error: "Organization, Api-Key, and Secret-Key are required." },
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

    // Live credential verification via GET /get_balance (safe, creates no parcel)
    const check = await steadfastGetBalance({ apiKey, secretKey });
    if (!check.ok) {
      return Response.json({ ok: false, error: check.error }, { status: 400 });
    }

    const existing: any = await OrganizationIntegrationModel.findOne({
      where: {
        organization: org.id,
        integration: "steadfast",
        identifier: apiKey,
      },
    });

    await saveOrgIntegration(
      org.id,
      {
        id: existing ? Number(existing.id) : undefined,
        integrationId: "steadfast",
        label: body?.label?.trim() || "Steadfast Courier",
        identifier: apiKey,
        branchId: "all",
        config: {
          apiKey,
          secretKey,
          secret: secretKey,
          lastBalance: String(check.balance),
        },
      },
      user.id,
    );

    return Response.json({
      ok: true,
      balance: check.balance,
    });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Failed to connect Steadfast Courier.",
      },
      { status: 400 },
    );
  }
}
