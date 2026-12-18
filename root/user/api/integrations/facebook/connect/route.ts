import crypto from "node:crypto";
import { context, cookies } from "xanix";
import { Auth } from "@/auth/session";
import {
  FACEBOOK_OAUTH_SCOPES,
  getMetaAppConfig,
  resolveFacebookCallbackUrl,
  signOAuthState,
} from "@/lib/meta/facebookOAuth";
import { orgBranchHref } from "@/lib/utils";
import { BranchModel, OrganizationModel } from "../../../../../../xansql/main";

const NONCE_COOKIE = "xf_fb_oauth_nonce";

export async function GET() {
  const ctx = context();
  const user = Auth.data();
  if (!user) {
    return ctx.redirect("/");
  }

  const orgOid = ctx.query.get("org")?.trim() ?? "";
  const branchBid = ctx.query.get("branch")?.trim() ?? "";
  if (!orgOid) {
    return Response.json(
      { ok: false, error: "Organization ID is required." },
      { status: 400 },
    );
  }

  const org = await OrganizationModel.findOne({
    where: { oid: orgOid, owner: user.id, status: "active" },
  });
  if (!org) {
    return Response.json(
      {
        ok: false,
        error: "Only the organization owner can connect Facebook Pages.",
      },
      { status: 403 },
    );
  }

  let resolvedBranchBid = branchBid;
  if (!resolvedBranchBid) {
    const firstBranch = await BranchModel.findOne({
      where: { organization: org.id, status: "active" },
      order: { isMain: "desc", id: "asc" },
    });
    resolvedBranchBid = firstBranch?.bid ?? "";
  }

  const returnBase = resolvedBranchBid
    ? `${orgBranchHref(org.oid, resolvedBranchBid)}/settings/integrations/facebook`
    : "/";

  const { appId, appSecret, loginConfigId, isConfigured } = getMetaAppConfig();
  if (!isConfigured) {
    const errUrl = new URL(returnBase, ctx.url.origin);
    errUrl.searchParams.set(
      "fb_error",
      "Meta App credentials (META_APP_ID / META_APP_SECRET) are not configured on the server.",
    );
    return ctx.redirect(errUrl.pathname + errUrl.search);
  }

  void appSecret;
  const nonce = crypto.randomBytes(16).toString("hex");
  const cookieStore = cookies();
  cookieStore.set(NONCE_COOKIE, nonce, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
    secure: ctx.url.protocol === "https:",
  });

  const state = signOAuthState({
    userId: user.id,
    orgId: org.id,
    orgOid: org.oid,
    branchBid: resolvedBranchBid,
    nonce,
  });

  const authUrl = new URL("https://www.facebook.com/v21.0/dialog/oauth");
  authUrl.searchParams.set("client_id", appId);
  authUrl.searchParams.set("redirect_uri", resolveFacebookCallbackUrl(ctx.request));
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("auth_type", "rerequest");
  if (loginConfigId) {
    authUrl.searchParams.set("config_id", loginConfigId);
    authUrl.searchParams.set("override_default_response_type", "true");
  } else {
    authUrl.searchParams.set("scope", FACEBOOK_OAUTH_SCOPES.join(","));
  }

  return ctx.redirect(authUrl.toString());
}
