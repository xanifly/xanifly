import { context } from "xanix";
import { Auth } from "@/auth/session";
import {
  clearPendingFacebookPages,
  downloadFacebookPageLogoFile,
  getPendingFacebookPages,
  subscribePageWebhook,
} from "@/lib/meta/facebookOAuth";
import {
  resolveBranchNumericId,
  saveChannelIntegration,
  type ConnectedChannelConfig,
} from "@/lib/integrationRegistry";
import {
  OrganizationIntegrationModel,
  OrganizationModel,
} from "../../../../../../xansql/main";

export async function GET() {
  const user = Auth.data();
  if (!user) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const ctx = context();
  const oauthKey = ctx.query.get("oauth")?.trim() ?? "";
  const orgOid = ctx.query.get("org")?.trim() ?? "";
  if (!oauthKey || !orgOid) {
    return Response.json(
      { ok: false, error: "Missing OAuth session key." },
      { status: 400 },
    );
  }

  const pending = getPendingFacebookPages(oauthKey, user.id, orgOid);
  if (!pending) {
    return Response.json(
      {
        ok: false,
        error: "Facebook Page selection session expired. Please reconnect.",
      },
      { status: 410 },
    );
  }

  const existing = await OrganizationIntegrationModel.find({
    where: { organization: pending.orgId, integration: "facebook" },
  });
  const connectedPageIds = new Set(
    existing
      .map((row) => row.identifier)
      .filter((val): val is string => typeof val === "string" && val.length > 0),
  );

  return Response.json({
    ok: true,
    pages: pending.pages.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      pictureUrl: p.pictureUrl,
      alreadyConnected: connectedPageIds.has(p.id),
    })),
  });
}

type PageSelectionInput = {
  pageId?: string;
  branchId?: string;
  label?: string;
};

export async function POST() {
  const user = Auth.data();
  if (!user) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const ctx = context();
  try {
    const body = await ctx.body<{
      oauth?: string;
      orgOid?: string;
      selections?: PageSelectionInput[];
    }>();

    const oauthKey = body?.oauth?.trim() ?? "";
    const orgOid = body?.orgOid?.trim() ?? "";
    const selections = Array.isArray(body?.selections) ? body.selections : [];

    if (!oauthKey || !orgOid || selections.length === 0) {
      return Response.json(
        { ok: false, error: "Please select at least one Facebook Page." },
        { status: 400 },
      );
    }

    const pending = getPendingFacebookPages(oauthKey, user.id, orgOid);
    if (!pending) {
      return Response.json(
        {
          ok: false,
          error: "Facebook Page selection session expired. Please reconnect.",
        },
        { status: 410 },
      );
    }

    const org = await OrganizationModel.findOne({
      where: { id: pending.orgId, owner: user.id, status: "active" },
    });
    if (!org) {
      return Response.json(
        { ok: false, error: "Organization owner permission required." },
        { status: 403 },
      );
    }

    const pageMap = new Map(pending.pages.map((p) => [p.id, p]));
    const existingRows = await OrganizationIntegrationModel.find({
      where: { organization: org.id, integration: "facebook" },
    });
    const existingByPageId = new Map<
      string,
      { id: number; logo: string | null }
    >();
    for (const row of existingRows) {
      if (row.identifier) {
        existingByPageId.set(row.identifier, {
          id: row.id,
          logo: typeof row.logo === "string" ? row.logo : null,
        });
      }
    }

    const savedConnections: ConnectedChannelConfig[] = [];
    const warnings: string[] = [];

    for (const sel of selections) {
      const pageId = sel.pageId?.trim() ?? "";
      const page = pageMap.get(pageId);
      if (!page) continue;

      const subResult = await subscribePageWebhook(page.id, page.accessToken);
      if (subResult.warning) {
        warnings.push(`${page.name}: ${subResult.warning}`);
      }

      const existingEntry = existingByPageId.get(page.id);
      const logoFile =
        !existingEntry?.logo && page.pictureUrl
          ? await downloadFacebookPageLogoFile(page.pictureUrl, page.id)
          : undefined;

      const branchIdValue =
        resolveBranchNumericId(sel.branchId) !== null
          ? String(resolveBranchNumericId(sel.branchId))
          : "all";

      const saved = await saveChannelIntegration(
        org.id,
        {
          id: existingEntry?.id,
          channelId: "facebook",
          label: sel.label?.trim() || page.name,
          logo: existingEntry?.logo,
          logoFile,
          identifier: page.id,
          branchId: branchIdValue,
          config: {
            pageId: page.id,
            pageName: page.name,
            category: page.category,
            ...(page.pictureUrl ? { pictureUrl: page.pictureUrl } : {}),
            accessToken: page.accessToken,
            secret: page.accessToken,
            subscribed: subResult.subscribed ? "true" : "false",
          },
        },
        user.id,
      );

      savedConnections.push({
        ...saved,
        config: {
          pageId: page.id,
          pageName: page.name,
          category: page.category,
          ...(page.pictureUrl ? { pictureUrl: page.pictureUrl } : {}),
          subscribed: subResult.subscribed ? "true" : "false",
        },
      });
    }

    clearPendingFacebookPages(oauthKey);

    return Response.json({
      ok: true,
      connections: savedConnections,
      warnings,
    });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Failed to connect Facebook Pages.",
      },
      { status: 400 },
    );
  }
}
