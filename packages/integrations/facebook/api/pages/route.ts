import { context } from "xanix";
import {
  Auth,
  OrganizationIntegrationModel,
  OrganizationModel,
  extractRelationId,
  resolveBranchNumericId,
  saveOrgIntegration,
  type ConnectedIntegrationConfig,
} from "xanos";
import {
  clearPendingFacebookPages,
  downloadFacebookPageLogoFile,
  getPendingFacebookPages,
  subscribePageWebhook,
} from "../../meta";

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

  const allFacebookRows = await OrganizationIntegrationModel.find({
    where: { integration: "facebook", status: "active" },
  });
  const connectedPageIds = new Set<string>();
  const otherOrgPageIds = new Set<string>();
  for (const row of allFacebookRows) {
    const id = typeof row.identifier === "string" ? row.identifier : "";
    if (!id) continue;
    const ownerOrgId = extractRelationId(row.organization);
    if (ownerOrgId === pending.orgId) {
      connectedPageIds.add(id);
    } else if (ownerOrgId > 0) {
      otherOrgPageIds.add(id);
    }
  }

  return Response.json({
    ok: true,
    pages: pending.pages.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      pictureUrl: p.pictureUrl,
      alreadyConnected: connectedPageIds.has(p.id),
      connectedInOtherOrg: otherOrgPageIds.has(p.id),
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
    const allFacebookRows = await OrganizationIntegrationModel.find({
      where: { integration: "facebook", status: "active" },
    });
    const existingByPageId = new Map<
      string,
      { id: number; logo: string | null }
    >();
    const otherOrgPageIds = new Set<string>();
    for (const row of allFacebookRows) {
      if (!row.identifier) continue;
      const ownerOrgId = extractRelationId(row.organization);
      if (ownerOrgId === org.id) {
        existingByPageId.set(row.identifier, {
          id: row.id,
          logo: typeof row.logo === "string" ? row.logo : null,
        });
      } else if (ownerOrgId > 0) {
        otherOrgPageIds.add(row.identifier);
      }
    }

    // Enforce 1 Facebook Page = 1 Organization
    for (const sel of selections) {
      const pageId = sel.pageId?.trim() ?? "";
      if (pageId && otherOrgPageIds.has(pageId)) {
        const page = pageMap.get(pageId);
        return Response.json(
          {
            ok: false,
            error: `${page?.name ?? "This Facebook Page"} is already connected to another organization. Disconnect it there first before connecting it here.`,
          },
          { status: 409 },
        );
      }
    }

    const savedConnections: ConnectedIntegrationConfig[] = [];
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

      const saved = await saveOrgIntegration(
        org.id,
        {
          id: existingEntry?.id,
          integrationId: "facebook",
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
