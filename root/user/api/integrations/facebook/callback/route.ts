import { context, cookies } from "xanix";
import { Auth } from "@/auth/session";
import {
  exchangeFacebookCodeForPages,
  resolveFacebookCallbackUrl,
  storePendingFacebookPages,
  verifyOAuthState,
} from "@/lib/meta/facebookOAuth";
import { orgBranchHref } from "@/lib/utils";
import { OrganizationModel } from "../../../../../../xansql/main";

const NONCE_COOKIE = "xf_fb_oauth_nonce";

function redirectWithError(
  orgOid: string | undefined,
  branchBid: string | undefined,
  message: string,
) {
  const ctx = context();
  const base =
    orgOid && branchBid
      ? `${orgBranchHref(orgOid, branchBid)}/settings/integrations/facebook`
      : "/";
  const url = new URL(base, ctx.url.origin);
  url.searchParams.set("fb_error", message);
  return ctx.redirect(url.pathname + url.search);
}

export async function GET() {
  const ctx = context();
  const user = Auth.data();
  if (!user) {
    return ctx.redirect("/");
  }

  const rawState = ctx.query.get("state")?.trim() ?? "";
  const parsedState = rawState ? verifyOAuthState(rawState) : null;
  const cookieStore = cookies();
  const cookieNonce = cookieStore.get(NONCE_COOKIE);
  cookieStore.delete(NONCE_COOKIE);

  if (
    !parsedState ||
    parsedState.userId !== user.id ||
    !cookieNonce ||
    cookieNonce !== parsedState.nonce
  ) {
    return redirectWithError(
      parsedState?.orgOid,
      parsedState?.branchBid,
      "Facebook authorization session expired or invalid. Please try again.",
    );
  }

  const oauthError =
    ctx.query.get("error_description") || ctx.query.get("error");
  if (oauthError) {
    return redirectWithError(
      parsedState.orgOid,
      parsedState.branchBid,
      oauthError,
    );
  }

  const code = ctx.query.get("code")?.trim() ?? "";
  if (!code) {
    return redirectWithError(
      parsedState.orgOid,
      parsedState.branchBid,
      "Facebook did not return an authorization code.",
    );
  }

  const org = await OrganizationModel.findOne({
    where: { id: parsedState.orgId, owner: user.id, status: "active" },
  });
  if (!org) {
    return redirectWithError(
      parsedState.orgOid,
      parsedState.branchBid,
      "Only the organization owner can connect Facebook Pages.",
    );
  }

  try {
    const { pages, grantedPermissions } = await exchangeFacebookCodeForPages({
      code,
      redirectUri: resolveFacebookCallbackUrl(ctx.request),
    });

    if (pages.length === 0) {
      const hasPagesScope = grantedPermissions.includes("pages_show_list");
      const permInfo = grantedPermissions.length
        ? `Granted: ${grantedPermissions.join(", ")}`
        : "No permissions granted";
      return redirectWithError(
        parsedState.orgOid,
        parsedState.branchBid,
        hasPagesScope
          ? `No Facebook Pages were returned. Make sure your account has Admin/Full Control on a Page and select it during login. (${permInfo})`
          : `Facebook did not grant Page permissions (pages_show_list). In Facebook Login for Business, create a Configuration with Page permissions and set META_LOGIN_CONFIG_ID. (${permInfo})`,
      );
    }

    const oauthKey = storePendingFacebookPages({
      userId: user.id,
      orgId: org.id,
      orgOid: org.oid,
      branchBid: parsedState.branchBid,
      pages,
    });

    const targetBase = parsedState.branchBid
      ? `${orgBranchHref(org.oid, parsedState.branchBid)}/settings/integrations/facebook`
      : "/";
    const successUrl = new URL(targetBase, ctx.url.origin);
    successUrl.searchParams.set("oauth", oauthKey);
    return ctx.redirect(successUrl.pathname + successUrl.search);
  } catch (err) {
    return redirectWithError(
      parsedState.orgOid,
      parsedState.branchBid,
      err instanceof Error
        ? err.message
        : "Could not complete Facebook authorization.",
    );
  }
}
