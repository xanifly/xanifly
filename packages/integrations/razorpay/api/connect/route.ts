import { context } from "xanix";
import {
  Auth,
  OrganizationIntegrationModel,
  OrganizationModel,
  saveOrgIntegration,
} from "xanos";
import { razorpayListOrders } from "../../client";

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
      keyId?: string;
      keySecret?: string;
      webhookSecret?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const keyId = String(body?.keyId ?? "").trim();
    const keySecret = String(body?.keySecret ?? "").trim();
    const webhookSecret = String(body?.webhookSecret ?? "").trim();

    if (!orgId || !keyId || !keySecret) {
      return Response.json(
        {
          ok: false,
          error: "Organization, Key ID, and Key Secret are required.",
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

    const check = await razorpayListOrders({ keyId, keySecret });
    if (!check.ok) {
      return Response.json({ ok: false, error: check.error }, { status: 400 });
    }
    const mode = keyId.startsWith("rzp_test_") ? "test" : "live";

    const existing: any = await OrganizationIntegrationModel.findOne({
      where: {
        organization: org.id,
        integration: "razorpay",
        identifier: `razorpay_${mode}`,
      },
    });

    await saveOrgIntegration(
      org.id,
      {
        id: existing ? Number(existing.id) : undefined,
        integrationId: "razorpay",
        label:
          body?.label?.trim() ||
          `Razorpay (${mode === "test" ? "Test" : "Live"})`,
        identifier: `razorpay_${mode}`,
        branchId: "all",
        config: {
          mode,
          keyId,
          keySecret,
          secret: keySecret,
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
        error:
          err instanceof Error ? err.message : "Failed to connect Razorpay.",
      },
      { status: 400 },
    );
  }
}
