import { context } from "xanix";
import {
  Auth,
  OrganizationIntegrationModel,
  OrganizationModel,
  saveOrgIntegration,
} from "xanos";
import {
  pathaoGetStores,
  pathaoIssueToken,
  type PathaoEnv,
} from "../../client";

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
      env?: PathaoEnv;
      clientId?: string;
      clientSecret?: string;
      username?: string;
      password?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const env: PathaoEnv = body?.env === "sandbox" ? "sandbox" : "production";
    const clientId = String(body?.clientId ?? "").trim();
    const clientSecret = String(body?.clientSecret ?? "").trim();
    const username = String(body?.username ?? "").trim();
    const password = String(body?.password ?? "");

    if (!orgId || !clientId || !clientSecret || !username || !password) {
      return Response.json(
        {
          ok: false,
          error:
            "Organization, Client ID, Client Secret, Username, and Password are required.",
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

    // 1. Live token check
    const issued = await pathaoIssueToken({
      env,
      clientId,
      clientSecret,
      username,
      password,
    });
    if (!issued.ok) {
      return Response.json({ ok: false, error: issued.error }, { status: 400 });
    }

    // 2. Fetch merchant stores to verify full access
    const storesRes = await pathaoGetStores(env, issued.accessToken);
    const stores = storesRes.ok ? storesRes.stores : [];
    const defaultStore =
      stores.find((s) => s.is_default_store) ?? stores[0] ?? null;

    const existing: any = await OrganizationIntegrationModel.findOne({
      where: {
        organization: org.id,
        integration: "pathao",
        identifier: clientId,
      },
    });

    await saveOrgIntegration(
      org.id,
      {
        id: existing ? Number(existing.id) : undefined,
        integrationId: "pathao",
        label:
          body?.label?.trim() ||
          `Pathao (${env === "sandbox" ? "Sandbox" : "Live"})`,
        identifier: clientId,
        branchId: "all",
        config: {
          env,
          clientId,
          clientSecret,
          username,
          password,
          accessToken: issued.accessToken,
          secret: clientSecret,
          ...(defaultStore ? { defaultStoreId: String(defaultStore.store_id) } : {}),
          storesCount: String(stores.length),
        },
      },
      user.id,
    );

    return Response.json({
      ok: true,
      env,
      storesCount: stores.length,
      defaultStore: defaultStore
        ? { id: defaultStore.store_id, name: defaultStore.store_name }
        : null,
    });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Failed to connect Pathao Courier.",
      },
      { status: 400 },
    );
  }
}
