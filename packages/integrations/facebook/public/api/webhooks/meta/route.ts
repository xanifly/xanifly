import { context } from "xanix";
import { handleMetaWebhookRequest } from "../../../../webhook";

export async function GET() {
  return handleMetaWebhookRequest(context().request);
}

export async function POST() {
  return handleMetaWebhookRequest(context().request);
}
