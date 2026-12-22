import { context } from "xanix";
import { handleWhatsAppWebhookRequest } from "../../../../webhook";

export async function GET() {
  return handleWhatsAppWebhookRequest(context().request);
}

export async function POST() {
  return handleWhatsAppWebhookRequest(context().request);
}
