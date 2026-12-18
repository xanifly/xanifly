import crypto from "node:crypto";
import { getMetaAppConfig } from "@/lib/meta/facebookOAuth";
import { OrganizationIntegrationModel } from "../../xansql/main";

function verifyMetaSignature(
  rawBody: string,
  signatureHeader: string | null,
  appSecret: string,
): boolean {
  if (!appSecret) return true;
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) {
    return false;
  }

  const received = signatureHeader.slice("sha256=".length).trim();
  const expected = crypto
    .createHmac("sha256", appSecret)
    .update(rawBody, "utf8")
    .digest("hex");

  const a = Buffer.from(received, "hex");
  const b = Buffer.from(expected, "hex");
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function handleMetaWebhookRequest(
  request: Request,
): Promise<Response> {
  const { verifyToken, appSecret } = getMetaAppConfig();
  const url = new URL(request.url);

  if (request.method === "GET") {
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token");
    const challenge = url.searchParams.get("hub.challenge") ?? "";

    if (mode === "subscribe" && verifyToken && token === verifyToken) {
      return new Response(challenge, {
        status: 200,
        headers: { "Content-Type": "text/plain" },
      });
    }

    return new Response("Forbidden", { status: 403 });
  }

  if (request.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const rawBody = await request.text();
  if (
    !verifyMetaSignature(
      rawBody,
      request.headers.get("x-hub-signature-256"),
      appSecret,
    )
  ) {
    return new Response("Invalid signature", { status: 401 });
  }

  let payload: {
    object?: string;
    entry?: Array<{
      id?: string;
      time?: number;
      messaging?: unknown[];
      changes?: unknown[];
    }>;
  };

  try {
    payload = JSON.parse(rawBody);
  } catch {
    return new Response("Bad Request", { status: 400 });
  }

  if (payload.object === "page" && Array.isArray(payload.entry)) {
    for (const entry of payload.entry) {
      const pageId = entry.id ? String(entry.id) : "";
      if (!pageId) continue;

      const matched = await OrganizationIntegrationModel.findOne({
        where: {
          integration: "facebook",
          identifier: pageId,
          status: "active",
        },
      });

      if (matched) {
        console.info(
          `[meta-webhook] page=${pageId} orgIntegration=${matched.id} messaging=${entry.messaging?.length ?? 0} changes=${entry.changes?.length ?? 0}`,
        );
      }
    }
  }

  return new Response("EVENT_RECEIVED", {
    status: 200,
    headers: { "Content-Type": "text/plain" },
  });
}
