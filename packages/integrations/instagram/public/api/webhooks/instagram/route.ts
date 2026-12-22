import { context } from "xanix";
import { handleInstagramWebhookRequest } from "../../../../webhook";

export async function GET() {
  return handleInstagramWebhookRequest(context().request);
}

export async function POST() {
  return handleInstagramWebhookRequest(context().request);
}
