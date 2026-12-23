import { context } from "xanix";
import {
  Auth,
  OrganizationIntegrationModel,
  OrganizationModel,
  saveOrgIntegration,
} from "xanos";
import { aramexTrackShipments, type AramexEnv } from "../../client";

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
      env?: AramexEnv;
      userName?: string;
      password?: string;
      accountNumber?: string;
      accountPin?: string;
      accountEntity?: string;
      accountCountryCode?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const env: AramexEnv = body?.env === "sandbox" ? "sandbox" : "production";
    const userName = String(body?.userName ?? "").trim();
    const password = String(body?.password ?? "").trim();
    const accountNumber = String(body?.accountNumber ?? "").trim();
    const accountPin = String(body?.accountPin ?? "").trim();
    const accountEntity = String(body?.accountEntity ?? "").trim();
    const accountCountryCode = String(body?.accountCountryCode ?? "")
      .trim()
      .toUpperCase();

    if (
      !orgId ||
      !userName ||
      !password ||
      !accountNumber ||
      !accountPin ||
      !accountEntity ||
      !accountCountryCode
    ) {
      return Response.json(
        {
          ok: false,
          error: "All Aramex account credential fields are required.",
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

    const check = await aramexTrackShipments(
      env,
      {
        userName,
        password,
        accountNumber,
        accountPin,
        accountEntity,
        accountCountryCode,
      },
      ["0000000000"],
    );
    if (!check.ok) {
      const lower = (check.error ?? "").toLowerCase();
      if (
        check.status === 401 ||
        check.status === 403 ||
        check.status === 500 ||
        /invalid.*(user|pass|account|pin|entity|country|credential|login)|auth/.test(
          lower,
        )
      ) {
        return Response.json(
          { ok: false, error: check.error },
          { status: 400 },
        );
      }
    }

    const existing: any = await OrganizationIntegrationModel.findOne({
      where: {
        organization: org.id,
        integration: "aramex",
        identifier: `aramex_${env}`,
      },
    });

    await saveOrgIntegration(
      org.id,
      {
        id: existing ? Number(existing.id) : undefined,
        integrationId: "aramex",
        label:
          body?.label?.trim() ||
          `Aramex (${env === "sandbox" ? "Sandbox" : "Live"})`,
        identifier: `aramex_${env}`,
        branchId: "all",
        config: {
          env,
          userName,
          password,
          secret: password,
          accountNumber,
          accountPin,
          accountEntity,
          accountCountryCode,
        },
      },
      user.id,
    );

    return Response.json({ ok: true, env });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to connect Aramex.",
      },
      { status: 400 },
    );
  }
}
