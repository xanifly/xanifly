import { context, cookies } from "xanix";
import {
  Auth,
  OrganizationIntegrationModel,
  OrganizationModel,
  extractRelationId,
  orgBranchHref,
  saveOrgIntegration,
} from "xanos";
import {
  exchangeCodeForInstagramAccounts,
  resolveInstagramCallbackUrl,
  verifyInstagramOAuthState,
} from "../../meta";

const NONCE_COOKIE = "xf_ig_oauth_nonce";

function redirectWithParam(
  orgOid: string | undefined,
  branchBid: string | undefined,
  key: string,
  value: string,
) {
  const ctx = context();
  const base =
    orgOid && branchBid
      ? `${orgBranchHref(orgOid, branchBid)}/settings/integrations/instagram`
      : "/";
  const url = new URL(base, ctx.url.origin);
  url.searchParams.set(key, value);
  return ctx.redirect(url.pathname + url.search);
}

export async function GET() {
  const ctx = context();
  const user = Auth.data();
  if (!user) {
    return ctx.redirect("/");
  }

  const rawState = ctx.query.get("state")?.trim() ?? "";
  const parsedState = rawState ? verifyInstagramOAuthState(rawState) : null;
  const cookieStore = cookies();
  const cookieNonce = cookieStore.get(NONCE_COOKIE);
  cookieStore.delete(NONCE_COOKIE);

  if (
    !parsedState ||
    parsedState.userId !== user.id ||
    !cookieNonce ||
    cookieNonce !== parsedState.nonce
  ) {
    return redirectWithParam(
      parsedState?.orgOid,
      parsedState?.branchBid,
      "ig_error",
      "Instagram authorization session expired. Please try again.",
    );
  }

  const oauthError =
    ctx.query.get("error_description") || ctx.query.get("error");
  if (oauthError) {
    return redirectWithParam(
      parsedState.orgOid,
      parsedState.branchBid,
      "ig_error",
      oauthError,
    );
  }

  const code = ctx.query.get("code")?.trim() ?? "";
  if (!code) {
    return redirectWithParam(
      parsedState.orgOid,
      parsedState.branchBid,
      "ig_error",
      "Instagram did not return an authorization code.",
    );
  }

  const org = await OrganizationModel.findOne({
    where: { id: parsedState.orgId, owner: user.id, status: "active" },
  });
  if (!org) {
    return redirectWithParam(
      parsedState.orgOid,
      parsedState.branchBid,
      "ig_error",
      "Only the organization owner can connect Instagram accounts.",
    );
  }

  try {
    const accounts = await exchangeCodeForInstagramAccounts({
      code,
      redirectUri: resolveInstagramCallbackUrl(ctx.request),
    });

    if (accounts.length === 0) {
      return redirectWithParam(
        org.oid,
        parsedState.branchBid,
        "ig_error",
        "No linked Instagram Professional (Business/Creator) accounts were found on your Facebook Pages.",
      );
    }

    const existingRows = await OrganizationIntegrationModel.find({
      where: { integration: "instagram", status: "active" },
    });
    const ownByIgId = new Map<string, number>();
    const otherOrgIds = new Set<string>();
    for (const row of existingRows) {
      const id = typeof row.identifier === "string" ? row.identifier : "";
      if (!id) continue;
      const ownerOrgId = extractRelationId(row.organization);
      if (ownerOrgId === org.id) ownByIgId.set(id, row.id);
      else if (ownerOrgId > 0) otherOrgIds.add(id);
    }

    let savedCount = 0;
    for (const acc of accounts) {
      if (otherOrgIds.has(acc.id)) continue;
      await saveOrgIntegration(
        org.id,
        {
          id: ownByIgId.get(acc.id),
          integrationId: "instagram",
          label: acc.name || `@${acc.username}`,
          logo: acc.profilePictureUrl,
          identifier: acc.id,
          branchId: "all",
          config: {
            igAccountId: acc.id,
            username: acc.username,
            name: acc.name,
            pageId: acc.pageId,
            pageName: acc.pageName,
            ...(acc.profilePictureUrl ? { pictureUrl: acc.profilePictureUrl } : {}),
            accessToken: acc.accessToken,
            secret: acc.accessToken,
          },
        },
        user.id,
      );
      savedCount++;
    }

    if (savedCount === 0) {
      return redirectWithParam(
        org.oid,
        parsedState.branchBid,
        "ig_error",
        "The discovered Instagram account is already connected to another organization.",
      );
    }

    return redirectWithParam(
      org.oid,
      parsedState.branchBid,
      "ig_connected",
      String(savedCount),
    );
  } catch (err) {
    return redirectWithParam(
      org.oid,
      parsedState.branchBid,
      "ig_error",
      err instanceof Error
        ? err.message
        : "Could not complete Instagram authorization.",
    );
  }
}
