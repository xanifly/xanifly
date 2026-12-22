import crypto from "node:crypto";
import { context } from "xanix";
import {
  Auth,
  OrganizationIntegrationModel,
  OrganizationModel,
  saveOrgIntegration,
} from "xanos";
import { getTelegramBotInfo, setTelegramWebhook } from "../../bot";

function resolveOrigin(request: Request): string {
  const url = new URL(request.url);
  const fwdHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const fwdProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();
  if (fwdHost) {
    return `${fwdProto || (fwdHost.startsWith("localhost") ? "http" : "https")}://${fwdHost}`;
  }
  return url.origin;
}

export async function POST() {
  const user = Auth.data();
  if (!user) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const ctx = context();
  try {
    const body = await ctx.body<{
      orgId?: number;
      token?: string;
      label?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const token = String(body?.token ?? "").trim();
    if (!orgId || !token) {
      return Response.json(
        { ok: false, error: "Organization and Bot Token are required." },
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

    // 1. Verify token & fetch bot metadata from Telegram
    const info = await getTelegramBotInfo(token);
    if (!info.ok) {
      return Response.json({ ok: false, error: info.error }, { status: 400 });
    }

    // 2. Enforce 1 Bot = 1 Organization
    const existingAll = await OrganizationIntegrationModel.find({
      where: { integration: "telegram", identifier: info.botId, status: "active" },
    });
    let ownId: number | undefined;
    for (const row of existingAll as any[]) {
      const ownerOrg = Number(row.organization?.id ?? row.organization ?? 0);
      if (ownerOrg === org.id) ownId = Number(row.id);
      else if (ownerOrg > 0) {
        return Response.json(
          {
            ok: false,
            error: `@${info.username} is already connected to another organization.`,
          },
          { status: 409 },
        );
      }
    }

    // 3. Auto-register Telegram webhook (requires public HTTPS origin!)
    const origin = resolveOrigin(ctx.request);
    const webhookUrl = `${origin}/api/webhooks/telegram?bot=${encodeURIComponent(info.botId)}`;
    const webhookSecret = crypto.randomBytes(24).toString("hex");
    let webhookSet = false;
    let webhookWarning: string | undefined;

    if (origin.startsWith("https://")) {
      const sub = await setTelegramWebhook({
        token,
        webhookUrl,
        secretToken: webhookSecret,
      });
      if (sub.ok) {
        webhookSet = true;
      } else {
        webhookWarning = sub.error;
      }
    } else {
      webhookWarning =
        "Open Xanifly via your HTTPS domain (e.g. https://dev.xanifly.com) so Telegram can register the webhook automatically.";
    }

    // 4. Save connection
    await saveOrgIntegration(
      org.id,
      {
        id: ownId,
        integrationId: "telegram",
        label: body?.label?.trim() || info.name,
        identifier: info.botId,
        branchId: "all",
        config: {
          botId: info.botId,
          botName: info.name,
          username: info.username,
          accessToken: token,
          secret: token,
          webhookSecret,
          webhookSet: webhookSet ? "true" : "false",
        },
      },
      user.id,
    );

    return Response.json({
      ok: true,
      bot: { id: info.botId, name: info.name, username: info.username },
      webhookSet,
      webhookWarning,
    });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error:
          err instanceof Error ? err.message : "Failed to connect Telegram Bot.",
      },
      { status: 400 },
    );
  }
}
