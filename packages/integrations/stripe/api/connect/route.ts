import { context } from "xanix";
import {
  Auth,
  OrganizationIntegrationModel,
  OrganizationModel,
  saveOrgIntegration,
} from "xanos";
import { stripeGetBalance } from "../../client";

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
      secretKey?: string;
      publishableKey?: string;
      webhookSecret?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const secretKey = String(body?.secretKey ?? "").trim();
    const publishableKey = String(body?.publishableKey ?? "").trim();
    const webhookSecret = String(body?.webhookSecret ?? "").trim();

    if (!orgId || !secretKey) {
      return Response.json(
        { ok: false, error: "Organization and Stripe Secret Key are required." },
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

    const check = await stripeGetBalance(secretKey);
    if (!check.ok) {
      return Response.json({ ok: false, error: check.error }, { status: 400 });
    }
    const mode = check.data?.livemode ? "live" : "test";

    const existing: any = await OrganizationIntegrationModel.findOne({
      where: {
        organization: org.id,
        integration: "stripe",
        identifier: `stripe_${mode}`,
      },
    });

    await saveOrgIntegration(
      org.id,
      {
        id: existing ? Number(existing.id) : undefined,
        integrationId: "stripe",
        label:
          body?.label?.trim() ||
          `Stripe (${mode === "live" ? "Live" : "Test"})`,
        identifier: `stripe_${mode}`,
        branchId: "all",
        config: {
          mode,
          secretKey,
          secret: secretKey,
          publishableKey,
          webhookSecret,
        },
      },
      user.id,
    );

    return Response.json({ ok: true, mode });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to connect Stripe.",
      },
      { status: 400 },
    );
  }
}
